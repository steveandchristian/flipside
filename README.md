# Flipside

A visual library for a record and CD collection. Plain HTML, CSS and JavaScript with no build step, served by GitHub Pages.

No album data lives here. Albums and photos are kept in the private repository `flipside-data` (`albums.json` and `art/*.jpg`). Each phone holds its own access key, which can only read and write that repository.

- `index.html`, `app.css`, `app.js`: the pages
- `store.js`: saving on the phone and syncing to the private repository
- `lookup.js`: album details and covers from MusicBrainz, the Cover Art Archive and Apple
- `photo.js`: barcode reading and straightening of sleeve photos
- `samples.js`: invented sample albums, removed when a phone connects
- `sw.js`: opens the app offline. Raise the number in `C` when the file list changes
- `lib/quagga.min.js`: barcode reader, MIT licence
