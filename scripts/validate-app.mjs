import { readFile } from "node:fs/promises";

const [html, js, css, data, highlights] = await Promise.all([
  readFile("index.html", "utf8"),
  readFile("src/app.js", "utf8"),
  readFile("src/styles.css", "utf8"),
  readFile("src/data/worldCupData.json", "utf8"),
  readFile("src/data/youtubeHighlights.json", "utf8")
]);

const parsed = JSON.parse(data);
const parsedHighlights = JSON.parse(highlights);
const checks = [
  ["index references app script", html.includes("/src/app.js")],
  ["app renders bracket", js.includes("renderBracket")],
  ["app orders bracket by feeder slots", js.includes("buildBracketOrder")],
  ["app renders official highlights", js.includes("renderHighlightLink")],
  ["styles include responsive query", css.includes("@media")],
  ["seed data includes matches", Array.isArray(parsed.matches) && parsed.matches.length > 0],
  ["seed data includes groups", Array.isArray(parsed.groups) && parsed.groups.length === 12],
  [
    "official FIFA highlights data exists",
    Array.isArray(parsedHighlights.highlights) && parsedHighlights.highlights.length > 0
  ]
];

const failed = checks.filter(([, ok]) => !ok);
if (failed.length) {
  for (const [name] of failed) console.error(`FAIL ${name}`);
  process.exit(1);
}

for (const [name] of checks) console.log(`PASS ${name}`);
