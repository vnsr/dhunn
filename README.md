# Dhunn

A private music player for songs you own. It installs on the iPhone Home Screen, plays without internet, and can keep the full collection in your own online storage.

The interface takes its colour from the artwork of the song that is playing.

**Never put music files or storage keys in this repository.** It is public. Music is added inside the app.

## 1. Put the app online

1. Create a public GitHub repository called `dhunn` and upload everything in this folder, including the `fonts` and `icons` folders.
2. In the repository open Settings, Pages. Choose "Deploy from a branch", branch `main`, folder `/ (root)`, and save.
3. After a minute or two the app is at `https://<your-user>.github.io/dhunn/`.
4. On the iPhone open that address in Safari, tap Share, then Add to Home Screen. Open Dhunn from its icon before adding any music, because Safari and the installed app store things separately.

Dhunn works now, even without part 2. Tap Add music and choose files from the Files app.

## 2. Connect online storage (optional)

These steps use Cloudflare R2. Any S3-compatible service that lets you set a CORS policy works the same way.

1. Create a Cloudflare account and open R2 object storage. R2 asks for payment details even if you stay within the free allowance.
2. Create a bucket, for example `my-music`. To keep the files in the EU, choose the European Union jurisdiction while creating it. This cannot be changed later. Leave public access off.
3. In Dhunn open Settings, Connect online storage, and tap "Copy the CORS policy for your bucket". In Cloudflare open the bucket, Settings, CORS policy, Add, and paste it. It allows only your app's address to use the bucket.
4. On the R2 overview page open Manage API tokens and create a token with the permission "Object Read & Write", limited to this one bucket.
5. Copy the Access Key ID, the Secret Access Key and the endpoint shown for the EU jurisdiction. Save them in your password manager, because the secret is shown once.
6. Back in Dhunn, enter the endpoint with the bucket name at the end, then both keys:
   `https://<account-id>.eu.r2.cloudflarestorage.com/my-music`

Repeat step 6 on each device. For a large collection, open Dhunn on a computer, connect it, and use Add a whole folder. The songs then appear on the phone.

## What it does

- **Home, Search, Library.** Home has daily mixes (by decade and by singer), recently added albums and your most played songs. Library has playlists, albums, artists, composers and all songs, with an A–Z index on long lists.
- **Search** forgives spelling: "pyar" finds "Pyaar", "diwana" finds "Deewana", and Latin letters find titles written in Hindi or Gujarati script. It also searches lyrics.
- **Radio** from any song, artist or composer builds a queue from your own library. Shuffle avoids the same singer twice in a row.
- **Player.** The seek bar shows the song's real waveform. Swipe the cover sideways to change song, pull down to close. Lyrics scroll in time when they include timings.
- **Gestures in lists.** Swipe a song right to play it next, left to add it to the queue, hold it for its menu.
- **Lyrics** come from the file, from an `.lrc` file with the same name, from pasting them in, or from LRCLIB (lrclib.net), a free lyrics database. Looking them up sends only the song title, artist, album and length. Automatic lookup is off until you switch it on in Settings.
- **Playlist import** reads Spotify's own data download (`Playlist1.json`, `YourLibrary.json`), Exportify CSV files and M3U playlists. Songs are matched with your library, and you can copy a list of the ones you don't have.
- **Listening stats**, kept on each device: time listened, top artists and songs, time of day, decades.
- **Drive mode** with three large buttons, keeping the screen on. **AirPlay** from the player where Safari offers it.
- **Backgrounds**: the artwork colour of what's playing, a starfield, or a photo of your own (Settings, Appearance).
- **Edit several songs at once**: select songs in Library, then Edit.

## How online storage works day to day

- **Keep on this device** on an album, playlist or list downloads it. Songs added to that playlist later download too. Songs on the device carry a small arrow.
- **On device** in the library shows only what is on this device.
- Songs you add on a device stay there and are also uploaded. Uploads and downloads run only while Dhunn is open on screen.
- **Remove from this device** frees space. **Delete everywhere** also deletes the online copy.
- Playlists, favourites and edits sync between devices. If two devices change the same playlist before syncing, the later change wins.

## Security

- The bucket is private. Dhunn plays songs through signed links that expire after 12 hours.
- The keys are stored on each device inside the app. They are not in this repository and not in backups.
- Other apps you host at the same `github.io` address can technically read Dhunn's storage in the same browser. Limiting the token to one bucket limits what a leak could reach.
- If a phone is lost, delete its token in Cloudflare. Use a separate token per device so you can do this without disturbing the others.
- Files are encrypted in transit and by the provider at rest, but not end to end. The provider could technically read them.

## Updates

When a new version is published, the installed app shows "A new version of Dhunn is ready". Tap Update. Your music, playlists and history stay. To release a change, raise `VERSION` in both `sw.js` and `app.js`.

## Known limits

- No gapless playback or crossfade: iPhone web apps cannot fade audio reliably.
- Uploads and downloads only run while the app is open.
- No CarPlay browsing, Siri or Home Screen widgets. Lock-screen and car play/skip controls work.

The typefaces are Anek Latin, Anek Devanagari and Anek Gujarati, under the SIL Open Font License (`fonts/OFL.txt`).
