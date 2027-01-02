# Add a song to NBL Music Productions

The public player is already data-driven. Adding one complete release entry to
`catalog.js` automatically adds the song to the record list, player,
previous/next controls and release details. Public catalog downloads remain closed until the paid entitlement service is verified. A public MP3 remains retrievable; do not put a new protected master in the public repository.

## One-song checklist

1. Keep the distribution master private, upload only the approved cover and a deliberately public preview if authorized. Do not add a full public MP3 when paid download access is intended.
2. Copy the object below into `window.NBL_TRACKS` in `catalog.js`.
3. Replace every placeholder with verified release information. Do not guess
   writers, producers, ownership, dates or featured artists.
4. Keep `purchaseUrl` empty unless the Founder separately approves and verifies
   a real purchase route. Physically cut the public preview file to 45 seconds. Keep previewSeconds:0 for legacy native compatibility and set previewDurationSeconds:45 to label the actual cut. Never serve a full master and rely on a client-side timer; full files use protected LOCKE delivery only.
5. Run `node --test scripts/check-nbl-music-free-library.test.mjs` before merge.

```js
{
  id: "unique-song-id",
  title: "Song Title",
  artist: "Artist Name",
  credit: "NBL Music Productions · New Beansland™",
  songwriter: "Verified songwriter",
  producer: "Verified producer",
  label: "Verified label",
  rightsHolder: "Verified master / copyright holder",
  publisher: "Verified publisher or Not listed",
  releaseDate: "Verified date or Not listed",
  album: "Verified album / catalog",
  description: "Approved public release description.",
  cover: "../path/to-approved-cover.png",
  audio: "../path/to-approved-public-preview.mp3",
  video: "",
  previewSeconds: 0, // physical 45-second preview; legacy app can play it
  previewDurationSeconds: 45,
  purchaseUrl: "",
  badge: "ARTIST"
}
```

Do not add unfinished songs, private drafts or unverified rights to the public
catalog. Do not claim a preview is a full stream; check the app's separate catalog admission before adding a preview-only track.
