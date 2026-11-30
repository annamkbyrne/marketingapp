import { describe, it, expect, vi } from "vitest";
import {
  approveAndCommit,
  getHeadSha,
  listFiles,
  listFilesChecked,
  readFile,
  toSafeGitHubError,
  GitHubError,
  type GitHubCfg,
  type Proposal,
} from "../../../netlify/functions/_lib/github";

const text = "---\ntitle: Pricing\n---\nBody\n";
const wrapped = Buffer.from(text).toString("base64").replace(/(.{60})/g, "$1\n");

type Handler = (url: URL, init: RequestInit) => Response | Promise<Response>;
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json", "x-github-request-id": "REQ1" } });

function fakeGitHub(handler: Handler) {
  const calls: { method: string; path: string; body?: any; headers: Record<string, string> }[] = [];
  const fetchFn = (async (url: string, init: RequestInit) => {
    const u = new URL(url);
    calls.push({ method: init.method ?? "GET", path: u.pathname.replace("/repos/o/r", "") + u.search, body: init.body ? JSON.parse(String(init.body)) : undefined, headers: init.headers as Record<string, string> });
    return handler(u, init);
  }) as unknown as typeof fetch;
  const cfg: GitHubCfg = { repo: "o/r", branch: "main", token: "github_pat_TEST", fetchFn, apiUrl: "http://gh.mock", sleep: async () => {} };
  return { cfg, calls };
}

describe("read side", () => {
  const readHandler: Handler = (u) => {
    if (u.pathname.endsWith("/git/ref/heads/main")) return json({ object: { sha: "head1" } });
    if (u.pathname.endsWith("/git/trees/main")) return json({ tree: [
      { path: "content/blog/pricing.md", type: "blob" }, { path: "content/blog", type: "tree" },
      { path: "content/.env", type: "blob" }, { path: "src/styles/tokens.css", type: "blob" },
    ] });
    if (u.pathname.endsWith("/contents/content/blog/pricing.md")) return json({ type: "file", size: text.length, sha: "blob1", content: wrapped });
    if (u.pathname.endsWith("/contents/big.md")) return json({ type: "file", size: 5_000_000, sha: "b", content: "" });
    return json({ message: "Not Found" }, 404);
  };

  it("sends the pinned headers to the injected apiUrl", async () => {
    const { cfg, calls } = fakeGitHub(readHandler);
    expect(await getHeadSha(cfg)).toBe("head1");
    expect(calls[0].headers).toMatchObject({ authorization: "Bearer github_pat_TEST", accept: "application/vnd.github+json", "x-github-api-version": "2026-03-10" });
  });

  it("listFiles returns blobs under the prefix and hides denied paths", async () => {
    expect(await listFiles(fakeGitHub(readHandler).cfg, "content/")).toEqual(["content/blog/pricing.md"]);
  });

  it("readFile decodes wrapped base64 and returns the blob sha", async () => {
    expect(await readFile(fakeGitHub(readHandler).cfg, "content/blog/pricing.md")).toEqual({ text, sha: "blob1" });
  });

  it("refuses denied, traversal and oversized paths; no request is made for the first two", async () => {
    const { cfg, calls } = fakeGitHub(readHandler);
    await expect(readFile(cfg, "content/.env")).rejects.toMatchObject({ status: 403 });
    await expect(readFile(cfg, "content/../netlify.toml")).rejects.toMatchObject({ status: 422 });
    await expect(readFile(cfg, "/etc/passwd")).rejects.toMatchObject({ status: 422 });
    expect(calls).toHaveLength(0);
    await expect(readFile(cfg, "big.md")).rejects.toMatchObject({ status: 413 });
  });

  it("404 surfaces status and request id, without the token in the message", async () => {
    const err = await readFile(fakeGitHub(readHandler).cfg, "missing.md").catch((e) => e);
    expect(err).toBeInstanceOf(GitHubError);
    expect(err).toMatchObject({ status: 404, requestId: "REQ1" });
    expect(err.message).not.toContain("github_pat_TEST");
  });

  it("retries GET on 5xx with backoff, but not on 404", async () => {
    let n = 0;
    const { cfg, calls } = fakeGitHub((u) => (u.pathname.endsWith("/git/ref/heads/main") ? (++n < 3 ? json({}, 502) : json({ object: { sha: "h" } })) : json({}, 404)));
    expect(await getHeadSha(cfg)).toBe("h");
    expect(calls).toHaveLength(3);
  });
});

