# ✦ Flashy Christmas Card

A 3D holographic Christmas card that runs in the browser.

**The cover** is white watercolour paper with a holographic "flash card" picture set in a soft watercolour oval, framed by red bows, holly and gold snowflakes and stars. As you tilt the card, a rainbow light band sweeps across the picture, glitter and star sparkles catch the light, the gold decorations flash like foil, and the picture shifts behind the oval like a little window. Snow falls inside the picture. *(The holo approach is inspired by [LerSent001/holo-card](https://github.com/LerSent001/holo-card).)*

**Opening it:** tap the card. It opens like an ordinary card, plain watercolour paper inside with no writing, then lies down flat. Light runs along the fold, and a beam spirals up from it, drawing a **sparkling particle tree**.

**Photos & letters:** your photos become baubles on the tree, and letters hang as envelopes. Tap one to see the photo large or read the letter. A sample letter is there by default; you can remove it.

**Background:** an aurora sky.

**Day & night:** switches by the viewer's local time (day 7:00 to 17:00). The ☾/☀ button switches between Auto, Day and Night. Add `?theme=day` or `?theme=night` to the link to force one.

Built with [three.js](https://threejs.org/), with no build step.

## Change the cover picture

The cover is assembled from four files in `assets/`:

| File | What it is |
|------|-----------|
| `cover-scene.jpg` | The picture inside the oval (the holo flash card) |
| `cover-plate.jpg` | The watercolour paper with the bows, holly and snowflakes |
| `cover-vignette.png` | The soft watercolour oval (white = picture shows) |
| `cover-foil.png` | Which parts flash as foil (red channel = gold foil, green = red bows) |

To use another picture, replace `cover-scene.jpg` with any portrait image (about 3:4).

## Hang photos and letters on the tree

**Quick (just you, in this browser):** click **Photos & letters**, then add photos or write a letter. They're saved in your browser. The ✕ next to an item removes it, including the sample letter.

**For everyone who opens the card:** the tree also loads `decorations.json` from the repo.

1. Add your photos and letters with the panel, then click **Export decorations.json** (photos are embedded in the file).
2. Replace `decorations.json` in this repo with the exported file and push.

You can also edit `decorations.json` by hand and point to image files in the repo:

```json
{
  "items": [
    { "type": "photo", "src": "photos/us.jpg", "caption": "Us, 2026" },
    { "type": "letter", "to": "Emma", "text": "Merry Christmas!", "from": "Shayen" }
  ]
}
```

## Run it

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

(It must be served over http; opening `index.html` from the file system won't work.)

## Put it online with GitHub Pages

Settings → Pages → *Deploy from a branch* → `main` / `(root)` → Save. The card will be at `https://shayensun.github.io/FlashyChristmasCard/`.

## Files

| File | What's inside |
|------|---------------|
| `index.html`, `style.css` | Page, buttons, photo/letter panel |
| `main.js` | Scene, aurora, the card and its holographic cover shader, open/close animation, day/night |
| `art.js` | Watercolour paper, snow inside the picture |
| `assets/` | Cover picture, paper plate, oval and foil masks |
| `tree.js` | Particle tree, light beam, light along the fold |
| `deco.js` | Photos & letters: storage, panel, baubles and envelopes, viewer |
| `music.js` | Music-box *Jingle Bells* |
| `decorations.json` | Photos/letters everyone sees |
