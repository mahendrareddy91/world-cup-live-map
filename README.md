# Football 2026

A football companion for Australian viewers, with a World Cup bracket and a beginner-friendly club football hub.

## Routes

- `/` - Football 2026 home and current match rail
- `/?view=world-cup` - animated FIFA World Cup 2026 group and knockout map
- `/?view=leagues` - club competitions, near-term fixtures, AEST/local time, follow controls, viewing links and ICS export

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

The hosted GitHub Pages version starts with `src/data/worldCupData.json`, then performs a live World Cup refresh in the browser.
Club fixtures use ESPN's public scoreboards for supported competitions, with the verified 2026 Australia Cup Round of 32 schedule stored in `src/football-catalog.js`.
Australian viewing buttons link to official broadcaster or competition pages. Entries marked for checking are intentionally not presented as confirmed rights.
Official FIFA YouTube highlight links are stored in `src/data/youtubeHighlights.json` and can be refreshed from FIFA's public highlights playlist.
Match timeline events are stored in `src/data/matchTimelines.json` and can be refreshed from ESPN match summaries.
The local server also exposes `/api/world-cup` so the in-app Refresh button can pull current ESPN data while developing locally.

## GitHub Pages

This repo includes a GitHub Actions Pages workflow in `.github/workflows/pages.yml`.
Push the repo to GitHub with Pages enabled for GitHub Actions, and the workflow will publish the static site.
