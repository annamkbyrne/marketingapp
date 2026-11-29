import { describe, it, expect, vi } from "vitest";
import { requireSuperAdmin, extractBearer, type AuthClient, type CreateClientFn } from "../../../netlify/functions/_lib/supabase-auth";

const req = (authorization?: string) => new Request("https://x.test/api", { headers: authorization ? { authorization } : {} });

function fake(getUser: AuthClient["auth"]["getUser"]) {
  const createClientFn = vi.fn<CreateClientFn>(() => ({ auth: { getUser } }));
  return { createClientFn, opts: { supabaseUrl: "https://p.supabase.test", anonKey: "anon", createClientFn } };
}

describe("requireSuperAdmin", () => {
  it("401 without a Bearer header, and never calls Supabase", async () => {
    const f = fake(vi.fn());
    for (const h of [undefined, "", "Basic abc", "Bearer", "Bearer a b"]) {
      expect(await requireSuperAdmin(req(h), f.opts)).toMatchObject({ ok: false, status: 401 });
    }
    expect(f.createClientFn).not.toHaveBeenCalled();
  });

  it("ok for app_metadata.role super_admin, and creates a stateless client", async () => {
    const getUser = vi.fn(async () => ({ data: { user: { id: "u1", email: "o@x.test", app_metadata: { role: "super_admin" } } }, error: null }));
    const f = fake(getUser);
    const r = await requireSuperAdmin(req("bearer tok123"), f.opts);
    expect(r).toEqual({ ok: true, user: { id: "u1", email: "o@x.test", role: "super_admin" } });
    expect(getUser).toHaveBeenCalledWith("tok123");
    expect(f.createClientFn).toHaveBeenCalledWith("https://p.supabase.test", "anon", { auth: { persistSession: false, autoRefreshToken: false } });
  });

  it("403 for a valid user with another role or none", async () => {
    for (const app_metadata of [{ role: "member" }, {}, undefined]) {
      const f = fake(async () => ({ data: { user: { id: "u", app_metadata } }, error: null }));
      expect(await requireSuperAdmin(req("Bearer t"), f.opts)).toMatchObject({ ok: false, status: 403 });
    }
  });

  it("403 when only user_metadata claims super_admin (user-editable, never trusted)", async () => {
    const f = fake(async () => ({ data: { user: { id: "u", app_metadata: {}, user_metadata: { role: "super_admin" } } as any }, error: null }));
    expect(await requireSuperAdmin(req("Bearer t"), f.opts)).toMatchObject({ ok: false, status: 403 });
  });

  it("401 when Supabase returns an error or no user", async () => {
    const a = fake(async () => ({ data: { user: null }, error: { message: "invalid JWT" } }));
    const b = fake(async () => ({ data: { user: null }, error: null }));
    expect(await requireSuperAdmin(req("Bearer t"), a.opts)).toMatchObject({ ok: false, status: 401 });
    expect(await requireSuperAdmin(req("Bearer t"), b.opts)).toMatchObject({ ok: false, status: 401 });
  });

  it("fails closed (401) when getUser or createClient throws, without echoing the token or error", async () => {
    const f = fake(async () => { throw new Error("ECONNRESET tok-secret"); });
    const r = await requireSuperAdmin(req("Bearer tok-secret"), f.opts);
    expect(r).toMatchObject({ ok: false, status: 401 });
    expect(JSON.stringify(r)).not.toContain("tok-secret");
    const boom = await requireSuperAdmin(req("Bearer t"), { supabaseUrl: "u", anonKey: "k", createClientFn: () => { throw new Error("bad url"); } });
    expect(boom).toMatchObject({ ok: false, status: 401 });
  });

  it("401 when configuration is missing", async () => {
    expect(await requireSuperAdmin(req("Bearer t"), { supabaseUrl: "", anonKey: "" })).toMatchObject({ ok: false, status: 401 });
  });
});

describe("extractBearer", () => {
  it("parses case-insensitively and caps length", () => {
    expect(extractBearer(req("BEARER abc.def"))).toBe("abc.def");
    expect(extractBearer(req(`Bearer ${"a".repeat(9000)}`))).toBeNull();
  });
});
