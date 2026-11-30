// _lib/blobs.ts: the ONLY importer of @netlify/blobs (owner: Quinn; contract with Nico in
// docs/guides/local-development.md "Netlify Blobs shim contract").
// - globalThis.__SOLO_BLOBS__ is a Map (local server, unit tests) → in-memory store keyed `${store}/${key}`.
// - Otherwise getStore({ name, consistency: "strong" }) (strong: proposals, usage and locks must not lag).
// Conditional writes (onlyIfNew / onlyIfMatch + etag) are supported by @netlify/blobs 11.1.12 (checked in
// node_modules/@netlify/blobs/dist/main.d.ts) and are emulated here, so status changes can be compare-and-swap.
import { getStore } from "@netlify/blobs";

export type StoreName = "proposals" | "usage" | "locks";
export type WriteConditions = { onlyIfNew?: boolean; onlyIfMatch?: string };
export type WriteResult = { modified: boolean; etag?: string };

/** The subset of the @netlify/blobs Store API the app uses, with the same return shapes. */
export interface BlobStore {
  get(key: string, opts: { type: "json" }): Promise<unknown | null>;
  get(key: string, opts?: { type?: "text" }): Promise<string | null>;
  getWithMetadata(key: string, opts: { type: "json" }): Promise<{ data: unknown; etag?: string; metadata: Record<string, unknown> } | null>;
  set(key: string, data: string, opts?: WriteConditions & { metadata?: Record<string, unknown> }): Promise<WriteResult>;
  setJSON(key: string, data: unknown, opts?: WriteConditions & { metadata?: Record<string, unknown> }): Promise<WriteResult>;
  delete(key: string): Promise<void>;
  list(opts?: { prefix?: string }): Promise<{ blobs: { key: string; etag: string }[]; directories: string[] }>;
}

type MemEntry = { data: string; metadata: Record<string, unknown>; etag: string };
declare global {
  // eslint-disable-next-line no-var
  var __SOLO_BLOBS__: Map<string, MemEntry> | undefined;
}

let etagCounter = 0;

function memoryStore(map: Map<string, MemEntry>, name: string): BlobStore {
  const k = (key: string) => `${name}/${key}`;
  const write = async (key: string, data: string, opts: WriteConditions & { metadata?: Record<string, unknown> } = {}): Promise<WriteResult> => {
    const existing = map.get(k(key));
    if (opts.onlyIfNew && existing) return { modified: false };
    if (opts.onlyIfMatch !== undefined && existing?.etag !== opts.onlyIfMatch) return { modified: false };
    const etag = `"m${++etagCounter}"`;
    map.set(k(key), { data, metadata: opts.metadata ?? {}, etag });
    return { modified: true, etag };
  };
  return {
    async get(key: string, opts?: { type?: "json" | "text" }) {
      const e = map.get(k(key));
      if (!e) return null;
      return opts?.type === "json" ? JSON.parse(e.data) : e.data;
    },
    async getWithMetadata(key: string) {
      const e = map.get(k(key));
      return e ? { data: JSON.parse(e.data), etag: e.etag, metadata: e.metadata } : null;
    },
    set: write,
    setJSON: (key, data, opts) => write(key, JSON.stringify(data), opts),
    async delete(key) {
      map.delete(k(key));
    },
    async list(opts) {
      const prefix = `${name}/${opts?.prefix ?? ""}`;
      const blobs = [...map.entries()].filter(([key]) => key.startsWith(prefix)).map(([key, e]) => ({ key: key.slice(name.length + 1), etag: e.etag }));
      return { blobs, directories: [] };
    },
  } as BlobStore;
}

export function store(name: StoreName): BlobStore {
  const map = globalThis.__SOLO_BLOBS__;
  if (map instanceof Map) return memoryStore(map, name);
  return getStore({ name, consistency: "strong" }) as unknown as BlobStore;
}

// ---------------------------------------------------------------- small helpers used by the functions

export async function getJSON<T>(name: StoreName, key: string): Promise<{ value: T; etag?: string } | null> {
  const r = await store(name).getWithMetadata(key, { type: "json" });
  return r ? { value: r.data as T, etag: r.etag } : null;
}

export async function setJSON(name: StoreName, key: string, value: unknown, cond: WriteConditions = {}): Promise<WriteResult> {
  return store(name).setJSON(key, value, cond);
}

