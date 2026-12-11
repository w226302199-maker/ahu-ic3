#!/usr/bin/env node
/* ==========================================================
 *  本地预览服务器（可选，只是为了在自己电脑上看看效果）
 *
 *  用法：node scripts/serve.mjs       然后打开 http://127.0.0.1:8000
 *  按 Ctrl + C 停止
 * ========================================================== */

import http from "node:http";
import { promises as fs } from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const PORT = Number(process.env.PORT || 8000);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/plain; charset=utf-8",
};

const server = http.createServer(async (req, res) => {
  try {
    let rel = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    if (rel.endsWith("/")) rel += "index.html";
    const full = path.join(ROOT, path.normalize(rel).replace(/^([/\\])+/, ""));

    // 防止跳出仓库目录
    if (!full.startsWith(ROOT)) {
      res.writeHead(403).end("Forbidden");
      return;
    }

    const data = await fs.readFile(full);
    res.writeHead(200, {
      "Content-Type": MIME[path.extname(full).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-store",
    });
    res.end(data);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("404 找不到文件");
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`本地预览已启动： http://127.0.0.1:${PORT}`);
  console.log("按 Ctrl + C 停止");
});
