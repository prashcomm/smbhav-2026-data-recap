# Amazon Smbhav 2026 · Event recap dashboard

A static, self-contained site. It has no build step, no server code and no external CDN calls, so it runs as-is on GitHub Pages, Netlify, Vercel or any web host.

## What's in here

| Path | What it is |
|---|---|
| `index.html` | The page: markup, styles and the animated recap header |
| `app.js` | Chart helpers and every chart, table and figure on the page |
| `mobile-heat.js` | Phone layout for the heatmaps (ranked list + hour picker, stacked rating bars) |
| `dash-shim.js` | Small loader that reads `data/*.json` and draws each `[data-draw]` element |
| `reel.css`, `reel.js` | The motion-graphic recap intro |
| `data/*.json` | 20 aggregated datasets, each shaped `{ "rows": [...] }` |
| `fonts/` | Inter variable font (SIL Open Font License, see `Inter-LICENSE.txt`) |
| `vendor/d3.min.js` | D3 v7.9 (ISC licence, see `d3-LICENSE.txt`) |
| `scripts/agg.py` | Script that built `data/` from the five raw event exports |
| `scripts/verify.py` | Independent re-count used for the audit |
| `.nojekyll` | Tells GitHub Pages to serve the files exactly as they are |

## Publish on GitHub Pages

1. Create a new repository on GitHub, e.g. `smbhav-2026-recap`.
2. Upload the **contents** of this folder to the repository root, so `index.html` sits at the top level.
   - In the browser: open the repo, choose **Add file → Upload files**, drag everything in (including the `data`, `fonts`, `vendor` and `scripts` folders), then commit.
   - From a terminal:
     ```bash
     cd smbhav-2026-recap-site
     git init -b main
     git add .
     git commit -m "Smbhav 2026 recap dashboard"
     git remote add origin https://github.com/<you>/smbhav-2026-recap.git
     git push -u origin main
     ```
3. In the repo, go to **Settings → Pages**. Under *Build and deployment*, set **Source: Deploy from a branch**, **Branch: main**, folder **/ (root)**, then save.
4. After a minute or two the site is live at `https://<you>.github.io/smbhav-2026-recap/`.

Note: a Pages site on a free account is public, even if the repository is private.

## Preview locally

The page loads its data with `fetch`, so opening `index.html` straight from disk won't work. Serve the folder instead:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## Updating the numbers

Re-run `scripts/agg.py` against new exports (it expects the raw files at the paths listed at the top of the script). Then copy the `rows` of each output file into `data/<name>.json`. The page picks up the changes on reload.

## Data and privacy

`data/` holds counts only. It contains no emails or phone numbers. The one exception is `data/leaders.json`, which lists the top-10 leaderboard names and businesses shown on the page. Delete those rows, or replace the names, before publishing if the site shouldn't show them.
