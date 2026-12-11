#!/usr/bin/env node
/* ==========================================================
 *  扫描资料库文件，生成 data.json（网页读取的索引）
 *
 *  用法：node scripts/build-index.mjs
 *  说明：在仓库根目录执行。GitHub Actions 会自动跑这个脚本，
 *        本地装了 Node 也可以手动跑一次看效果。
 * ========================================================== */

import { promises as fs } from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const ROOT = process.cwd();
const OUT_FILE = path.join(ROOT, "data.json");

// 这些顶层目录不放资料，扫描时跳过
const EXCLUDE_TOP = new Set([
  ".git",
  ".github",
  "assets",
  "scripts",
  "node_modules",
  ".vscode",
  ".idea",
  ".edgetmp",
]);

// 这些文件名不算资料
const SKIP_FILES = new Set([
  ".gitkeep",
  ".nojekyll",
  ".DS_Store",
  "Thumbs.db",
  "desktop.ini",
  "data.json",
  "index.html",
]);

const WARN_SIZE = 90 * 1024 * 1024; // 单文件软上限
const HARD_SIZE = 100 * 1024 * 1024; // GitHub 硬限制
const WARN_TOTAL = 800 * 1024 * 1024; // 仓库建议控制在 1GB 内

function toPosix(p) {
  return p.split(path.sep).join("/");
}

/** 分类名去掉开头的编号： "01-课程资料" -> "课程资料" */
function cleanName(name) {
  return name.replace(/^\d+\s*[-_.、\s]\s*/, "").trim() || name;
}

/** 尽量从 git 历史里拿到每个文件的最后提交时间；没有 git 就用文件修改时间 */
async function collectGitDates() {
  const map = new Map();
  try {
    const { stdout } = await execFileAsync(
      "git",
      ["-c", "core.quotepath=false", "log", "--pretty=format:@@%cI", "--name-only", "--no-renames"],
      { cwd: ROOT, maxBuffer: 64 * 1024 * 1024 }
    );
    let current = null;
    for (const rawLine of stdout.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) continue;
      if (line.startsWith("@@")) {
        current = line.slice(2).trim();
        continue;
      }
      if (current && !map.has(line)) map.set(line, current);
    }
    return { map, hasGit: true };
  } catch {
    return { map, hasGit: false };
  }
}

async function walk(dir, files) {
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === ".git") continue;
      await walk(full, files);
    } else if (entry.isFile()) {
      if (SKIP_FILES.has(entry.name)) continue;
      if (entry.name.startsWith(".")) continue;
      files.push(full);
    }
  }
}

function formatSize(bytes) {
  if (bytes < 1024) return bytes + " B";
  const kb = bytes / 1024;
  if (kb < 1024) return kb.toFixed(kb < 10 ? 1 : 0) + " KB";
  const mb = kb / 1024;
  if (mb < 1024) return mb.toFixed(mb < 10 ? 1 : 0) + " MB";
  return (mb / 1024).toFixed(2) + " GB";
}

async function main() {
  const topEntries = await fs.readdir(ROOT, { withFileTypes: true });
  const dirs = topEntries
    .filter((e) => e.isDirectory() && !EXCLUDE_TOP.has(e.name) && !e.name.startsWith("."))
    .map((e) => e.name)
    .sort();

  const { map: gitDates, hasGit } = await collectGitDates();

  const rawFiles = [];
  for (const dir of dirs) {
    await walk(path.join(ROOT, dir), rawFiles);
  }

  const items = [];
  let totalSize = 0;
  const warnings = [];

  for (const full of rawFiles) {
    const rel = toPosix(path.relative(ROOT, full));
    const parts = rel.split("/");
    const category = cleanName(parts[0]);
    const subject = parts.length > 2 ? cleanName(parts[1]) : "";
    const name = parts[parts.length - 1];
    const ext = (name.split(".").pop() || "").toLowerCase();

    let stat;
    try {
      stat = await fs.stat(full);
    } catch {
      continue;
    }

    totalSize += stat.size;
    if (stat.size > WARN_SIZE) {
      warnings.push(
        `文件偏大：${rel}（${formatSize(stat.size)}）` +
          (stat.size > HARD_SIZE ? " —— 超过 100MB，GitHub 存不了，请改用网盘链接" : "")
      );
    }

    items.push({
      path: rel,
      name,
      ext,
      category,
      subject,
      size: stat.size,
      sizeText: formatSize(stat.size),
      mtime: gitDates.get(rel) || stat.mtime.toISOString(),
      big: stat.size > HARD_SIZE,
    });
  }

  items.sort((a, b) => new Date(b.mtime) - new Date(a.mtime));

  const data = {
    generatedAt: new Date().toISOString(),
    count: items.length,
    totalSize,
    totalSizeText: formatSize(totalSize),
    source: hasGit ? "git" : "filesystem",
    items,
  };

  await fs.writeFile(OUT_FILE, JSON.stringify(data, null, 2) + "\n", "utf8");

  console.log(`✔ 已生成 data.json：${items.length} 个文件，共 ${formatSize(totalSize)}`);
  if (!hasGit) console.log("  （未检测到 git，日期使用文件修改时间）");
  if (totalSize > WARN_TOTAL) {
    console.warn(`⚠ 仓库体积 ${formatSize(totalSize)} 已接近 GitHub 建议上限 1GB`);
  }
  warnings.forEach((w) => console.warn("⚠ " + w));
  if (warnings.length === 0) console.log("✔ 没有超过大小限制的文件");
}

main().catch((err) => {
  console.error("生成索引失败：", err);
  process.exitCode = 1;
});
