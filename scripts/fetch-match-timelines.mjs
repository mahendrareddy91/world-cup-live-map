import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { fetchMatchTimeline } from "./timeline-data.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataPath = resolve(__dirname, "../src/data/worldCupData.json");
const outPath = resolve(__dirname, "../src/data/matchTimelines.json");

const data = JSON.parse(await readFile(dataPath, "utf8"));
const matches = data.matches.filter((match) => match.id && match.statusKind !== "scheduled");
const timelines = {};

for (const [index, match] of matches.entries()) {
  try {
    timelines[match.id] = await fetchMatchTimeline(match.id);
    console.log(`${index + 1}/${matches.length} ${match.id} ${match.name}`);
  } catch (error) {
    timelines[match.id] = {
      id: match.id,
      fetchedAt: new Date().toISOString(),
      sourceUrl: "",
      status: "Unavailable",
      events: [],
      error: error instanceof Error ? error.message : "Timeline unavailable"
    };
    console.warn(`Timeline unavailable for ${match.id}: ${timelines[match.id].error}`);
  }
}

await mkdir(dirname(outPath), { recursive: true });
await writeFile(
  outPath,
  `${JSON.stringify(
    {
      fetchedAt: new Date().toISOString(),
      source: {
        summaryUrl: "https://site.web.api.espn.com/apis/site/v2/sports/soccer/fifa.world/summary?event={eventId}"
      },
      timelines
    },
    null,
    2
  )}\n`,
  "utf8"
);

console.log(`Wrote ${Object.keys(timelines).length} match timelines to ${outPath}`);
