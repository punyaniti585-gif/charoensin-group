// Serve the static export (`next build` → ./out) for production-mode testing.
// `next start` does not work with `output: "export"`, so use:
//   npm run build && npm run preview      → http://localhost:4000
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(process.argv[2] || "out");
const port = Number(process.argv[3]) || 4000;
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".txt": "text/plain; charset=utf-8",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".mp4": "video/mp4",
  ".woff2": "font/woff2",
};

/* Response headers from vercel.json (next to the export folder), so the
   security headers Vercel will send — CSP, X-Frame-Options, … — can be tested
   locally. PREVIEW_EXTRA_CONNECT_SRC adds origins to connect-src / img-src / media-src for a local
   stand-in API (testing only; Vercel never reads it). */
const headerRules = (() => {
  try {
    const config = JSON.parse(fs.readFileSync(path.join(root, "..", "vercel.json"), "utf8"));
    const extra = (process.env.PREVIEW_EXTRA_CONNECT_SRC || "").trim();
    return (config.headers || []).map((rule) => ({
      test: new RegExp(`^${rule.source}$`),
      headers: rule.headers.map(({ key, value }) => [
        key,
        extra && key.toLowerCase() === "content-security-policy"
          ? ["connect-src", "img-src", "media-src"].reduce((csp, d) => csp.replace(`${d} 'self'`, () => `${d} 'self' ${extra}`), value)
          : value,
      ]),
    }));
  } catch {
    return [];
  }
})();

if (!fs.existsSync(root)) {
  console.error(`No build output at ${root} — run "npm run build" first.`);
  process.exit(1);
}

http
  .createServer((req, res) => {
    const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
    for (const rule of headerRules) if (rule.test.test(urlPath)) for (const [key, value] of rule.headers) res.setHeader(key, value);
    let file = path.join(root, urlPath);
    if (!file.startsWith(root)) {
      res.writeHead(403).end();
      return;
    }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
    if (!fs.existsSync(file)) {
      const notFound = path.join(root, "404.html");
      res.writeHead(404, { "Content-Type": types[".html"] });
      if (fs.existsSync(notFound)) fs.createReadStream(notFound).pipe(res);
      else res.end("Not found");
      return;
    }
    const type = types[path.extname(file).toLowerCase()] || "application/octet-stream";
    const size = fs.statSync(file).size;
    // Byte ranges: browsers stream <video> with Range requests and fail without them
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || "");
    if (m && (m[1] || m[2])) {
      const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
      const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
      if (start > end || start >= size) {
        res.writeHead(416, { "Content-Range": `bytes */${size}` }).end();
        return;
      }
      res.writeHead(206, {
        "Content-Type": type,
        "Content-Length": end - start + 1,
        "Content-Range": `bytes ${start}-${end}/${size}`,
        "Accept-Ranges": "bytes",
      });
      fs.createReadStream(file, { start, end }).pipe(res);
      return;
    }
    res.writeHead(200, { "Content-Type": type, "Content-Length": size, "Accept-Ranges": "bytes" });
    fs.createReadStream(file).pipe(res);
  })
  .listen(port, () => console.log(`Production preview: http://localhost:${port}  (serving ${root})`));
