# ✦ Flashy Christmas Card

A 3D holographic Christmas card that runs in the browser.

**The cover** is white watercolour paper with a holographic "flash card" picture set in a soft watercolour oval, framed by red bows, holly and gold snowflakes. The picture is split into three layers: the tree, its star and the sky in the background; the shops, sidewalks, road and people in the middle; and the candle lanterns, the gift basket and the string of lights in front as the subject. When you tilt the card, each layer moves at its own depth. A rainbow light band sweeps across, the outlines light up as the band passes, glitter and star sparkles catch the light, and the gold decorations flash like foil. Snow falls inside the picture. *(Layered holo idea inspired by [LerSent001/holo-card](https://github.com/LerSent001/holo-card).)*

**Opening it:** tap the card. It opens like an ordinary card and lies down flat. A beam of light sweeps in from the left edge of the page to the fold, then spirals up and draws the tree.

**Two trees:** by day, green glitter with coloured baubles and a gold star. By night, dense red, green, white and gold sparkles with a glowing snowflake star and a ring of light.

**Photos & letters:** photos become baubles on the tree. A letter hangs on the tree as an envelope; once someone has opened it on the tree, it also appears written inside the card. Letters can be edited (✎) or removed (✕), including the sample letter.

**Background:** at night, an aurora across the top quarter over a deep starry sky. By day, cream paper with bows and holly.

**Pointer:** your mouse becomes a sparkler.

**Day & night:** the card opens in day or night depending on the viewer's local time (day 7:00 to 17:00). The ☾ Night / ☀ Day button in the top right switches between them; ♪ turns the music on and off. `?theme=day` or `?theme=night` in the link picks one.

**Save video:** first choose **Landscape (16:9)** or **Portrait (9:16)**. The MP4 opens on the cover, which turns to the right and to the left to show off the 3D foil, then opens, and the tree lights up, with music. If there are letters or photos on the tree, the video then opens the letters first and the photos after; with none, it ends on the tree. It renders every frame one by one at 30 fps and encodes them with WebCodecs, so the video is smooth even on a slow computer. Browsers without WebCodecs (Firefox) fall back to recording the screen. Use it on the real page (GitHub Pages), not inside a preview window.

**Share link:** copies a link to your card. Your photos and letters are packed into the link itself (after `#card=`), so nothing is uploaded anywhere. Photos are shrunk to bauble size, so a few photos still make a link of a few KB. Whoever opens the link sees just the card: no Save video, Share link or Photos & letters buttons. When the tree has finished lighting up, they get a **Make my own card** button that opens a fresh card to decorate.

Built with [three.js](https://threejs.org/), with no build step.

## Cover files (`assets/`)

| File | What it is |
|------|-----------|
| `scene-bg.jpg` | Picture layer 1: the tree, its star and the sky |
| `scene-mid.webp` | Picture layer 2: shops, sidewalks, road and people |
| `scene-front.webp` | Picture layer 3: candle lanterns, gift basket, string of lights |
| `scene-contour.png` | Outlines that light up in the holo band (red = tree, green = front objects) |
| `cover-plate.jpg` | Watercolour paper with bows, holly and snowflakes |
| `cover-vignette.png` | The soft oval the picture shows through |
| `cover-foil.png` | Which decorations flash as foil (red = gold foil, green = red bows) |
| `bg-day.jpg` | Daytime page background |

## Hang photos and letters on the tree

Click **Photos & letters**: add photos (each becomes a bauble) or write a letter. Letters can be edited (✎) or removed (✕). Everything is kept in your browser; use **Share link** to send the card with all of it on the tree.

`decorations.json` in the repo holds the sample letter that appears on a fresh card. Edit or empty it to change that default.

## Run it

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

(It must be served over http; opening `index.html` from the file system won't work.)

## Put it online with GitHub Pages

Settings → Pages → *Deploy from a branch* → `main` / `(root)` → Save. The card will be at `https://shayensun.github.io/FlashyChristmasCard/`.

## On Vercel

The card is also live at **https://flashychristmascard.vercel.app/**. Vercel is connected to this repo, so every push to `main` redeploys it automatically. Share links made there point to the Vercel address.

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

## Card hub

`hub/` is a small separate site that gathers three Christmas cards in one place (this card, Holiday Card Workshop, and the Tree of Starlight). It is deployed on Vercel as its own project with **Root Directory = `hub`**: **https://christmas-card-hub.vercel.app/**
