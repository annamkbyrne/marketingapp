// Helpers shared by pages: load all collections as one list, labels, URLs.
import { getCollection } from "astro:content";
import { slugMatchesFileName } from "./content-schema";

export type ItemType = "blog" | "article" | "training" | "resource";
// The content type stays `resource` in files and URLs; clients see "Download" (copy.md, "Decision for the owner").
export const TYPE_LABEL: Record<ItemType, string> = { blog: "Blog", article: "Article", training: "Training", resource: "Download" };
export const TYPE_PLURAL: Record<ItemType, string> = { blog: "Blog", article: "Articles", training: "Trainings", resource: "Downloads" };
export const LEVEL_LABEL: Record<string, string> = { start: "Start", grow: "Grow", scale: "Scale" };
const collectionFor: Record<ItemType, "blog" | "articles" | "trainings" | "resources"> = {
  blog: "blog", article: "articles", training: "trainings", resource: "resources",
};

export interface Item { id: string; type: ItemType; data: any; entry: any }

const seriesSize = new Map<string, number>(); // filled by getAllItems: lessons per training series

export async function getAllItems(): Promise<Item[]> {
  const lists = await Promise.all((Object.keys(collectionFor) as ItemType[]).map(async (type) => {
    const entries = await getCollection(collectionFor[type]);
    return entries.map((entry: any) => ({ id: entry.data.slug as string, type, data: entry.data, entry }));
  }));
  const items = lists.flat();
  // Slug rule: slug must equal the file name. Not entry.id: the glob loader takes the id from the
  // `slug` front matter field, so it would always match. Use the real file path.
  for (const i of items) {
    const file: string = i.entry.filePath ?? `${i.entry.id}.md`;
    const problem = slugMatchesFileName(i.data.slug, file);
    if (problem) throw new Error(`${file}: ${problem}`);
  }
  const seen = new Set<string>();
  for (const i of items) {
    if (seen.has(i.id)) throw new Error(`Duplicate slug "${i.id}": every item lives at /library/<slug>/, so slugs must be unique.`);
    seen.add(i.id);
  }
  seriesSize.clear();
  for (const i of items) if (i.type === "training") seriesSize.set(i.data.series, (seriesSize.get(i.data.series) ?? 0) + 1);
  return items.sort((a, b) => b.data.published.getTime() - a.data.published.getTime() || a.id.localeCompare(b.id));
}

export const itemUrl = (id: string) => `/library/${id}/`;
export const metaLine = (i: Item) => `${i.data.minutes} min · ${LEVEL_LABEL[i.data.level] ?? i.data.level}`;

/** Card kicker text: "Article", "Download", or "Training, lesson 1 of 2". Sentence case; CSS makes it ALL CAPS. */
export const kicker = (i: Item) =>
  i.type === "training" && seriesSize.get(i.data.series)
    ? `${TYPE_LABEL.training}, lesson ${i.data.lesson} of ${seriesSize.get(i.data.series)}`
    : TYPE_LABEL[i.type];

/** Split a title around its optional italic phrase (`title_em`) so a page can wrap it in <em> without set:html. */
export function titleParts(title: string, em?: string): { before: string; em: string; after: string } {
  const at = em ? title.indexOf(em) : -1;
  return at < 0 ? { before: title, em: "", after: "" } : { before: title.slice(0, at), em: em as string, after: title.slice(at + (em as string).length) };
}

/** "PDF, 240 KB" for a download. */
export const fileLine = (i: Item) => `${String(i.data.file_type).toUpperCase()}, ${i.data.file_size_kb} KB`;