describe("approveAndCommit", () => {
  const proposal = (over: Partial<Proposal> = {}): Proposal => ({
    id: "p1", agent: "hazel", summary: "Add post", status: "pending",
    files: [
      { path: "content/blog/new.md", action: "create", content: "# new", baseSha: null },
      { path: "content/blog/old.md", action: "update", content: "# upd", baseSha: "blobOld" },
      { path: "content/blog/gone.md", action: "delete", content: "", baseSha: "blobGone" },
    ],
    ...over,
  });
  const ok = () => ({ ok: true as const });

  function happy(overrides: Record<string, Handler> = {}): Handler {
    return (u, init) => {
      const key = `${init.method ?? "GET"} ${u.pathname.replace("/repos/o/r", "")}`;
      if (overrides[key]) return overrides[key](u, init);
      if (key === "GET /git/ref/heads/main") return json({ object: { sha: "head1" } });
      if (key === "GET /git/commits/head1") return json({ tree: { sha: "tree1" } });
      if (key === "GET /contents/content/blog/new.md") return json({ message: "Not Found" }, 404);
      if (key === "GET /contents/content/blog/old.md") return json({ type: "file", sha: "blobOld" });
      if (key === "GET /contents/content/blog/gone.md") return json({ type: "file", sha: "blobGone" });
      if (key === "POST /git/trees") return json({ sha: "tree2" }, 201);
      if (key === "POST /git/commits") return json({ sha: "commit2" }, 201);
      if (key === "PATCH /git/refs/heads/main") return json({ ref: "refs/heads/main" });
      return json({ message: "unexpected " + key }, 500);
    };
  }

  it("makes one commit: tree mode 100644, delete with sha null, parent=head, PATCH force:false", async () => {
    const { cfg, calls } = fakeGitHub(happy());
    const save = vi.fn(async () => {});
    const out = await approveAndCommit(proposal(), cfg, { validate: ok, save });
    expect(out).toMatchObject({ status: "committed", commitSha: "commit2" });
    expect(save.mock.calls.map((c) => (c as unknown as [Proposal])[0].status)).toEqual(["committing", "committed"]);

    const tree = calls.find((c) => c.path === "/git/trees")!.body;
    expect(tree.base_tree).toBe("tree1");
    expect(tree.tree).toEqual([
      { path: "content/blog/new.md", mode: "100644", type: "blob", content: "# new" },
      { path: "content/blog/old.md", mode: "100644", type: "blob", content: "# upd" },
      { path: "content/blog/gone.md", mode: "100644", type: "blob", sha: null },
    ]);
    expect(calls.find((c) => c.path === "/git/commits" && c.method === "POST")!.body).toMatchObject({ tree: "tree2", parents: ["head1"] });
    expect(calls.at(-1)).toMatchObject({ method: "PATCH", path: "/git/refs/heads/main", body: { sha: "commit2", force: false } });
  });

  it("marks conflict, and writes nothing, when a file's blob sha changed since the proposal", async () => {
    const { cfg, calls } = fakeGitHub(happy({ "GET /contents/content/blog/old.md": () => json({ type: "file", sha: "CHANGED" }) }));
    const save = vi.fn(async () => {});
    const out = await approveAndCommit(proposal(), cfg, { validate: ok, save });
    expect(out.status).toBe("conflict");
    expect(calls.some((c) => c.method !== "GET")).toBe(false);
  });

  it("marks conflict when a 'create' target already exists", async () => {
    const { cfg } = fakeGitHub(happy({ "GET /contents/content/blog/new.md": () => json({ type: "file", sha: "exists" }) }));
    expect((await approveAndCommit(proposal(), cfg, { validate: ok, save: async () => {} })).status).toBe("conflict");
  });

  it("marks conflict on 409 or 422 from the ref update and never retries or forces", async () => {
    for (const status of [409, 422]) {
      const { cfg, calls } = fakeGitHub(happy({ "PATCH /git/refs/heads/main": () => json({ message: "x" }, status) }));
      const out = await approveAndCommit(proposal(), cfg, { validate: ok, save: async () => {} });
      expect(out.status).toBe("conflict");
      expect(calls.filter((c) => c.method === "PATCH")).toHaveLength(1);
      expect(JSON.stringify(calls)).not.toContain('"force":true');
    }
  });

  it("returns the proposal to pending and rethrows on a transient failure (POST is not retried)", async () => {
    const { cfg, calls } = fakeGitHub(happy({ "POST /git/commits": () => json({}, 502) }));
    const save = vi.fn(async () => {});
    await expect(approveAndCommit(proposal(), cfg, { validate: ok, save })).rejects.toMatchObject({ status: 502 });
    expect(calls.filter((c) => c.path === "/git/commits" && c.method === "POST")).toHaveLength(1);
    expect((save.mock.calls.at(-1) as unknown as [Proposal])[0].status).toBe("pending");
  });

  it("treats a 502 after GitHub applied the ref PATCH as committed (exactly one commit)", async () => {
    let applied = false;
    const { cfg, calls } = fakeGitHub(happy({
      "PATCH /git/refs/heads/main": () => { applied = true; return json({}, 502); },
      "GET /git/ref/heads/main": () => json({ object: { sha: applied ? "commit2" : "head1" } }),
    }));
    const save = vi.fn(async () => {});
    const out = await approveAndCommit(proposal(), cfg, { validate: ok, save });
    expect(out).toMatchObject({ status: "committed", commitSha: "commit2" });
    expect((save.mock.calls.at(-1) as unknown as [Proposal])[0]).toMatchObject({ status: "committed", commitSha: "commit2" });
    expect(calls.filter((c) => c.method === "POST" && c.path === "/git/commits")).toHaveLength(1);
    expect(calls.filter((c) => c.method === "PATCH")).toHaveLength(1);
  });

  it("returns to pending and rethrows when the ambiguous PATCH was not applied, or the head check fails too", async () => {
    for (const headCheck of ["unchanged", "fails"]) {
      const { cfg } = fakeGitHub(happy({ "PATCH /git/refs/heads/main": () => json({}, 502) }));
      let patched = false;
      const f = cfg.fetchFn!;
      cfg.fetchFn = (async (url: string, init: RequestInit) => {
        if (init.method === "PATCH") patched = true;
        if (patched && headCheck === "fails" && String(url).endsWith("/git/ref/heads/main")) return json({}, 500);
        return f(url, init);
      }) as unknown as typeof fetch;
      const save = vi.fn(async () => {});
      await expect(approveAndCommit(proposal(), cfg, { validate: ok, save })).rejects.toMatchObject({ status: 502 });
      expect((save.mock.calls.at(-1) as unknown as [Proposal])[0].status).toBe("pending");
    }
  });

  it("distinguishes a refused tree POST (not-applicable) from a moved branch", async () => {
    const tree = await approveAndCommit(proposal(), fakeGitHub(happy({ "POST /git/trees": () => json({}, 422) })).cfg, { validate: ok, save: async () => {} });
    expect(tree).toMatchObject({ status: "conflict", conflictReason: "not-applicable" });
    const ref = await approveAndCommit(proposal(), fakeGitHub(happy({ "PATCH /git/refs/heads/main": () => json({}, 409) })).cfg, { validate: ok, save: async () => {} });
    expect(ref).toMatchObject({ status: "conflict", conflictReason: "branch-moved" });
  });

  it("refuses an already decided proposal (committed, conflict, rejected) before any request", async () => {
    const { cfg, calls } = fakeGitHub(happy());
    for (const status of ["committed", "conflict", "rejected"] as const)
      await expect(approveAndCommit(proposal({ status }), cfg, { validate: ok, save: async () => {} })).rejects.toMatchObject({ status: 409 });
    expect(calls).toHaveLength(0);
  });

  it("accepts the record as stored ('committing': the caller holds the compare-and-swap)", async () => {
    const { cfg } = fakeGitHub(happy());
    const out = await approveAndCommit(proposal({ status: "committing" }), cfg, { validate: ok, save: async () => {} });
    expect(out).toMatchObject({ status: "committed", commitSha: "commit2" });
  });

  it("calls onCommitCreated with the new SHA after the commit POST and before the ref PATCH", async () => {
    const { cfg, calls } = fakeGitHub(happy());
    let seenAt: string[] = [];
    const out = await approveAndCommit(proposal(), cfg, {
      validate: ok,
      save: async () => {},
      onCommitCreated: async (sha) => { seenAt = [sha, ...calls.map((c) => `${c.method} ${c.path}`).slice(-1)]; },
    });
    expect(out.status).toBe("committed");
    expect(seenAt).toEqual(["commit2", "POST /git/commits"]); // last call so far was the commit POST; PATCH not yet sent
    expect(calls.at(-1)).toMatchObject({ method: "PATCH" });
  });

  it("carries on and commits when onCommitCreated rejects or throws", async () => {
    for (const cb of [async () => { throw new Error("blobs down"); }, () => { throw new Error("sync"); }]) {
      const { cfg, calls } = fakeGitHub(happy());
      const out = await approveAndCommit(proposal(), cfg, { validate: ok, save: async () => {}, onCommitCreated: cb as () => Promise<void> });
      expect(out).toMatchObject({ status: "committed", commitSha: "commit2" });
      expect(calls.filter((c) => c.method === "PATCH")).toHaveLength(1);
    }
  });

  it("does not call onCommitCreated when a conflict is found before the commit exists", async () => {
    const { cfg } = fakeGitHub(happy({ "GET /contents/content/blog/old.md": () => json({ type: "file", sha: "CHANGED" }) }));
    const cb = vi.fn(async () => {});
    expect((await approveAndCommit(proposal(), cfg, { validate: ok, save: async () => {}, onCommitCreated: cb })).status).toBe("conflict");
    expect(cb).not.toHaveBeenCalled();
  });

  it("uses the shared READ_DENY from allowlist: dot-folders are refused too", async () => {
    const { cfg, calls } = fakeGitHub(happy());
    await expect(approveAndCommit(proposal({ files: [{ path: ".github/workflows/x.yml", action: "create", content: "", baseSha: null }] }), cfg, { validate: ok, save: async () => {} })).rejects.toMatchObject({ status: 422 });
    await expect(readFile(cfg, "docs/.hidden.md")).rejects.toMatchObject({ status: 403 });
    expect(calls).toHaveLength(0);
  });

  it("re-validates the stored proposal and refuses unsafe paths before any request", async () => {
    const { cfg, calls } = fakeGitHub(happy());
    const save = vi.fn(async () => {});
    await expect(approveAndCommit(proposal(), cfg, { validate: () => ({ ok: false, reason: "path not allowed" }), save })).rejects.toMatchObject({ status: 422 });
    await expect(approveAndCommit(proposal({ files: [{ path: "content/../.github/workflows/x.yml", action: "create", content: "", baseSha: null }] }), cfg, { validate: ok, save })).rejects.toMatchObject({ status: 422 });
    await expect(approveAndCommit(proposal({ files: [{ path: "content/.env", action: "create", content: "", baseSha: null }] }), cfg, { validate: ok, save })).rejects.toMatchObject({ status: 422 });
    await expect(approveAndCommit(proposal({ files: [{ path: "content/a.md", action: "update", content: "x" }] }), cfg, { validate: ok, save })).rejects.toMatchObject({ status: 422 });
    expect(calls).toHaveLength(0);
    expect(save).not.toHaveBeenCalled();
  });
});

