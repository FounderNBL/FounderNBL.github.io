// NBL Music Productions catalog.
// Add a future song by uploading its short public preview MP3 + cover, then copying one complete
// release object into this array. The existing player automatically adds it to
// the catalog, details, previous/next controls and protected download handling.
// Keep rights/credits explicit for every release; never guess ownership.
// See ADDING_SONGS.md for the exact one-song checklist and copy/paste template.
// Media stays still until the visitor chooses a track and presses Play.
window.NBL_TRACKS = [
  {
    id: "you-hear-it-too",
    title: "You Hear It Too",
    artist: "JMELO",
    credit: "NBL Music Productions · New Beansland™",
    songwriter: "Jamel Hawkins",
    producer: "Jamel Hawkins",
    label: "NBL Music Productions",
    rightsHolder: "NBL Music Productions",
    publisher: "NBL Music Productions",
    releaseDate: "Not listed",
    album: "NBL Music Productions releases",
    description: "Official 45-second New Beansland music preview. Supporting musical performances are not separately billed as featured artists.",
    cover: "../You-Hear-It-Too-image.png",
    audio: "../You%20hear%20it%20too.mp3?v=20270102-preview",
    video: "",
    // The physical public file is only 45 seconds; leave the legacy playback cap off.
    previewSeconds: 0,
    previewDurationSeconds: 45,
    purchaseUrl: "",
    badge: "JMELO"
  },
  {
    id: "still-walking",
    title: "Still Walking",
    artist: "JMELO",
    credit: "NBL Music Productions · New Beansland™",
    songwriter: "Jamel Hawkins",
    producer: "Jamel Hawkins",
    label: "NBL Music Productions",
    rightsHolder: "NBL Music Productions",
    publisher: "NBL Music Productions",
    releaseDate: "Not listed",
    album: "NBL Music Productions releases",
    description: "Official 45-second New Beansland music preview. Supporting musical performances are not separately billed as featured artists.",
    cover: "../Still-walking-image.png",
    audio: "../Still%20Walking%20Again%20.mp3?v=20270102-preview",
    video: "",
    // The physical public file is only 45 seconds; leave the legacy playback cap off.
    previewSeconds: 0,
    previewDurationSeconds: 45,
    purchaseUrl: "",
    badge: "JMELO"
  }
];
