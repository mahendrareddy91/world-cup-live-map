import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HIGHLIGHTS_PLAYLIST_URL = "https://www.youtube.com/playlist?list=PLBRLtDhTHh5o";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outPath = resolve(__dirname, "../src/data/youtubeHighlights.json");

async function fetchText(url, allowTlsFallback = true) {
  try {
    const response = await fetch(url, {
      headers: {
        "accept-language": "en-AU,en;q=0.9",
        "user-agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36"
      }
    });
    if (!response.ok) throw new Error(`${response.status} ${response.statusText} from ${url}`);
    return response.text();
  } catch (error) {
    const reason = error?.cause?.code || error?.code || "";
    if (allowTlsFallback && reason === "SELF_SIGNED_CERT_IN_CHAIN") {
      process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
      return fetchText(url, false);
    }
    throw error;
  }
}

function extractHighlights(html) {
  const titlePattern = /"title":\{"content":"(Highlights \| [^"]*?FIFA World Cup 2026[^"]*)"\}/g;
  const highlights = [];
  const seen = new Set();
  let match;

  while ((match = titlePattern.exec(html))) {
    const searchWindow = html.slice(Math.max(0, match.index - 12000), match.index);
    const videoIds = [...searchWindow.matchAll(/"videoId":"([a-zA-Z0-9_-]{6,})"/g)].map((item) => item[1]);
    const id = videoIds.at(-1);

    if (!id || seen.has(id)) continue;
    seen.add(id);
    highlights.push({
      id,
      title: match[1].replace(" |FIFA", " | FIFA"),
      url: `https://www.youtube.com/watch?v=${id}`
    });
  }

  return highlights;
}

const html = await fetchText(HIGHLIGHTS_PLAYLIST_URL);
const highlights = extractHighlights(html);

if (highlights.length < 10) {
  throw new Error(`Only found ${highlights.length} FIFA highlight videos; refusing to overwrite highlight data.`);
}

const payload = {
  fetchedAt: new Date().toISOString(),
  source: {
    playlistUrl: HIGHLIGHTS_PLAYLIST_URL,
    channelUrl: "https://www.youtube.com/@fifa"
  },
  highlights
};

await mkdir(dirname(outPath), { recursive: true });
await writeFile(outPath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");

console.log(`Wrote ${highlights.length} official FIFA YouTube highlights to ${outPath}`);
