# Doodle Pond

Turn a squiggle into a drawing, float it on a pond, and play its strokes back as a melody. In two-player mode, pass the device to a friend and compare the two drawings made from the same starting line.

## Play

Download [Doodle-Pond.html](https://github.com/Dissu33/doodle-noodle/raw/refs/heads/main/dist/Doodle-Pond.html) and open it in a browser. The game works offline without an account. Up to 12 doodles are kept in the current browser when local storage is available.

## Develop

The game uses HTML, CSS, JavaScript, Canvas and Web Audio. Run the following command from the project root with Python 3 installed.

```sh
python -m http.server 8000 --directory dist
```

Open [localhost:8000](http://localhost:8000). Edit `dist/index.html`, `dist/style.css` and `dist/game.js`. Run `python bundle.py` to regenerate the single-file offline game before publishing changes. Serve the entire `dist` directory on any static host.

## Fonts

Caveat and Nunito are distributed under the SIL Open Font License. Their license files are included in `dist`.
