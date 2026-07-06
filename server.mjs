import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { fetchCurrentWorldCupData } from "./scripts/worldcup-data.mjs";
import { fetchMatchTimeline } from "./scripts/timeline-data.mjs";

const root = resolve(fileURLToPath(new URL(".", import.meta.url)));
const port = Number(process.env.PORT || 5175);

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml"
};

function safePath(urlPath) {
  const requested = normalize(decodeURIComponent(urlPath.split("?")[0])).replace(/^(\.\.[/\\])+/, "");
  const fullPath = resolve(join(root, requested === "/" ? "index.html" : requested));
  return fullPath.startsWith(root) ? fullPath : join(root, "index.html");
}

async function sendJson(res, status, body) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(JSON.stringify(body));
}

const server = createServer(async (req, res) => {
  try {
    if (req.url?.startsWith("/api/world-cup")) {
      if (req.method !== "GET") {
        await sendJson(res, 405, { error: "Method not allowed" });
        return;
      }

      const data = await fetchCurrentWorldCupData();
      await sendJson(res, 200, data);
      return;
    }

    if (req.url?.startsWith("/api/match-summary")) {
      if (req.method !== "GET") {
        await sendJson(res, 405, { error: "Method not allowed" });
        return;
      }

      const url = new URL(req.url, `http://${req.headers.host || "127.0.0.1"}`);
      const id = url.searchParams.get("id");
      if (!id) {
        await sendJson(res, 400, { error: "Missing match id" });
        return;
      }

      const timeline = await fetchMatchTimeline(id);
      await sendJson(res, 200, timeline);
      return;
    }

    const fullPath = safePath(req.url || "/");
    const fileStat = await stat(fullPath).catch(() => null);
    const filePath = fileStat?.isDirectory() ? join(fullPath, "index.html") : fullPath;
    const content = await readFile(filePath);
    const type = mimeTypes[extname(filePath)] || "application/octet-stream";

    res.writeHead(200, {
      "Content-Type": type,
      "Cache-Control": "no-store"
    });
    res.end(content);
  } catch (error) {
    if (!res.headersSent) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    }
    res.end(error instanceof Error ? error.message : "Not found");
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`World Cup Live Map running at http://127.0.0.1:${port}`);
});
