import home from "@/data/home.generated.json";

const URLS: Record<string, string> = Object.fromEntries(
  home.sources.filter((s) => s.url).map((s) => [s.name, s.url as string]),
);

export function sourceUrl(name: string | null | undefined): string | null {
  if (!name) return null;
  return URLS[name] ?? null;
}
