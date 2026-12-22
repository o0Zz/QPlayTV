// Demo playlist, built into the package: free content only, so that the application can be tried
// (and reviewed by a store) without any server. Films of the Blender Foundation, published under a
// Creative Commons Attribution licence (blender.org), hosted by the Internet Archive.
// The live entry is a public HLS test stream of the same film.
var QP = window.QP || {};

QP.demoPlaylist = [
    '#EXTM3U',
    '#EXTINF:-1 group-title="Live (test stream)",Big Buck Bunny - HLS test stream',
    'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
    '#EXTINF:-1 group-title="Blender open films",Big Buck Bunny (2008)',
    'https://archive.org/download/BigBuckBunny_124/Content/big_buck_bunny_720p_surround.mp4',
    '#EXTINF:-1 group-title="Blender open films",Sintel (2010)',
    'https://archive.org/download/Sintel/sintel-2048-stereo_512kb.mp4',
    '#EXTINF:-1 group-title="Blender open films",Elephants Dream (2006)',
    'https://archive.org/download/ElephantsDream/ed_1024_512kb.mp4',
    '#EXTINF:-1 group-title="Blender open films",Cosmos Laundromat - First Cycle (2015)',
    'https://archive.org/download/CosmosLaundromatFirstCycle/Cosmos%20Laundromat%20-%20First%20Cycle%20%281080p%29.mp4'
].join('\n');

// Ready-made playlists offered on the "add a playlist" screen, next to Xtream Codes and M3U link.
// "freetv" is not copied here: the TV downloads the list from the Free-TV/IPTV project each time, so it
// stays up to date. That project lists free-to-air channels; QPlayTV does not check the rights of each one.
QP.presets = {
    demo: { name: 'pl.demo', url: 'demo:' },
    freetv: { name: 'pl.freetv', url: 'https://raw.githubusercontent.com/Free-TV/IPTV/master/playlists/playlist_usa.m3u8' }
};
