import http from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { spawn } from "node:child_process";
import { aiMiddleware } from "./ai.mjs";

const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const port = Number(process.env.PORT || 4173);
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".png": "image/png",
  ".mp4": "video/mp4",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};
const api = aiMiddleware(process.env);
const server = http.createServer(
  (req, res) =>
    void api(req, res, async () => {
      const fail = (status) => {
        res.writeHead(status);
        res.end();
      };
      if (!["GET", "HEAD"].includes(req.method)) return fail(405);
      try {
        const pathname = decodeURIComponent(
          new URL(req.url, "http://localhost").pathname,
        );
        const filename = path.resolve(
          dist,
          "." + (pathname === "/" ? "/index.html" : pathname),
        );
        if (!filename.startsWith(path.resolve(dist) + path.sep))
          return fail(403);
        const info = await stat(filename);
        if (!info.isFile()) return fail(404);
        res.writeHead(200, {
          "Content-Type":
            mime[path.extname(filename)] || "application/octet-stream",
          "Content-Length": info.size,
        });
        if (req.method === "HEAD") return res.end();
        createReadStream(filename)
          .on("error", () => res.destroy())
          .pipe(res);
      } catch {
        fail(404);
      }
    }),
);
server.on("error", (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
server.listen(port, "127.0.0.1", () => {
  const url = "http://127.0.0.1:" + server.address().port + "/";
  console.log("AutoTender is running at " + url + "  (Ctrl+C to stop)");
  if (process.platform === "win32" && process.argv.includes("--open"))
    spawn("rundll32.exe", ["url.dll,FileProtocolHandler", url], {
      detached: true,
      stdio: "ignore",
      windowsHide: true,
    }).unref();
});
