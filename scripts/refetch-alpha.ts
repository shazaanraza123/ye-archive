/**
 * Re-download black-background candidates and keep alpha as WebP.
 * Does not touch images that are not in data/black-bg-candidates.json.
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import {
  ROOT,
  fetchBuffer,
  isChromeUrl,
  MIN_IMAGE_BYTES,
  MAX_IMAGE_BYTES,
  MAX_STORE_EDGE,
} from "../scrapers/base.ts";
import type { BlackCandidate } from "./find-black-bg.ts";

sharp.cache(false);

type ReportItem = {
  id: string;
  local_path: string;
  original_url: string;
  error?: string;
  width?: number;
  height?: number;
};

function toAbs(localPath: string): string {
  if (localPath.startsWith("/")) return path.join(ROOT, "public", localPath.slice(1));
  if (localPath.startsWith("public/")) return path.join(ROOT, localPath);
  return path.join(ROOT, localPath);
}

function toWebp(localPath: string): string {
  return localPath.replace(/\.[a-z0-9]+$/i, ".webp");
}

async function main() {
  const file = path.join(ROOT, "data/black-bg-candidates.json");
  const reportPath = path.join(ROOT, "data/refetch-alpha-report.json");
  const input = JSON.parse(await readFile(file, "utf8")) as { candidates: BlackCandidate[] };
  const candidates = input.candidates ?? [];
  const ok: ReportItem[] = [];
  const skipped_no_alpha: ReportItem[] = [];
  const failed: ReportItem[] = [];
  try {
    const prev = JSON.parse(await readFile(reportPath, "utf8")) as {
      ok?: ReportItem[];
      skipped_no_alpha?: ReportItem[];
    };
    ok.push(...(prev.ok ?? []));
    skipped_no_alpha.push(...(prev.skipped_no_alpha ?? []));
  } catch {
    /* first run */
  }
  const done = new Set([...ok, ...skipped_no_alpha].map((r) => `${r.id}|${r.original_url}`));

  const byHost = new Map<string, BlackCandidate[]>();
  for (const c of candidates) {
    let host = "unknown";
    try {
      host = new URL(c.original_url).host;
    } catch {
      /* keep unknown */
    }
    const list = byHost.get(host) ?? [];
    list.push(c);
    byHost.set(host, list);
  }

  let sinceFlush = 0;
  let flushChain: Promise<void> = Promise.resolve();
  function flush() {
    const payload = JSON.stringify({
      generated_at: new Date().toISOString(),
      ok,
      skipped_no_alpha,
      failed,
      partial: true,
    });
    flushChain = flushChain.then(() => writeFile(reportPath, payload));
    return flushChain;
  }

  async function runHost(list: BlackCandidate[]) {
    for (const c of list) {
      if (done.has(`${c.id}|${c.original_url}`)) continue;
      const item: ReportItem = { id: c.id, local_path: c.local_path, original_url: c.original_url };
      if (isChromeUrl(c.original_url)) {
        failed.push({ ...item, error: "chrome-asset" });
        continue;
      }
      const got = await fetchBuffer(c.original_url);
      if (!got.ok || got.buffer.length < MIN_IMAGE_BYTES || got.buffer.length > MAX_IMAGE_BYTES) {
        failed.push({ ...item, error: got.error || `bad-bytes-${got.buffer.length}` });
        continue;
      }
      let meta: sharp.Metadata;
      try {
        meta = await sharp(got.buffer, { failOn: "none" }).metadata();
      } catch (e) {
        failed.push({ ...item, error: e instanceof Error ? e.message : "unreadable" });
        continue;
      }
      if (!meta.hasAlpha) {
        skipped_no_alpha.push(item);
        continue;
      }
      const w = meta.width || 0;
      const h = meta.height || 0;
      if (!w || !h) {
        failed.push({ ...item, error: "no-dimensions" });
        continue;
      }
      const long = Math.max(w, h);
      const scale = long > MAX_STORE_EDGE ? MAX_STORE_EDGE / long : 1;
      const outW = Math.round(w * scale);
      const outH = Math.round(h * scale);
      const destAbs = toAbs(toWebp(c.local_path));
      await mkdir(path.dirname(destAbs), { recursive: true });
      try {
        let pipeline = sharp(got.buffer, { failOn: "none" }).rotate();
        if (scale < 1) {
          pipeline = pipeline.resize({ width: outW, height: outH, fit: "inside", withoutEnlargement: true });
        }
        await pipeline.webp({ quality: 88, alphaQuality: 90 }).toFile(destAbs);
      } catch (e) {
        failed.push({ ...item, error: e instanceof Error ? e.message : "encode-failed" });
        continue;
      }
      ok.push({
        ...item,
        local_path: toWebp(c.local_path),
        width: scale < 1 ? outW : w,
        height: scale < 1 ? outH : h,
      });
      sinceFlush++;
      if (sinceFlush >= 20) {
        sinceFlush = 0;
        console.log(`ok ${ok.length} skipped ${skipped_no_alpha.length} failed ${failed.length}`);
        await flush();
      }
    }
  }

  await Promise.all([...byHost.values()].map((list) => runHost(list)));

  const saved = new Map<string, ReportItem>();
  for (const row of ok) saved.set(`${row.id}|${row.original_url}`, row);

  const shardDir = path.join(ROOT, "public/records");
  const { readdir } = await import("node:fs/promises");
  const shardFiles = (await readdir(shardDir)).filter((f) => f.endsWith(".json"));
  let shardUpdates = 0;
  for (const name of shardFiles) {
    const abs = path.join(shardDir, name);
    const rows = JSON.parse(await readFile(abs, "utf8")) as {
      id: string;
      images?: { original_url?: string; local_path?: string | null; width?: number | null; height?: number | null }[];
    }[];
    let changed = false;
    for (const row of rows) {
      for (const img of row.images ?? []) {
        const hit = saved.get(`${row.id}|${img.original_url ?? ""}`);
        if (!hit) continue;
        img.local_path = hit.local_path;
        if (hit.width) img.width = hit.width;
        if (hit.height) img.height = hit.height;
        changed = true;
        shardUpdates++;
      }
    }
    if (changed) await writeFile(abs, JSON.stringify(rows));
  }

  const archivePath = path.join(ROOT, "data/archive.json");
  const archive = JSON.parse(await readFile(archivePath, "utf8")) as {
    id: string;
    images?: { original_url?: string; local_path?: string | null; width?: number | null; height?: number | null }[];
  }[];
  let archiveUpdates = 0;
  for (const row of archive) {
    for (const img of row.images ?? []) {
      const hit = saved.get(`${row.id}|${img.original_url ?? ""}`);
      if (!hit || !img.local_path) continue;
      img.local_path = toWebp(img.local_path);
      if (hit.width) img.width = hit.width;
      if (hit.height) img.height = hit.height;
      archiveUpdates++;
    }
  }
  await writeFile(archivePath, JSON.stringify(archive));

  const report = {
    generated_at: new Date().toISOString(),
    ok,
    skipped_no_alpha,
    failed,
    shard_updates: shardUpdates,
    archive_updates: archiveUpdates,
    partial: false,
  };
  await writeFile(reportPath, JSON.stringify(report));
  console.log(
    JSON.stringify({
      ok: ok.length,
      skipped_no_alpha: skipped_no_alpha.length,
      failed: failed.length,
      shard_updates: shardUpdates,
      archive_updates: archiveUpdates,
    }),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
