# Content sources: Xtream Codes and M3U

QPlayTV reads two kinds of playlists. The screens only know `QP.api` (`app/js/api.js`), which asks the source of the playlist in use
(`app/js/sources/xtream.js` or `app/js/sources/m3u.js`): the same
interface serves both, and a new kind of source is added there.

## Xtream Codes API

All requests are `GET`, with the credentials in clear in the URL.

| Request | Answer |
|---|---|
| `/player_api.php?username=U&password=P` | `{user_info:{auth,status,exp_date,max_connections,active_cons,allowed_output_formats}, server_info}` |
| `…&action=get_live_categories` / `get_vod_categories` / `get_series_categories` | `[{category_id, category_name, parent_id}]` |
| `…&action=get_live_streams[&category_id=N]` | `[{num, name, stream_id, stream_icon, epg_channel_id, category_id}]` |
| `…&action=get_vod_streams[&category_id=N]` | `[{name, stream_id, stream_icon, rating, container_extension, category_id}]` |
| `…&action=get_series[&category_id=N]` | `[{name, series_id, cover, plot, genre, releaseDate, rating}]` |
| `…&action=get_vod_info&vod_id=N` | `{info:{plot, genre, cast, director, releasedate, rating, duration_secs, cover_big, backdrop_path:[url]}, movie_data:{container_extension}}` |
| `…&action=get_series_info&series_id=N` | `{seasons:[], info:{…}, episodes:{"1":[{id, episode_num, title, container_extension, info:{duration_secs}}]}}` |
| `…&action=get_short_epg&stream_id=N&limit=L` | `{epg_listings:[{title, description, start_timestamp, stop_timestamp}]}`, with `title` and `description` in **base64** UTF-8 |
| `/live/U/P/<id>.ts` or `.m3u8`, `/movie/U/P/<id>.<ext>`, `/series/U/P/<id>.<ext>` | the stream |
| `/get.php`, `/xmltv.php` | M3U playlist, full programme guide (not used by QPlayTV) |

Not in Xtream Codes, read when a server adds it: `age` in `get_vod_streams`, `get_series` and the `info` of
`get_vod_info` and `get_series_info`. The minimum age as digits (`"12"`, `"0"` for everybody), empty or
absent when unknown. It is written on the poster, shown in the details and usable as a sort order. A title
is never searched for an age.

Also read in `get_vod_streams` when a server adds them: `genre` (names separated by commas, used by the
suggestions) and the date of the film, under `year`, `releasedate`, `releaseDate` or `release_date`: its
first four digits are the year shown and sorted on. Without any of them, a year between brackets in the
name is used.

How QPlayTV uses it:

- Content is loaded **one category at a time** (`category_id`) and cached in memory. "All" and the
  search load the full list of the section (timeout raised to 90 s).
- To list everything, QPlayTV omits `category_id`. Some servers also accept `category_id=*`.
- `user_info.exp_date` gives the end of the subscription shown on the home screen.
- `genre` in an entry of `get_vod_streams` (a text, genres separated by commas: `"Action, Drama"`) is not
  part of Xtream Codes either. A server that adds it gets suggestions by genre; without it, the suggestions
  follow the category of the films.
- `server_info.version` is not part of Xtream Codes. A server that adds it gets its version shown in the
  settings (About); without it, nothing is shown.
- Expect 401 for wrong credentials. Some servers answer 429 when the address is blocked after
  failed logins or when `max_connections` is reached.
- In a browser, the server must send `access-control-allow-origin`. On a TV the packaged
  application is not subject to it.
- Providers often allow a single connection: the preview and the zapping wait a few hundred
  milliseconds after the last key press, so that ten presses open one connection.

### Requests made, and the connection test

For an Xtream playlist QPlayTV only talks to `player_api.php` (JSON). It never downloads the `get.php`
M3U export of the server: on a large catalogue that file weighs tens of megabytes and would have to be
read whole before the first channel shows.

Settings, "Test the connection" (`screens.diag` in `app/js/app.js`) runs every step in order and shows
the result of each, with the number of items and the duration: account, then categories and full list
for live TV, movies and series (`Api.steps(true)`, `Api.runSteps`). When a playlist is added, the same
steps without the full lists run and their name is shown while they run.

Under the steps the screen shows the journal of the last requests (`QP.log`, `QP.logs`): request name,
result, size, duration. The journal never holds an address, a user name nor a password.

## M3U link

The whole file is downloaded and sorted in memory when the playlist opens (timeout 120 s).

- `group-title` gives the categories.
- An address containing `/movie/` or ending in a video extension (mp4, mkv…) is a film.
- `/series/` or a name like "S01 E02" is an episode, grouped by show and by season.
- Everything else is a live channel.
- No programme guide and no film details: the file holds none.

Limits:

- A file of several tens of megabytes on an old TV is an unmeasured risk.
- Entries are identified by their rank in the file: if the file changes, saved playback positions
  no longer match.

## Demo playlist

`app/js/demo.js` holds a small M3U text built into the package (`QP.demoPlaylist`): open films of
the Blender Foundation under a Creative Commons Attribution licence, hosted by the Internet
Archive, and one public HLS test stream. It is stored like an M3U playlist whose address is
`demo:`; `sources/m3u.js` answers that address from memory, without a request.
It also gives a store reviewer something legal to play.

`QP.presets`, in the same file, lists the ready-made playlists offered on the add screen: the demo
and **Free-TV USA**, which is an ordinary M3U playlist whose address is `playlist_usa.m3u8` of the
Free-TV/IPTV project on GitHub. The file is not copied into this repository: the TV downloads it
when the playlist opens. A new preset is one line in `QP.presets`, its name and note in
`i18n.js`, and its row list in `LG_ROWS` / `LG_TYPES` (`app.js`).

## Test server

`tools/mock-server.js` is a fake Xtream Codes server with fake channels, films and one series, an
M3U playlist on `/get.php`, and `tools/sample.mp4` as the stream. Account `test` / `test`.
