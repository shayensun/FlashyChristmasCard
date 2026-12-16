# ✦ Flashy Christmas Card

A 3D holographic Christmas card that runs in the browser.

**The cover** is white watercolour paper with a holographic "flash card" picture set in a soft watercolour oval, framed by red bows, holly and gold snowflakes. The picture is split into three layers: the tree and sky in the background, the shops and sidewalks on both sides in the middle, and the people walking down the street in front as the subject. When you tilt the card, each layer moves at its own depth. A rainbow light band sweeps across, the outlines light up as the band passes, glitter and star sparkles catch the light, and the gold decorations flash like foil. Snow falls inside the picture. *(Layered holo idea inspired by [LerSent001/holo-card](https://github.com/LerSent001/holo-card).)*

**Opening it:** tap the card. It opens like an ordinary card and lies down flat. A beam of light sweeps in from the left edge of the page to the fold, then spirals up and draws the tree.

**Two trees:** by day, green glitter with coloured baubles and a gold star. By night, dense red, green, white and gold sparkles with a glowing snowflake star and a ring of light.

**Photos & letters:** photos become baubles on the tree. A letter hangs on the tree as an envelope, and once the tree has lit up it also appears written inside the card. A sample letter is there by default; you can remove it.

**Background:** at night, an aurora across the top quarter over a deep starry sky. By day, cream paper with bows and holly.

**Pointer:** your mouse becomes a sparkler.

**Day & night:** the card opens in day or night depending on the viewer's local time (day 7:00 to 17:00). Pull the lever in the top right to switch day/night (the ball shows ☀ or ☾); the second lever turns the music on and off (♪). `?theme=day` or `?theme=night` in the link picks one.

**Save video:** makes a 20-second MP4 of the whole thing (tilting cover, opening, the tree lighting up, with music). It renders every frame one by one at 30 fps and encodes them with WebCodecs, so the video is smooth even on a slow computer. Browsers without WebCodecs (Firefox) fall back to recording the screen. Use it on the real page (GitHub Pages), not inside a preview window.

**Share link:** copies a link to your card. Your photos and letters are packed into the link itself (after `#card=`), so nothing is uploaded anywhere. Photos are shrunk to bauble size, so a few photos still make a link of a few KB.

Built with [three.js](https://threejs.org/), with no build step.

## Cover files (`assets/`)

| File | What it is |
|------|-----------|
| `scene-bg.jpg` | Picture layer 1: the tree, sky and road (areas hidden behind the shops and people are repainted) |
| `scene-mid.webp` | Picture layer 2: the shops and sidewalks on both sides, plus the basket and lanterns |
| `scene-people.webp` | Picture layer 3: the people on the road |
| `scene-contour.png` | Outlines that light up in the holo band (red = tree, green = people) |
| `cover-plate.jpg` | Watercolour paper with bows, holly and snowflakes |
| `cover-vignette.png` | The soft oval the picture shows through |
| `cover-foil.png` | Which decorations flash as foil (red = gold foil, green = red bows) |
| `bg-day.jpg` | Daytime page background |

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
| `sparkler.js` | Sparkler pointer |
| `decorations.json` | Photos/letters everyone sees |
