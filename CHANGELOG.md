### LX Music+ 1.7.1

- Fixed NetEase Cloud Music search occasionally failing until the app is restarted: the built-in search request now falls back to the classic search API when the new endpoint returns an empty or malformed result, and the song parsing also accepts both response formats
- NetEase Cloud Music song and playlist search now explicitly uses the saved NetEase cookie instead of relying on request-layer state
- Defaults now match the current tuned setup: Highlight Glass theme, NetEase scrobbling, animations, 100% volume, audio visualization, bass-boost preset, tray icon and player lyric progress. No personal cookies, cache, downloads or listening stats are bundled

### LX Music+ 1.7.0

- GitHub source repository auto update, ported from the LX-N Android version: the settings page now has an "GitHub 音源自动更新" block that checks the latest release of guoyue2010/lxmusic-, downloads the zip through a direct connection or a mirror (built-in mirror list + live mirror speed test, switched automatically on failure), and installs the newest batch of sources
- Update replaces the sources in one go: clears all current custom sources, imports the ones in the "优质" directory of the new package, and switches to the previous source family (a merge source is re-generated automatically if it was in use)
- Scheduled tasks: startup check with a 24-hour interval and a startup auto-merge of quality sources every 24 hours, both can be switched off in settings
- Updates and merges are never started twice at the same time

### LX Music+ 1.3.0

- Downloaded songs always play from their file, wherever they are played from (a playlist, an album, the radio), and online only when there is no file
- Song radio on the song that is playing keeps it playing: the radio comes after it
- A + next to the song in the play bar adds it to a list, in a small popup like the queue
- "Add to ..." opens the same popup where you click, instead of a dialog over the whole window
- Click the lyrics in the play bar to open the player
- The progress bar moves smoothly
- The volume slider works like in other players: the loudness changes evenly along the slider and 100% is less loud (your volume is kept)
- Right-click a downloaded or local song in a list: Reveal File
- The sound comes back by itself when it was lost, for example when the app starts with the computer before its sound is ready

### LX Music+ 1.2.0

- Collected artists and albums now sync between devices (both devices need this version)
- Song radio: right-click a song (desktop) or open its menu (Android) and pick "Song radio"
- Radio learns from skips: skipped songs and similar music come up less for a while, and two skips of the same kind
  drop those songs from the queue; one artist no longer takes over the radio
- Dynamic background keeps the colours of the cover: dark mode only darkens them, light mode can be colourful
- Upcoming lyrics stay readable over light covers in light mode
- Volume is an always-visible slider in the play bar and the player; click the speaker to mute / unmute
- The desktop lyrics button is in the full-screen player only
- Play bar: play order sits next to the volume

### LX Music+ 1.1.0

- Radio from an artist, an album or a playlist: its songs mixed with similar songs and artists, without end
- The home Radio now mixes some songs you know (mostly ones you played or loved recently) in with the new ones
- "Artists for you" on the home page changes every time the page loads or is refreshed
- Dynamic background: on by default in the player and the play bar, it follows the light / dark theme, and the text
  and the buttons stay readable over any cover
- No grey flash between songs: the cover of the song before stays until the cover of the new one has loaded
- Playlists: the sorts a category can't use are hidden (KuWo, QQ Music)
- Keyboard like a web player: Space play / pause, Left / Right seek 5 s, Up / Down volume
- The CD cover is no longer darkened in dark themes
- The play bar uses the Medium style by default
- A portable copy runs next to the installed app

### LX Music+ 1.0.0

First release of LX Music+, an unofficial fork of [LX Music](https://github.com/lyswhut/lx-music-desktop) by lyswhut.

- New home page, library, stats, charts from many platforms, radio and daily mix
- More sources: YouTube, SoundCloud, Bandcamp, KHInsider; combined search, artists and albums
- No source bundled: a Sources page with a store (Install all), Music APIs and source addons from a link or file,
  and a prompt that leads there when nothing installed can play a song
- Import from other platforms (Spotify, Deezer, Apple Music, YouTube, SoundCloud, Last.fm, NetEase, CSV)
- Last.fm recommendations and scrobbling, Import & Sync with simple device pairing
