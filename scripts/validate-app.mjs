import { readFile } from "node:fs/promises";

const [html, js, css, data, highlights, timelines] = await Promise.all([
  readFile("index.html", "utf8"),
  readFile("src/app.js", "utf8"),
  readFile("src/styles.css", "utf8"),
  readFile("src/data/worldCupData.json", "utf8"),
  readFile("src/data/youtubeHighlights.json", "utf8"),
  readFile("src/data/matchTimelines.json", "utf8")
]);

const parsed = JSON.parse(data);
const parsedHighlights = JSON.parse(highlights);
const parsedTimelines = JSON.parse(timelines);
const checks = [
  ["index references app script", html.includes("/src/app.js")],
  ["app renders bracket", js.includes("renderBracket")],
  ["app orders bracket by feeder slots", js.includes("buildBracketOrder")],
  ["app renders official highlights", js.includes("renderHighlightLink")],
  ["app includes spoiler-free mode", js.includes("spoilerFree")],
  ["app includes followed-team calendar", js.includes("calendar-followed")],
  ["app includes auto refresh alerts", js.includes("scheduleAutoRefresh")],
  ["app includes timeline panel", js.includes("renderTimelinePanel")],
  ["app includes PNG export", js.includes("exportBracketPng")],
  ["app includes timezone switcher", js.includes("data-time-mode")],
  ["app refresh falls back to public ESPN APIs", js.includes("fetchLiveWorldCupData") && js.includes("SCOREBOARD_URL")],
  ["styles include responsive query", css.includes("@media")],
  ["seed data includes matches", Array.isArray(parsed.matches) && parsed.matches.length > 0],
  ["seed data includes groups", Array.isArray(parsed.groups) && parsed.groups.length === 12],
  [
    "official FIFA highlights data exists",
    Array.isArray(parsedHighlights.highlights) && parsedHighlights.highlights.length > 0
  ],
  ["match timeline data exists", Object.keys(parsedTimelines.timelines || {}).length > 0]
];

const failed = checks.filter(([, ok]) => !ok);
if (failed.length) {
  for (const [name] of failed) console.error(`FAIL ${name}`);
  process.exit(1);
}

for (const [name] of checks) console.log(`PASS ${name}`);
