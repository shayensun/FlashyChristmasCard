# ✦ Flashy Christmas Card

A 3D holographic Christmas card that runs in the browser.

**The cover** is a hand-drawn, acrylic-marker style Christmas street: decorated shops line both sides and recede to a giant tree hung with ornaments, bows and lights. The art is painted in separate layers (sky → tree → far street → near street → foreground → frame), and each layer shifts by its own depth as you tilt the card, so it looks like a little window. Over it sits a **holographic laser foil**: a rainbow light band that sweeps across as you tilt the card, glitter, cross-shaped sparkles, the gold frame flashing with colour, and the outline of the tree glowing as the light band passes over it. *(The layered holo approach is inspired by [LerSent001/holo-card](https://github.com/LerSent001/holo-card).)*

**Opening it:** tap the card. It opens like an ordinary card, then lies down flat. Light runs along the fold from both ends to the middle, and a beam spirals up from the fold, drawing a **sparkling particle tree** with a soft star on top.

**Photos & letters:** your own photos (as polaroids) and letters (as envelopes) hang on the tree. Tap one to see the photo large or read the letter.

**Day & night:** the card switches between a daytime and a night-time look by the viewer's local time (day 7:00 to 17:00). The ☾/☀ button switches between Auto, Day and Night.

Everything is drawn in code with [three.js](https://threejs.org/). There are no image files and no build step.

## Personalise it

```
index.html?to=Emma&from=Shayen&msg=Wishing%20you%20a%20cozy%20and%20magical%20holiday!
```

| Parameter | What it changes | Default |
|-----------|-----------------|---------|
| `to`      | "Dear ...," inside | `Friend` |
| `from`    | Signature ("With love, ...") | `With love` |
| `msg`     | The message | a short Christmas wish |
| `theme`   | Force `day` or `night` | automatic |

## Hang photos and letters on the tree

**Quick (just you, in this browser):** click **Photos & letters**, then add photos or write a letter. They're saved in your browser.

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
| `main.js` | Scene, the card and its holographic cover shader, open/close animation, day/night |
| `art.js` | All the hand-drawn marker art: cover layers, foil masks, inside pages |
| `tree.js` | Particle tree, light beam, light along the fold |
| `deco.js` | Photos & letters: storage, panel, ornaments, viewer |
| `music.js` | Music-box *Jingle Bells* |
| `decorations.json` | Photos/letters everyone sees |
