import { readFile } from "node:fs/promises";

const [html, js, css, data] = await Promise.all([
  readFile("index.html", "utf8"),
  readFile("src/app.js", "utf8"),
  readFile("src/styles.css", "utf8"),
  readFile("src/data/worldCupData.json", "utf8")
]);

const parsed = JSON.parse(data);
const checks = [
  ["index references app script", html.includes("/src/app.js")],
  ["app renders bracket", js.includes("renderBracket")],
  ["styles include responsive query", css.includes("@media")],
  ["seed data includes matches", Array.isArray(parsed.matches) && parsed.matches.length > 0],
  ["seed data includes groups", Array.isArray(parsed.groups) && parsed.groups.length === 12]
];

const failed = checks.filter(([, ok]) => !ok);
if (failed.length) {
  for (const [name] of failed) console.error(`FAIL ${name}`);
  process.exit(1);
}

for (const [name] of checks) console.log(`PASS ${name}`);
