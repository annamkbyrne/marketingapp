// Helpers shared by pages: load all collections as one list, labels, URLs.
import { getCollection } from "astro:content";
import { slugMatchesFileName } from "./content-schema";

export type ItemType = "blog" | "article" | "training" | "resource";
export const TYPE_LABEL: Record<ItemType, string> = { blog: "Blog", article: "Article", training: "Training", resource: "Resource" };
export const LEVEL_LABEL: Record<string, string> = { start: "Start", grow: "Grow", scale: "Scale" };
const collectionFor: Record<ItemType, "blog" | "articles" | "trainings" | "resources"> = {
  blog: "blog", article: "articles", training: "trainings", resource: "resources",
};

export interface Item { id: string; type: ItemType; data: any; entry: any }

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
  return items.sort((a, b) => b.data.published.getTime() - a.data.published.getTime() || a.id.localeCompare(b.id));
}

export const itemUrl = (id: string) => `/library/${id}/`;
export const metaLine = (i: Item) => `${TYPE_LABEL[i.type]} · ${i.data.minutes} min · ${LEVEL_LABEL[i.data.level] ?? i.data.level}`;
