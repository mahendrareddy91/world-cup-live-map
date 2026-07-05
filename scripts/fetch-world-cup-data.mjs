import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { fetchCurrentWorldCupData } from "./worldcup-data.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outPath = resolve(__dirname, "../src/data/worldCupData.json");

const data = await fetchCurrentWorldCupData();

await mkdir(dirname(outPath), { recursive: true });
await writeFile(outPath, `${JSON.stringify(data, null, 2)}\n`, "utf8");

console.log(`Wrote ${data.matches.length} matches and ${data.groups.length} groups to ${outPath}`);
