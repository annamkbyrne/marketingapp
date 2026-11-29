// Static /content/index.json: summary fields only, never body text. The service worker serves it stale-while-revalidate.
import { getAllItems, itemUrl } from "../../lib/content";

export async function GET() {
  const items = await getAllItems();
  const body = items.map((i) => ({
    slug: i.id, type: i.type, url: itemUrl(i.id), title: i.data.title, summary: i.data.summary, outcome: i.data.outcome,
    topics: i.data.topics, level: i.data.level, minutes: i.data.minutes, access: i.data.access,
    published: i.data.published.toISOString().slice(0, 10),
    ...(i.type === "resource" ? { file: i.data.file, file_type: i.data.file_type, file_size_kb: i.data.file_size_kb, offline: i.data.offline } : {}),
  }));
  return new Response(JSON.stringify({ items: body }), { headers: { "Content-Type": "application/json" } });
}
