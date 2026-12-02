/**
 * Thumbnails, background class, per-record tile, and the slim visual index.
 * Does not modify original files in public/archive.
 */
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { existsSync, mkdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { readdir, readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { ROOT } from "../scrapers/base.ts";
import { workSlugFor } from "../src/lib/works.ts";

sharp.cache(false);
sharp.concurrency(2);

/** Placeholder icons sit on an empty field. Skip those when picking homepage tiles. */
async function sparseThumb(hash: string): Promise<boolean> {
  const file = path.join(ROOT, "public/t/400", `${hash}.webp`);
  if (!existsSync(file)) return false;
  const { data, info } = await sharp(file)
    .resize(24, 24, { fit: "fill" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const pixels = info.width * info.height;
  let ink = 0;
  for (let i = 0; i < data.length; i += 3) {
    const luma = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    if (luma < 200) ink += 1;
  }
  return ink / pixels < 0.12;
}

type BgKind = "cutout" | "light" | "dark" | "photo";

type ImageMeta = {
  hash: string;
  w: number;
  h: number;
  bg_kind: BgKind;
  bg_hex: string;
};

type ShardImage = {
  local_path?: string | null;
  original_url?: string;
  hash?: string;
  bg_kind?: BgKind;
  bg_hex?: string;
  width?: number | null;
  height?: number | null;
};

type ShardRecord = {
  id: string;
  title: string;
  year?: string | null;
  domain: string;
  project?: string | null;
  era?: string | null;
  status?: string;
  source?: { name?: string };
  images?: ShardImage[];
  tile?: { hash: string; bg_kind: BgKind; bg_hex: string } | null;
};

type VisualRow = {
  id: string;
  t: string;
  y: string | null;
  m: string;
  w: string | null;
  s: string;
  h: string;
  k: BgKind;
  o: string;
};

const SELECT_MEDIUMS = ["FASHION", "DESIGN", "MUSIC", "PHOTOGRAPHY", "PERFORMANCE", "OBJECTS"];

function slugify(input: string): string {
  const s = input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72);
  return s || "untitled";
}

function toAbs(localPath: string): string {
  if (localPath.startsWith("/")) return path.join(ROOT, "public", localPath.slice(1));
  if (localPath.startsWith("public/")) return path.join(ROOT, localPath);
  return path.join(ROOT, localPath);
}

function hex(r: number, g: number, b: number): string {
  const c = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}

function lum(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

async function classify(bytes: Buffer): Promise<Omit<ImageMeta, "hash">> {
  const { data, info } = await sharp(bytes, { failOn: "none" })
    .rotate()
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const w = info.width;
  const h = info.height;
  const ch = info.channels;
  const cw = Math.max(1, Math.round(w * 0.05));
  const chh = Math.max(1, Math.round(h * 0.05));
  const spots = [
    [0, 0],
    [Math.max(0, w - cw), 0],
    [0, Math.max(0, h - chh)],
    [Math.max(0, w - cw), Math.max(0, h - chh)],
  ];
  const corners = spots.map(([left, top]) => {
    const rw = Math.min(cw, w - left);
    const rh = Math.min(chh, h - top);
    let r = 0;
    let g = 0;
    let b = 0;
    let a = 0;
    let r2 = 0;
    let g2 = 0;
    let b2 = 0;
    let n = 0;
    for (let y = top; y < top + rh; y++) {
      for (let x = left; x < left + rw; x++) {
        const i = (y * w + x) * ch;
        const R = data[i];
        const G = data[i + 1];
        const B = data[i + 2];
        r += R;
        g += G;
        b += B;
        a += data[i + 3];
        r2 += R * R;
        g2 += G * G;
        b2 += B * B;
        n++;
      }
    }
    const mr = r / n;
    const mg = g / n;
    const mb = b / n;
    const std = Math.max(
      Math.sqrt(Math.max(0, r2 / n - mr * mr)),
      Math.sqrt(Math.max(0, g2 / n - mg * mg)),
      Math.sqrt(Math.max(0, b2 / n - mb * mb)),
    );
    return { r: mr, g: mg, b: mb, std, alpha: a / n };
  });
  const avg = corners.reduce(
    (acc, c) => ({ r: acc.r + c.r / 4, g: acc.g + c.g / 4, b: acc.b + c.b / 4 }),
    { r: 0, g: 0, b: 0 },
  );
  const meanLum = lum(avg.r, avg.g, avg.b);
  const uniform = corners.every((c) => c.std < 10);
  const transparent = corners.every((c) => c.alpha < 30);
  let bg_kind: BgKind = "photo";
  if (transparent) bg_kind = "cutout";
  else if (uniform && meanLum > 200) bg_kind = "light";
  else if (uniform && meanLum < 40) bg_kind = "dark";
  return { w, h, bg_kind, bg_hex: hex(avg.r, avg.g, avg.b) };
}

async function writeThumbs(bytes: Buffer, hash: string): Promise<void> {
  const dir400 = path.join(ROOT, "public/t/400");
  const dir1200 = path.join(ROOT, "public/t/1200");
  const p400 = path.join(dir400, `${hash}.webp`);
  const p1200 = path.join(dir1200, `${hash}.webp`);
  if (existsSync(p400) && existsSync(p1200)) return;
  await mkdir(dir400, { recursive: true });
  await mkdir(dir1200, { recursive: true });
  const big = await sharp(bytes, { failOn: "none" })
    .rotate()
    .resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 80, alphaQuality: 80 })
    .toBuffer();
  if (!existsSync(p1200)) await writeFile(p1200, big);
  if (!existsSync(p400)) {
    const small = await sharp(big)
      .resize({ width: 400, height: 400, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80, alphaQuality: 80 })
      .toBuffer();
    await writeFile(p400, small);
  }
}

async function main() {
  mkdirSync(path.join(ROOT, "public/t/400"), { recursive: true });
  mkdirSync(path.join(ROOT, "public/t/1200"), { recursive: true });
  mkdirSync(path.join(ROOT, "public/idx"), { recursive: true });

  const cachePath = path.join(ROOT, "data/image-meta-cache.json");
  const cache: Record<string, ImageMeta> = existsSync(cachePath)
    ? (JSON.parse(readFileSync(cachePath, "utf8")) as Record<string, ImageMeta>)
    : {};

  const dir = path.join(ROOT, "public/records");
  const files = (await readdir(dir)).filter((f) => f.endsWith(".json")).sort();
  const visual: VisualRow[] = [];
  const tileIndex: Record<string, { hash: string; bg_kind: BgKind; bg_hex: string }> = {};
  const imageIndex: Record<string, ImageMeta> = {};
  const counts: Record<BgKind, number> = { cutout: 0, light: 0, dark: 0, photo: 0 };
  let seen = 0;
  let missing = 0;

  const loaded: { file: string; rows: ShardRecord[] }[] = [];
  const paths = new Set<string>();
  for (const file of files) {
    const abs = path.join(dir, file);
    const rows = JSON.parse(await readFile(abs, "utf8")) as ShardRecord[];
    loaded.push({ file: abs, rows });
    for (const row of rows) {
      for (const img of row.images ?? []) {
        if (img.local_path) paths.add(toAbs(img.local_path));
      }
    }
  }

  const metaByPath = new Map<string, ImageMeta>();
  const pathList = [...paths];
  let cursor = 0;
  let processed = 0;
  async function worker() {
    while (cursor < pathList.length) {
      const fileAbs = pathList[cursor++];
      if (!existsSync(fileAbs)) {
        missing++;
        continue;
      }
      try {
        const bytes = await readFile(fileAbs);
        const hash = createHash("sha1").update(bytes).digest("hex").slice(0, 12);
        let meta = cache[hash];
        const thumbReady =
          Boolean(meta) &&
          existsSync(path.join(ROOT, "public/t/400", `${hash}.webp`)) &&
          existsSync(path.join(ROOT, "public/t/1200", `${hash}.webp`));
        if (!thumbReady || !meta) {
          const classified = await classify(bytes);
          meta = { hash, ...classified };
          cache[hash] = meta;
          await writeThumbs(bytes, hash);
        }
        metaByPath.set(fileAbs, meta);
        processed++;
        if (processed % 250 === 0) {
          console.log(`thumbs ${processed}/${pathList.length}`);
          writeFileSync(cachePath, JSON.stringify(cache));
        }
      } catch (err) {
        console.error("image fail", fileAbs, err instanceof Error ? err.message : err);
      }
    }
  }
  await Promise.all(Array.from({ length: 4 }, () => worker()));

  for (const { file, rows } of loaded) {
    for (const row of rows) {
      const images = row.images ?? [];
      for (const img of images) {
        if (!img.local_path) continue;
        const meta = metaByPath.get(toAbs(img.local_path));
        if (!meta) continue;
        img.hash = meta.hash;
        img.bg_kind = meta.bg_kind;
        img.bg_hex = meta.bg_hex;
        imageIndex[`${row.id}|${img.original_url ?? ""}`] = meta;
        counts[meta.bg_kind] += 1;
        seen++;
      }
      const ordered = images.filter((i) => i.hash && i.bg_kind);
      const chosen =
        ordered.find((i) => i.bg_kind === "cutout" || i.bg_kind === "light") ??
        ordered.find((i) => i.bg_kind === "photo") ??
        ordered[0];
      if (chosen?.hash && chosen.bg_kind && chosen.bg_hex) {
        row.tile = { hash: chosen.hash, bg_kind: chosen.bg_kind, bg_hex: chosen.bg_hex };
        tileIndex[row.id] = row.tile;
        const work = workSlugFor(row);
        visual.push({
          id: row.id,
          t: row.title,
          y: row.year ?? null,
          m: row.domain,
          w: work ?? (row.project ? slugify(row.project) : null),
          s: row.status ?? "",
          h: chosen.hash,
          k: chosen.bg_kind,
          o: row.source?.name ?? "",
        });
      } else {
        row.tile = null;
      }
    }
    await writeFile(file, JSON.stringify(rows));
  }

  writeFileSync(cachePath, JSON.stringify(cache));
  writeFileSync(
    path.join(ROOT, "data/image-tiles.json"),
    JSON.stringify({ tiles: tileIndex, images: imageIndex }),
  );

  visual.sort((a, b) => a.id.localeCompare(b.id));
  const visualBuf = Buffer.from(JSON.stringify(visual));
  writeFileSync(path.join(ROOT, "public/idx/visual.json"), visualBuf);
  const gzipBytes = gzipSync(visualBuf).length;

  const homePath = path.join(ROOT, "src/data/home.json");
  let selected: string[] = [];
  if (existsSync(homePath)) {
    try {
      const existing = JSON.parse(readFileSync(homePath, "utf8")) as { selected?: string[] };
      selected = (existing.selected ?? []).filter((id) => visual.some((r) => r.id === id));
    } catch {
      selected = [];
    }
  }
  if (selected.length < 6) {
    const picked: string[] = [];
    for (const medium of SELECT_MEDIUMS) {
      const cand = visual
        .filter((r) => r.m === medium)
        .sort((a, b) => a.id.localeCompare(b.id));
      const order = [
        ...cand.filter((r) => r.k === "cutout" || r.k === "light"),
        ...cand.filter((r) => r.k === "photo"),
        ...cand.filter((r) => r.k === "dark"),
      ];
      let pref = order[0];
      for (const row of order) {
        if (!(await sparseThumb(row.h))) {
          pref = row;
          break;
        }
      }
      if (pref) picked.push(pref.id);
    }
    selected = picked;
    writeFileSync(homePath, JSON.stringify({ selected }, null, 2) + "\n");
  }

  const sample = visual[Math.floor(visual.length / 2)];
  let sampleBytes = 0;
  if (sample) {
    const p = path.join(ROOT, "public/t/400", `${sample.h}.webp`);
    if (existsSync(p)) sampleBytes = statSync(p).size;
  }

  console.log(
    JSON.stringify({
      images: seen,
      missing,
      records_with_tile: visual.length,
      bg_kind: counts,
      visual_gzip_bytes: gzipBytes,
      sample_tile_bytes: sampleBytes,
      sample_hash: sample?.h ?? null,
      selected,
    }),
  );
  if (gzipBytes >= 400 * 1024) {
    console.error(`visual.json gzip ${gzipBytes} exceeds 400KB`);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
