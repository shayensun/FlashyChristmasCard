# ✦ Flashy Christmas Card

A 3D Christmas card that runs in the browser.

- **The cover** is a snowy Christmas street at night: lit windows, lamp posts, a town tree, a snowman, with snow falling. It's painted in layers that sit at different depths, so when you **drag to turn the card** the scene has real depth, like a little diorama.
- **Tap the card** (or press *Open the card*): the two doors swing open to the left and right.
- Inside, **a beam of light spirals up from the bottom** and sprays out thousands of glowing particles that form a **sparkling Christmas tree**, finishing with a shining star on top.
- A music-box *Jingle Bells* plays when the card opens (toggle with ♪).

Built with [three.js](https://threejs.org/), no build step and no images: everything is drawn in code.

## Personalise it

Add the recipient's name, your name and a message to the URL:

```
index.html?to=Emma&from=Shayen&msg=Wishing%20you%20a%20cozy%20and%20magical%20holiday!
```

| Parameter | What it changes | Default |
|-----------|-----------------|---------|
| `to`      | “Dear …,” on the inside | `Friend` |
| `from`    | Signature (“With love, …”) | `With love` |
| `msg`     | The message inside | a short Christmas wish |

## Run it

It's a static site, so any web server works:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

(Opening `index.html` directly from the file system won't work, because ES modules need to be served over http.)

## Put it online with GitHub Pages

1. Go to **Settings → Pages** in this repository.
2. Under *Build and deployment*, choose **Deploy from a branch**, branch `main`, folder `/ (root)`, then **Save**.
3. After a minute the card is live at `https://shayensun.github.io/FlashyChristmasCard/`. Add `?to=...&from=...` to send a personal one.

## Files

- `index.html`: page shell and buttons
- `style.css`: UI styling
- `main.js`: everything else: cover painting, 3D card, particle tree, light beam, music