describe("timeouts and truncation", () => {
  it("passes an abort signal on every request", async () => {
    let seen: unknown;
    const { cfg } = fakeGitHub((_u, init) => { seen = init.signal; return json({ object: { sha: "h" } }); });
    await getHeadSha(cfg);
    expect(seen).toBeInstanceOf(AbortSignal);
  });

  it("a hanging request rejects within the timeout as a retryable 504, not a conflict", async () => {
    const { cfg, calls } = fakeGitHub((_u, init) => new Promise<Response>((_res, rej) => {
      init.signal!.addEventListener("abort", () => rej(init.signal!.reason));
    }));
    cfg.timeoutMs = 20;
    const started = Date.now();
    const err = await getHeadSha(cfg).catch((e) => e);
    expect(Date.now() - started).toBeLessThan(2000);
    expect(err).toBeInstanceOf(GitHubError);
    expect(err.status).toBe(504);
    expect(calls).toHaveLength(1);
    expect(toSafeGitHubError(err)).toMatchObject({ retryable: true });
  });

  it("a caller signal also aborts the request, and is not reported as our timeout", async () => {
    const ctl = new AbortController();
    const { cfg } = fakeGitHub((_u, init) => new Promise<Response>((_res, rej) => {
      init.signal!.addEventListener("abort", () => rej(init.signal!.reason));
    }));
    cfg.signal = ctl.signal;
    const p = getHeadSha(cfg).catch((e) => e);
    ctl.abort(new Error("caller stop"));
    const err = await p;
    expect(err).not.toBeInstanceOf(GitHubError);
  });

  it("a hanging approve ref update times out as 504 and is checked, not treated as a conflict", async () => {
    // Covered by the 502 test above; here the PATCH hangs and the head check says it was not applied.
    const handler: Handler = (u, init) => {
      const key = `${init.method ?? "GET"} ${u.pathname.replace("/repos/o/r", "")}`;
      if (key === "PATCH /git/refs/heads/main") return new Promise<Response>((_r, rej) => init.signal!.addEventListener("abort", () => rej(init.signal!.reason)));
      if (key === "GET /git/ref/heads/main") return json({ object: { sha: "head1" } });
      if (key === "GET /git/commits/head1") return json({ tree: { sha: "tree1" } });
      if (key.startsWith("GET /contents/")) return json({ message: "Not Found" }, 404);
      if (key === "POST /git/trees") return json({ sha: "tree2" }, 201);
      if (key === "POST /git/commits") return json({ sha: "commit2" }, 201);
      return json({}, 500);
    };
    const { cfg } = fakeGitHub(handler);
    cfg.timeoutMs = 20;
    const save = vi.fn(async () => {});
    const p: Proposal = { id: "p", agent: "a", summary: "s", status: "pending", files: [{ path: "content/a.md", action: "create", content: "x", baseSha: null }] };
    await expect(approveAndCommit(p, cfg, { validate: () => ({ ok: true }), save })).rejects.toMatchObject({ status: 504 });
    expect((save.mock.calls.at(-1) as unknown as [Proposal])[0].status).toBe("pending");
  });

  it("listFilesChecked reports a truncated tree", async () => {
    const { cfg } = fakeGitHub(() => json({ truncated: true, tree: [{ path: "content/a.md", type: "blob" }] }));
    expect(await listFilesChecked(cfg, "content/")).toEqual({ files: ["content/a.md"], truncated: true });
  });
});

describe("toSafeGitHubError", () => {
  it("maps statuses without leaking details", () => {
    expect(toSafeGitHubError(new GitHubError(401, "x", "R"))).toMatchObject({ status: 502, retryable: false, requestId: "R" });
    expect(toSafeGitHubError(new GitHubError(429, "x"))).toMatchObject({ retryable: true });
    expect(toSafeGitHubError(new GitHubError(503, "x"))).toMatchObject({ status: 502, retryable: true });
    expect(toSafeGitHubError(new Error("token github_pat_x"))).toMatchObject({ status: 500 });
  });
});
