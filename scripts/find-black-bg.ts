/**
 * Find opaque near-black corner images whose source was a PNG, WebP, or
 * Google Drive file. Those are the JPEG encodes that dropped alpha.
 */
import { readdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { ROOT } from "../scrapers/base.ts";

sharp.cache(false);
sharp.concurrency(2);

type ShardImage = { local_path?: string | null; original_url?: string };
type ShardRecord = {
  id: string;
  source?: { name?: string };
  images?: ShardImage[];
};

export type BlackCandidate = {
  id: string;
  local_path: string;
  original_url: string;
  source: string;
};

function isCandidateUrl(url: string): boolean {
  try {
    const u = new URL(url);
    const p = u.pathname.toLowerCase();
    if (u.hostname.includes("googleusercontent.com") && u.pathname.includes("/d/")) return true;
    if (p.endsWith(".png") || p.endsWith(".webp")) return true;
  } catch {
    const p = url.split("?")[0].toLowerCase();
    if (p.endsWith(".png") || p.endsWith(".webp")) return true;
  }
  return false;
}

function toAbs(localPath: string): string {
  if (localPath.startsWith("/")) return path.join(ROOT, "public", localPath.slice(1));
  if (localPath.startsWith("public/")) return path.join(ROOT, localPath);
  return path.join(ROOT, localPath);
}

function cornerStats(
  data: Buffer,
  width: number,
  channels: number,
  left: number,
  top: number,
  size: number,
): { mean: number; std: number; alpha: number } {
  let sum = 0;
  let sum2 = 0;
  let alpha = 0;
  let n = 0;
  for (let y = top; y < top + size; y++) {
    for (let x = left; x < left + size; x++) {
      const i = (y * width + x) * channels;
      const lum = (data[i] + data[i + 1] + data[i + 2]) / 3;
      sum += lum;
      sum2 += lum * lum;
      if (channels > 3) alpha += data[i + 3];
      n++;
    }
  }
  const mean = sum / n;
  const variance = Math.max(0, sum2 / n - mean * mean);
  return { mean, std: Math.sqrt(variance), alpha: channels > 3 ? alpha / n : 255 };
}

async function opaqueBlackCorners(file: string): Promise<boolean> {
  const { data, info } = await sharp(file, { failOn: "none" })
    .rotate()
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const w = info.width;
  const h = info.height;
  if (w < 8 || h < 8) return false;
  const spots = [
    [0, 0],
    [w - 8, 0],
    [0, h - 8],
    [w - 8, h - 8],
  ];
  for (const [left, top] of spots) {
    const s = cornerStats(data, w, info.channels, left, top, 8);
    // Transparent corners are already a cut-out, not a black box.
    if (s.alpha < 240) return false;
    if (s.mean >= 6 || s.std >= 3) return false;
  }
  return true;
}

async function main() {
  const dir = path.join(ROOT, "public/records");
  const files = (await readdir(dir)).filter((f) => f.endsWith(".json"));
  const jobs: BlackCandidate[] = [];
  for (const file of files) {
    const rows = JSON.parse(await readFile(path.join(dir, file), "utf8")) as ShardRecord[];
    for (const row of rows) {
      for (const img of row.images ?? []) {
        if (!img.local_path || !img.original_url) continue;
        if (!isCandidateUrl(img.original_url)) continue;
        jobs.push({
          id: row.id,
          local_path: img.local_path,
          original_url: img.original_url,
          source: row.source?.name ?? "unknown",
        });
      }
    }
  }

  const candidates: BlackCandidate[] = [];
  const counts: Record<string, number> = {};
  let checked = 0;
  let missing = 0;
  const concurrency = 4;
  let cursor = 0;

  async function worker() {
    while (cursor < jobs.length) {
      const job = jobs[cursor++];
      const abs = toAbs(job.local_path);
      if (!existsSync(abs)) {
        missing++;
        continue;
      }
      try {
        if (await opaqueBlackCorners(abs)) {
          candidates.push(job);
          counts[job.source] = (counts[job.source] ?? 0) + 1;
        }
      } catch {
        /* unreadable image */
      }
      checked++;
      if (checked % 400 === 0) {
        console.log(`checked ${checked}/${jobs.length} black ${candidates.length}`);
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));

  const out = {
    generated_at: new Date().toISOString(),
    checked,
    missing,
    candidate_urls: jobs.length,
    counts_by_source: counts,
    candidates,
  };
  await writeFile(path.join(ROOT, "data/black-bg-candidates.json"), JSON.stringify(out));
  console.log(
    JSON.stringify({
      checked,
      missing,
      candidate_urls: jobs.length,
      black: candidates.length,
      counts_by_source: counts,
    }),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
