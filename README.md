# World Cup Live Map

Animated FIFA World Cup 2026 group and knockout map.

## Local Preview

```powershell
npm run dev
```

Open `http://127.0.0.1:5175`.

## Data Refresh

```powershell
npm run refresh:data
npm run refresh:highlights
npm run refresh:timelines
```

The hosted GitHub Pages version uses the seeded JSON data in `src/data/worldCupData.json`.
Official FIFA YouTube highlight links are stored in `src/data/youtubeHighlights.json` and can be refreshed from FIFA's public highlights playlist.
Match timeline events are stored in `src/data/matchTimelines.json` and can be refreshed from ESPN match summaries.
The local server also exposes `/api/world-cup` so the in-app Refresh button can pull current ESPN data while developing locally.

## GitHub Pages

This repo includes a GitHub Actions Pages workflow in `.github/workflows/pages.yml`.
Push the repo to GitHub with Pages enabled for GitHub Actions, and the workflow will publish the static site.
