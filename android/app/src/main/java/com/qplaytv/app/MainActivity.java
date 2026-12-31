package com.qplaytv.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.KeyEvent;
import android.view.SurfaceView;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import androidx.media3.common.C;
import androidx.media3.common.Format;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MimeTypes;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.common.TrackSelectionOverride;
import androidx.media3.common.Tracks;
import androidx.media3.common.VideoSize;
import androidx.media3.common.text.Cue;
import androidx.media3.common.text.CueGroup;
import androidx.media3.datasource.DefaultDataSource;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.exoplayer.DefaultLoadControl;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/**
 * The whole Android side. Two layers:
 *   - under: a SurfaceView where ExoPlayer draws the video;
 *   - over: a transparent WebView that shows the web application (assets/www), the same one as on a
 *     Samsung or an LG TV. Where the page is transparent, the video shows through.
 * The page drives the player through the "QPNative" object (see Bridge) and receives the events of the
 * player and the keys of the remote through QP.android.event() and QP.android.key()
 * (app/js/platform/android.js).
 */
public class MainActivity extends Activity implements Player.Listener {

    /** The page is drawn for this size; rectangles given by the page are in these units. */
    private static final float LAYOUT_W = 1920f, LAYOUT_H = 1080f;
    private static final int TICK_MS = 500;

    private final Handler main = new Handler(Looper.getMainLooper());
    private FrameLayout root;
    private SurfaceView surface;
    private WebView web;
    private ExoPlayer player;

    // Stream that is open. id: given by the page, sent back with every event, so that the page ignores the
    // events of a stream it has already replaced.
    private int streamId;
    private String streamUrl;
    private boolean announced;      // "ready" sent for this stream
    private boolean triedAsHls;     // second try done, as HLS, for an address without a known extension
    private boolean wasPlaying;     // playing when the application went to the background
    private int rectX, rectY, rectW = (int) LAYOUT_W, rectH = (int) LAYOUT_H;
    private int videoW, videoH;
    private String aspect = "fit";  // fit: whole picture; fill: edges cut; stretch: deformed

    // Read by the page from its own thread
    private volatile long durationMs;
    private volatile String tracksJson = "{\"audio\":[],\"text\":[]}";
    private final List<Object[]> audioTracks = new ArrayList<>(); // {Tracks.Group, index in the group}
    private final List<Object[]> textTracks = new ArrayList<>();

