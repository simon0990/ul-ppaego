// 로컬 확인용 서버. http://localhost:4173/ul-ppaego/
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "dist"); const base = process.env.BASE_PATH ?? "/ul-ppaego"; const port = Number(process.env.PORT || 4173);
const types = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".xml": "application/xml", ".txt": "text/plain; charset=utf-8", ".webmanifest": "application/manifest+json" };
http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (!p.startsWith(base)) { res.writeHead(302, { Location: base + "/" }); return res.end(); }
  p = p.slice(base.length) || "/"; if (p.endsWith("/")) p += "index.html";
  const file = path.join(dist, path.normalize(p));
  fs.readFile(file, (err, buf) => { if (err || !file.startsWith(dist)) { res.writeHead(404, { "Content-Type": types[".html"] }); return res.end(fs.existsSync(path.join(dist, "404.html")) ? fs.readFileSync(path.join(dist, "404.html")) : "404"); } res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" }); res.end(buf); });
}).listen(port, () => console.log(`http://localhost:${port}${base}/`));
