import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
const script = fileURLToPath(new URL("./read-scan.ps1", import.meta.url));
export async function readScan(req, res) {
  const reply = (status, body) => {
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(body));
  };
  if (process.platform !== "win32")
    return reply(503, { error: "Local Windows OCR unavailable" });
  if (
    req.method !== "POST" ||
    req.headers.origin !== "http://" + req.headers.host ||
    req.headers["content-type"] !== "image/png"
  )
    return reply(403, { error: "A local image request is required" });
  try {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 12 * 1024 * 1024)
        return reply(413, { error: "Image too large" });
      chunks.push(chunk);
    }
    const bitmap = Buffer.concat(chunks);
    if (
      bitmap.length < 24 ||
      !bitmap.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")) ||
      Math.max(bitmap.readUInt32BE(16), bitmap.readUInt32BE(20)) > 4096
    )
      return reply(400, { error: "Unsupported image" });
    const text = await new Promise((resolve, reject) => {
      const ps = spawn(
        "powershell.exe",
        ["-NoProfile", "-NonInteractive", "-File", script],
        {
          windowsHide: true,
          timeout: 65000,
          stdio: ["pipe", "pipe", "ignore"],
        },
      );
      let out = "";
      ps.stdout.setEncoding("utf8");
      ps.stdout.on("data", (chunk) => (out += chunk));
      ps.on("error", reject);
      ps.stdin.on("error", reject);
      ps.on("close", (code) =>
        code === 0 ? resolve(out) : reject(Error("OCR unavailable")),
      );
      ps.stdin.end(bitmap.toString("base64"));
    });
    reply(200, { text });
  } catch {
    reply(422, { error: "OCR could not read this image" });
  }
}