    private final Runnable tick = new Runnable() {
        @Override public void run() {
            if (player != null && streamId != 0) {
                if (player.isPlaying()) { event("time", String.valueOf(player.getCurrentPosition())); }
                long d = player.getDuration();
                durationMs = d == C.TIME_UNSET || player.isCurrentMediaItemLive() ? 0 : d;
            }
            main.postDelayed(this, TICK_MS);
        }
    };

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);

        root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);

        surface = new SurfaceView(this);
        surface.setVisibility(View.INVISIBLE);
        root.addView(surface, new FrameLayout.LayoutParams(1, 1));

        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);           // playlists and settings are kept in localStorage
        s.setUseWideViewPort(true);             // the page asks for a 1920 wide viewport...
        s.setLoadWithOverviewMode(true);        // ...shown whole, whatever the density of the screen
        s.setSupportZoom(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        // The page is a file of the package and asks the user's IPTV server for its catalogue: without
        // this, the WebView refuses every such request (no CORS header on these servers).
        s.setAllowFileAccess(true);
        s.setAllowUniversalAccessFromFileURLs(true);
        web.setWebViewClient(new WebViewClient());
        web.addJavascriptInterface(new Bridge(), "QPNative");
        root.addView(web, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        setContentView(root);
        hideSystemBars();
        web.requestFocus();
        web.loadUrl("file:///android_asset/www/index.html");
        main.postDelayed(tick, TICK_MS);
    }

    @SuppressWarnings("deprecation")
    private void hideSystemBars() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) { hideSystemBars(); }
    }

    // ------------------------------------------------------------------ page <-> Android

    private void js(String code) {
        web.evaluateJavascript("window.QP&&QP.android&&" + code, null);
    }

    /** Event of the stream that is open. args: JavaScript literals, already quoted. */
    private void event(String name, String... args) {
        StringBuilder sb = new StringBuilder("QP.android.event(").append(streamId).append(",'").append(name).append('\'');
        for (String a : args) { sb.append(',').append(a); }
        js(sb.append(")").toString());
    }

    /** Called by the page, on a thread of the WebView: everything goes to the main thread. */
    private final class Bridge {
        @JavascriptInterface public void open(final int id, final String url, final double startMs, final int x, final int y, final int w, final int h) {
            main.post(new Runnable() { @Override public void run() { openStream(id, url, (long) startMs, x, y, w, h); } });
        }
        @JavascriptInterface public void stop() {
            main.post(new Runnable() { @Override public void run() { stopStream(); } });
        }
        @JavascriptInterface public void play() {
            main.post(new Runnable() { @Override public void run() { if (player != null) { player.play(); } } });
        }
        @JavascriptInterface public void pause() {
            main.post(new Runnable() { @Override public void run() { if (player != null) { player.pause(); } } });
        }
        @JavascriptInterface public void seekTo(final double ms) {
            main.post(new Runnable() { @Override public void run() { if (player != null) { player.seekTo((long) ms); } } });
        }
        @JavascriptInterface public void setRect(final int x, final int y, final int w, final int h) {
            main.post(new Runnable() { @Override public void run() { rectX = x; rectY = y; rectW = w; rectH = h; applyRect(); } });
        }
        @JavascriptInterface public void setAspect(final String mode) {
            main.post(new Runnable() { @Override public void run() { aspect = mode; applyRect(); } });
        }
        @JavascriptInterface public double getDuration() { return durationMs; }
        @JavascriptInterface public String getTracks() { return tracksJson; }
        @JavascriptInterface public void setAudio(final int index) {
            main.post(new Runnable() { @Override public void run() { selectTrack(audioTracks, index, C.TRACK_TYPE_AUDIO); } });
        }
        @JavascriptInterface public void setSubtitle(final int index) {
            main.post(new Runnable() { @Override public void run() { selectTrack(textTracks, index, C.TRACK_TYPE_TEXT); } });
        }
        @JavascriptInterface public String deviceInfo() {
            return Build.MANUFACTURER + " " + Build.MODEL + "\nAndroid " + Build.VERSION.RELEASE + " (API " + Build.VERSION.SDK_INT + ")";
        }
        // "Start with the device": read by BootReceiver when the device starts
        @JavascriptInterface public void setAutostart(boolean on) {
            getSharedPreferences(BootReceiver.PREFS, MODE_PRIVATE).edit().putBoolean(BootReceiver.AUTOSTART, on).apply();
        }
        @JavascriptInterface public void exit() {
            main.post(new Runnable() { @Override public void run() { finish(); } });
        }
    }

    // ------------------------------------------------------------------ keys

    /** Keys the WebView does not give to the page, or gives with a code that changes with its version. */
    private static String keyName(int code) {
        switch (code) {
            case KeyEvent.KEYCODE_BACK: return "BACK";
            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE: return "PLAYPAUSE";
            case KeyEvent.KEYCODE_MEDIA_PLAY: return "PLAY";
            case KeyEvent.KEYCODE_MEDIA_PAUSE: return "PAUSE";
            case KeyEvent.KEYCODE_MEDIA_STOP: return "STOP";
            case KeyEvent.KEYCODE_MEDIA_REWIND: return "RW";
            case KeyEvent.KEYCODE_MEDIA_FAST_FORWARD: return "FF";
            case KeyEvent.KEYCODE_MEDIA_PREVIOUS: return "PREV";
            case KeyEvent.KEYCODE_MEDIA_NEXT: return "NEXT";
            case KeyEvent.KEYCODE_CHANNEL_UP: case KeyEvent.KEYCODE_PAGE_UP: return "CHUP";
            case KeyEvent.KEYCODE_CHANNEL_DOWN: case KeyEvent.KEYCODE_PAGE_DOWN: return "CHDOWN";
            case KeyEvent.KEYCODE_LAST_CHANNEL: return "LAST";
            case KeyEvent.KEYCODE_MENU: return "TOOLS";
            case KeyEvent.KEYCODE_INFO: return "INFO";
            case KeyEvent.KEYCODE_PROG_RED: return "RED";
            case KeyEvent.KEYCODE_PROG_GREEN: return "GREEN";
            case KeyEvent.KEYCODE_PROG_YELLOW: return "YELLOW";
            case KeyEvent.KEYCODE_PROG_BLUE: return "BLUE";
            default: return null;
        }
    }

    // The arrows and OK are left to the WebView: the page receives them as ordinary key events, which
    // also lets it open the on-screen keyboard when OK is pressed on a text field.
    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        String name = keyName(e.getKeyCode());
        if (name == null) { return super.dispatchKeyEvent(e); }
        if (e.getAction() == KeyEvent.ACTION_DOWN) { js("QP.android.key('" + name + "')"); }
        return true;
    }

    // ------------------------------------------------------------------ player

    private void createPlayer() {
        DefaultHttpDataSource.Factory http = new DefaultHttpDataSource.Factory()
                .setAllowCrossProtocolRedirects(true)   // servers often redirect a channel to another host
                .setConnectTimeoutMs(10000)
                .setReadTimeoutMs(15000);
        // Starts to show after half a second of video in memory: this is what makes zapping fast
        DefaultLoadControl load = new DefaultLoadControl.Builder()
                .setBufferDurationsMs(5000, 30000, 500, 1500)
                .build();
        player = new ExoPlayer.Builder(this)
                .setMediaSourceFactory(new DefaultMediaSourceFactory(new DefaultDataSource.Factory(this, http)))
                .setLoadControl(load)
                .build();
        player.setVideoSurfaceView(surface);
        player.addListener(this);
    }

    private void openStream(int id, String url, long startMs, int x, int y, int w, int h) {
        if (player == null) { createPlayer(); }
        streamId = id;
        streamUrl = url;
        announced = false;
        triedAsHls = false;
        videoW = videoH = 0;
        aspect = "fit";
        durationMs = 0;
        rectX = x; rectY = y; rectW = w; rectH = h;
        applyRect();
        surface.setVisibility(View.VISIBLE);
        // Subtitles off until the user picks one
        player.setTrackSelectionParameters(player.getTrackSelectionParameters().buildUpon()
                .clearOverrides().setTrackTypeDisabled(C.TRACK_TYPE_TEXT, true).build());
        start(MediaItem.fromUri(url), startMs);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    private void start(MediaItem item, long startMs) {
        if (startMs > 0) { player.setMediaItem(item, startMs); } else { player.setMediaItem(item); }
        player.prepare();
        player.play();
    }

    private void stopStream() {
        streamId = 0;
        streamUrl = null;
        if (player != null) {
            player.stop();
            player.clearMediaItems();
        }
        surface.setVisibility(View.INVISIBLE);
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    /** Places the video in the rectangle asked by the page, keeping the proportions of the picture. */
    private void applyRect() {
        float scale = Math.min(root.getWidth() / LAYOUT_W, root.getHeight() / LAYOUT_H);
        if (scale <= 0) { return; }
        float offX = (root.getWidth() - LAYOUT_W * scale) / 2f, offY = (root.getHeight() - LAYOUT_H * scale) / 2f;
        float x = offX + rectX * scale, y = offY + rectY * scale, w = rectW * scale, h = rectH * scale;
        if (videoW > 0 && videoH > 0 && !"stretch".equals(aspect)) {
            // fill: the picture is larger than the rectangle, what goes beyond is off the screen
            float fit = "fill".equals(aspect) ? Math.max(w / videoW, h / videoH) : Math.min(w / videoW, h / videoH);
            float vw = videoW * fit, vh = videoH * fit;
            x += (w - vw) / 2f;
            y += (h - vh) / 2f;
            w = vw;
            h = vh;
        }
        FrameLayout.LayoutParams lp = (FrameLayout.LayoutParams) surface.getLayoutParams();
        lp.leftMargin = Math.round(x);
        lp.topMargin = Math.round(y);
        lp.width = Math.max(1, Math.round(w));
        lp.height = Math.max(1, Math.round(h));
        surface.setLayoutParams(lp);
    }

    private void selectTrack(List<Object[]> list, int index, int type) {
        if (player == null) { return; }
        if (index < 0 || index >= list.size()) {
            if (type == C.TRACK_TYPE_TEXT) {
                player.setTrackSelectionParameters(player.getTrackSelectionParameters().buildUpon().setTrackTypeDisabled(type, true).build());
                event("subtitle", "''", "0");
            }
            return;
        }
        Tracks.Group group = (Tracks.Group) list.get(index)[0];
        player.setTrackSelectionParameters(player.getTrackSelectionParameters().buildUpon()
                .setTrackTypeDisabled(type, false)
                .setOverrideForType(new TrackSelectionOverride(group.getMediaTrackGroup(), (Integer) list.get(index)[1]))
                .build());
    }

    // ------------------------------------------------------------------ player events

    @Override
    public void onPlaybackStateChanged(int state) {
        if (streamId == 0) { return; }
        if (state == Player.STATE_BUFFERING) {
            event("buffer", "true", String.valueOf(player.getBufferedPercentage()));
        } else if (state == Player.STATE_READY) {
            if (!announced) {
                announced = true;
                event("ready");
            }
            event("buffer", "false", "100");
        } else if (state == Player.STATE_ENDED) {
            event("end");
        }
    }

    @Override
    public void onPlayerError(PlaybackException error) {
        if (streamId == 0) { return; }
        // An address without ".m3u8" that turns out to be an HLS playlist: one more try, said to be HLS
        boolean unknown = error.errorCode == PlaybackException.ERROR_CODE_PARSING_CONTAINER_UNSUPPORTED
                || error.errorCode == PlaybackException.ERROR_CODE_PARSING_CONTAINER_MALFORMED;
        if (unknown && !triedAsHls && !announced && streamUrl != null) {
            triedAsHls = true;
            start(new MediaItem.Builder().setUri(streamUrl).setMimeType(MimeTypes.APPLICATION_M3U8).build(), 0);
            return;
        }
        event("error", JSONObject.quote(error.getErrorCodeName()));
    }

    @Override
    public void onVideoSizeChanged(VideoSize size) {
        if (size.width == 0 || size.height == 0) { return; }
        videoW = Math.round(size.width * size.pixelWidthHeightRatio);
        videoH = size.height;
        applyRect();
    }

    @Override
    public void onTracksChanged(Tracks tracks) {
        JSONArray audio = new JSONArray(), text = new JSONArray();
        audioTracks.clear();
        textTracks.clear();
        try {
            for (Tracks.Group group : tracks.getGroups()) {
                boolean isAudio = group.getType() == C.TRACK_TYPE_AUDIO;
                if (!isAudio && group.getType() != C.TRACK_TYPE_TEXT) { continue; }
                for (int i = 0; i < group.length; i++) {
                    if (!group.isTrackSupported(i)) { continue; }
                    Format f = group.getTrackFormat(i);
                    JSONObject o = new JSONObject();
                    o.put("lang", f.language == null ? "" : f.language);
                    if (isAudio) {
                        o.put("index", audioTracks.size());
                        o.put("codec", codecName(f.sampleMimeType));
                        o.put("channels", f.channelCount == Format.NO_VALUE ? 0 : f.channelCount);
                        o.put("current", group.isTrackSelected(i));
                        audio.put(o);
                        audioTracks.add(new Object[] { group, i });
                    } else {
                        o.put("index", textTracks.size());
                        text.put(o);
                        textTracks.add(new Object[] { group, i });
                    }
                }
            }
            tracksJson = new JSONObject().put("audio", audio).put("text", text).toString();
        } catch (Exception e) {
            tracksJson = "{\"audio\":[],\"text\":[]}";
        }
    }

    private static String codecName(String mime) {
        if (mime == null) { return ""; }
        if (mime.equals(MimeTypes.AUDIO_AAC)) { return "aac"; }
        if (mime.equals(MimeTypes.AUDIO_AC3)) { return "ac3"; }
        if (mime.equals(MimeTypes.AUDIO_E_AC3) || mime.equals(MimeTypes.AUDIO_E_AC3_JOC)) { return "eac3"; }
        if (mime.equals(MimeTypes.AUDIO_MPEG) || mime.equals(MimeTypes.AUDIO_MPEG_L2)) { return "mp3"; }
        if (mime.startsWith("audio/vnd.dts")) { return "dts"; }
        int slash = mime.indexOf('/');
        return slash < 0 ? mime : mime.substring(slash + 1);
    }

    @Override
    public void onCues(CueGroup group) {
        if (streamId == 0) { return; }
        StringBuilder sb = new StringBuilder();
        for (Cue cue : group.cues) {
            if (cue.text == null) { continue; }
            if (sb.length() > 0) { sb.append('\n'); }
            sb.append(cue.text);
        }
        // The player says when a line ends by sending an empty one: the length given here is only a limit
        event("subtitle", JSONObject.quote(sb.toString()), "30000");
    }

    // ------------------------------------------------------------------ life of the application

    @Override
    protected void onStop() {
        super.onStop();
        wasPlaying = player != null && player.getPlayWhenReady();
        if (player != null) { player.pause(); }
        web.onPause();
    }

    @Override
    protected void onStart() {
        super.onStart();
        web.onResume();
        if (wasPlaying && player != null && streamId != 0) {
            // A live channel paused for a while is far behind: back to the live point
            if (player.isCurrentMediaItemLive()) { player.seekToDefaultPosition(); }
            player.play();
        }
        wasPlaying = false;
    }

    @Override
    protected void onDestroy() {
        main.removeCallbacksAndMessages(null);
        if (player != null) {
            player.release();
            player = null;
        }
        root.removeView(web);
        web.destroy();
        super.onDestroy();
    }
}
