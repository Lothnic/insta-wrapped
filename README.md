# Instagram Wrapped

By [lothnic](https://lothnic.dev). Live at **[insta.lothnic.dev](https://insta.lothnic.dev)**.

[![Instagram Wrapped, made from the data file Instagram gives you](share.jpg)](https://insta.lothnic.dev)

Give it the data file Instagram lets you download, and it plays your year back as a Wrapped. Anybody can use it with their own file.

- **Nothing is uploaded.** The file is opened and counted in the visitor's own browser. The page's security policy tells the browser to block it from sending data, and it works with the internet off.
- **No AI.** Every number is counted, or worked out by a fixed formula. The same file always gives the same answers.
- **Slides look after themselves.** If a file has nothing for a slide (no DMs, no nicknames, no posts), that slide is left out.

It's plain HTML, CSS and JavaScript, with no build step, no server code and nothing to install.

## Try it

Open `index.html` in a browser and choose an export zip. If Instagram split the export, choose all the parts together. "I've already unzipped it" takes a folder instead.

## Put it online

It lives at https://insta.lothnic.dev, on Vercel. Every push to `main` goes live by itself, usually within a minute, so run the tests first (see below). Other branches get their own preview address.

`.vercelignore` keeps the tests, the tools and this README out of it. Any other host for plain files works too. If the address changes, update the full links near the top of `index.html`, `robots.txt` and `sitemap.xml`, or search engines and shared links will point at the old one, and `SITE` in `story.js`, which is printed on saved pictures.

## What's what

| File | What it does |
|---|---|
| `core.js` | Reads the export and works out every number |
| `story.js` | Draws the slides |
| `app.js` | Choosing a file, the reminder, the menu, saving pictures |
| `index.html`, `style.css` | The page around it |
| `example.js` | Answers for the made-up person on the front page |
| `fonts.js` | The two typefaces, kept inside so the page never fetches anything |
| `share.jpg` | The picture for shared links |
| `robots.txt`, `sitemap.xml`, `icon.png`, `favicon.ico` | For search engines |
| `344bc6….txt` | Proves to Bing and others (IndexNow) that update notices come from this site |

## How the numbers work

The page explains each one under "How it's counted". The one that isn't a plain count is **reels all year**, because Instagram only lists the reels from the last few weeks. It's scaled up in two ways:

- **By likes:** reels watched ÷ reels liked in those weeks, × reels liked all year.
- **By days:** reels watched per day in those weeks, × days with any activity all year.

The slide shows the middle of the two, rounded to two figures, and says it's an estimate. It's left out when the list has fewer than 100 reels, covers less than a week, or already covers most of the year.

## Changing it

```
node --test                           # run the tests (Node 26 is what they were run on)
node tools/make-example.mjs 2026      # rebuild example.js after changing core.js or tools/demo.js
```

The tests use invented people whose numbers can be worked out on paper (`test/people.mjs`).

The signature is `SIG` in `story.js` (the last slide and every saved picture) and the top links, byline and footer in `index.html`.

## Every December

People search for "Instagram Wrapped" with the year. Change the year in the title and under "Questions about Instagram Wrapped" in `index.html`, and the date in `sitemap.xml`.

## Known limits

- The export has to be JSON. HTML exports are recognised and politely refused.
- Lines Instagram adds to chats ("You missed a call", nickname changes) are only recognised in English. In other languages they count as messages, and the nickname slide doesn't appear.
- It needs a browser from about 2023 or later to open a zip. Older ones can use the unzipped folder.
- Instagram changes its file format now and then. `norm()` in `core.js` is where a new shape would be added.

## Licence

The code is under the [MIT licence](LICENSE). The two typefaces inside `fonts.js` have their own, the SIL Open Font License, included as [`FONTS.txt`](FONTS.txt).

Not made by, or connected to, Instagram, Meta or Spotify.
