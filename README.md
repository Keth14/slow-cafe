# Slow Café

A quiet 3D café in the browser. Sit by the window, at the counter or in the armchair, listen to the rain, and leave a note on the wall.

**Live:** https://keth14.github.io/slow-cafe/

- Five places to sit; drag to look around. Controls fade away so you can just stare.
- All sound is generated live: murmur, cups, the espresso machine, rain, soft piano.
- A sticky wall with a new heading each day. Tap a note to read it.
- A soundbox: tap it and play any song from a YouTube link or a file on your phone.
- A sleeping cat.

## Sharing the wall

By default notes stay on the visitor's own device. To share them, with approval first:

1. Make a Google Sheet, then open **Extensions > Apps Script**.
2. Paste in `backend/Code.gs` and save.
3. **Deploy > New deployment > Web app**. Execute as **Me**, access **Anyone**.
4. Put the web app address in `config.js` and push.

New notes land in the `notes` tab unticked. Tick **show** to put one on the wall.

## Credits

[three.js](https://threejs.org) (MIT, see `vendor/LICENSE`).
