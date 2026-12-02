/** Named Works. Counts stay derived from records; this list does not invent membership. */
export type WorkDef = {
  slug: string;
  label: string;
  project?: readonly string[];
  era?: readonly string[];
  titleIncludes?: readonly string[];
};

export const WORK_DEFS: readonly WorkDef[] = [
  { slug: "yeezus", label: "Yeezus", project: ["Yeezus", "Yeezus 2"], era: ["Yeezus"] },
  {
    slug: "808s-heartbreak",
    label: "808s & Heartbreak",
    project: ["808s & Heartbreak"],
    era: ["808s & Heartbreak"],
  },
  {
    slug: "the-college-dropout",
    label: "The College Dropout",
    project: ["The College Dropout", "Before The College Dropout"],
    era: ["The College Dropout", "Before The College Dropout"],
  },
  {
    slug: "late-registration",
    label: "Late Registration",
    project: ["Late Registration"],
    era: ["Late Registration"],
  },
  { slug: "graduation", label: "Graduation", project: ["Graduation"], era: ["Graduation"] },
  {
    slug: "donda",
    label: "Donda",
    project: ["DONDA 2 [V1]", "DONDA [V1]", "Donda [V3]", "Donda [V2]", "Donda"],
    era: ["Donda", "DONDA"],
  },
  {
    slug: "the-life-of-pablo",
    label: "The Life Of Pablo",
    project: ["The Life Of Pablo"],
    era: ["The Life Of Pablo"],
  },
  {
    slug: "jesus-is-king",
    label: "Jesus Is King",
    project: ["JESUS IS KING", "Jesus Is King"],
    era: ["Jesus Is King"],
  },
  { slug: "yeezy-season", label: "Yeezy Season", project: ["Yeezy Season"], era: ["Yeezy Season"] },
  {
    slug: "yzy-gap",
    label: "YZY GAP",
    project: ["YZY GAP", "YZY GAP Engineered by Balenciaga"],
    era: ["YZY GAP"],
  },
  {
    slug: "vultures",
    label: "Vultures",
    project: ["VULTURES 1", "VULTURES 2", "Vultures"],
    era: ["Vultures"],
  },
  {
    slug: "glow-in-the-dark",
    label: "Glow In The Dark",
    titleIncludes: ["Glow In The Dark", "Glow in the Dark"],
  },
];

export function workBySlug(slug: string): WorkDef | undefined {
  return WORK_DEFS.find((w) => w.slug === slug);
}

/** One work slug when the record matches a named Work. Title match wins over project. */
export function workSlugFor(input: {
  title?: string | null;
  project?: string | null;
  era?: string | null;
}): string | null {
  const title = input.title ?? "";
  for (const w of WORK_DEFS) {
    if (w.titleIncludes?.some((t) => title.includes(t))) return w.slug;
  }
  for (const w of WORK_DEFS) {
    if (input.project && w.project?.includes(input.project)) return w.slug;
    if (input.era && w.era?.includes(input.era)) return w.slug;
  }
  return null;
}

/** Earliest year that actually holds records, ignoring one-off outliers. */
export function anchorYear(years: Record<string, number> | undefined): number | null {
  if (!years) return null;
  const entries = Object.entries(years)
    .filter(([y, n]) => /^\d{4}$/.test(y) && n > 0)
    .map(([y, n]) => [Number(y), n] as const)
    .sort((a, b) => a[0] - b[0]);
  if (!entries.length) return null;
  const solid = entries.find(([, n]) => n >= 10);
  return solid ? solid[0] : entries[0][0];
}

export function yearSpan(years: Record<string, number> | undefined): string {
  if (!years) return "";
  const nums = Object.entries(years)
    .filter(([y, n]) => /^\d{4}$/.test(y) && n > 0)
    .map(([y]) => Number(y))
    .sort((a, b) => a - b);
  if (!nums.length) return "";
  const a = nums[0];
  const b = nums[nums.length - 1];
  return a === b ? String(a) : `${a}–${b}`;
}
