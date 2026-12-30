# Slow Café

A quiet 3D café in the browser. Sit at any chair, listen to the rain, and leave a note on the wall.

**Live:** https://keth14.github.io/slow-cafe/

- Tap a chair, stool or the armchair and you sit there. Tap the window, counter, soundbox or board to go to it.
- A barista pours, wipes, brews, dries cups and restocks in his own time.
- **Café options:** with people or empty (quiet jazz), four window views (city, street, rooftop, highway) and six kinds of weather.
- A sticky wall with a new heading each day. Peel a sheet, write on it, and press it onto the cork yourself.
- A soundbox: play any song from a YouTube link or a file on your phone, with an earphone mode that hushes the café.
- A sleeping cat.

## Sharing the wall

By default notes stay on the visitor's own device. To share them, with approval first:

1. Make a Google Sheet, then open **Extensions > Apps Script**.
2. Paste in `backend/Code.gs` and save.
3. **Deploy > New deployment > Web app**. Execute as **Me**, access **Anyone**.
4. Put the web app address in `config.js` and push.

New notes land in the `notes` tab unticked. Tick **show** to put one on the wall.

## Credits

- People and their movements: [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), MIT (`models/LICENSE.txt`), converted to glTF.
- Café, rain and wind recordings: from [Moodist](https://github.com/remvze/moodist), under the Pixabay Content License or CC0.
- [three.js](https://threejs.org), MIT (`vendor/LICENSE`).
- Handwriting: [Caveat](https://github.com/googlefonts/caveat), SIL Open Font License.