export async function deleteKey(name: StoreName, key: string): Promise<void> {
  await store(name).delete(key);
}

// ---------------------------------------------------------------- proposals

import { randomBytes } from "node:crypto";
import { ProposalRecordSchema, UsageRecordSchema, PROPOSAL_ID, type ProposalRecord, type UsageRecord } from "./schemas";

export function newProposalId(): string {
  return `p_${randomBytes(16).toString("base64url")}`; // 22 chars
}

/** Load and RE-VALIDATE a stored proposal (a tampered or corrupt record is treated as missing, and logged by the caller). */
export async function loadProposal(id: string): Promise<{ record: ProposalRecord; etag?: string } | null | "invalid"> {
  if (!PROPOSAL_ID.test(id)) return null;
  const r = await getJSON<unknown>("proposals", id);
  if (!r) return null;
  const parsed = ProposalRecordSchema.safeParse(r.value);
  return parsed.success ? { record: parsed.data, etag: r.etag } : "invalid";
}

// ---------------------------------------------------------------- usage (daily token budget, api.md "Usage record")

export const usageKey = (d = new Date()) => `day/${d.toISOString().slice(0, 10)}`;

export async function readUsage(now = new Date()): Promise<UsageRecord> {
  const r = await getJSON<unknown>("usage", usageKey(now));
  const p = UsageRecordSchema.safeParse(r?.value);
  return p.success ? p.data : { inputTokens: 0, outputTokens: 0, requests: 0 };
}

export async function budgetLeft(budget: number, now = new Date()): Promise<boolean> {
  const u = await readUsage(now);
  return u.inputTokens + u.outputTokens < budget;
}

/** Read-modify-write; a small overshoot from concurrent chats is acceptable (api.md). */
export async function addUsage(inputTokens: number, outputTokens: number, now = new Date()): Promise<void> {
  const u = await readUsage(now);
  await setJSON("usage", usageKey(now), {
    inputTokens: u.inputTokens + inputTokens,
    outputTokens: u.outputTokens + outputTokens,
    requests: u.requests + 1,
  });
}

// ---------------------------------------------------------------- one open stream per user (Rook T10, §3.4)

export const LOCK_TTL_MS = 70_000;

const lockKey = (userId: string) => `chat/${userId.replace(/[^A-Za-z0-9-]/g, "_").slice(0, 100)}`;

/**
 * Take the per-user chat lock. Returns a random nonce (the holder's proof) or null if someone else holds it.
 * Rook N4: release deletes only when the stored nonce still matches, so a slow stream whose lock expired and was
 * taken over can't delete the NEW holder's lock.
 */
export async function acquireChatLock(userId: string, nowMs = Date.now()): Promise<string | null> {
  const key = lockKey(userId);
  const nonce = randomBytes(16).toString("base64url");
  const value = { expiresAt: nowMs + LOCK_TTL_MS, nonce };
  if ((await setJSON("locks", key, value, { onlyIfNew: true })).modified) return nonce;
  const cur = await getJSON<{ expiresAt?: number }>("locks", key);
  if (!cur) return (await setJSON("locks", key, value, { onlyIfNew: true })).modified ? nonce : null;
  if (typeof cur.value?.expiresAt === "number" && cur.value.expiresAt > nowMs) return null;
  // Expired (a crashed instance never released it): take it over only if nobody else did first.
  if (!cur.etag) return null;
  return (await setJSON("locks", key, value, { onlyIfMatch: cur.etag })).modified ? nonce : null;
}

/** Release only our own lock. (Blobs delete has no condition, so this is read-compare-delete; the window is tiny.) */
export async function releaseChatLock(userId: string, nonce: string): Promise<void> {
  const key = lockKey(userId);
  const cur = await getJSON<{ nonce?: unknown }>("locks", key);
  if (cur && cur.value?.nonce === nonce) await deleteKey("locks", key);
}

/** Compare-and-swap update of a proposal. Refuses (modified: false) without an etag rather than write unconditionally. */
export async function casProposal(id: string, etag: string | undefined, next: ProposalRecord): Promise<boolean> {
  if (!etag) return false;
  return (await setJSON("proposals", id, next, { onlyIfMatch: etag })).modified;
}
