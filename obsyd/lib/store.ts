// Where the registry is kept: small JSON documents under a key. Vercel Blob or Upstash Redis when the
// project has one connected, a folder on disk otherwise, memory as a last resort.
import { promises as fs } from "node:fs";
import path from "node:path";
import { env } from "./env";

export interface Store {
  kind: "blob" | "redis" | "file" | "memory";
  /** Survives a restart of the server. */
  durable: boolean;
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown): Promise<void>;
  del(key: string): Promise<void>;
  /** Keys that start with `prefix`. */
  list(prefix: string): Promise<string[]>;
}

const safe = (key: string) => { if (!/^[\w\-/.]+$/.test(key) || key.includes("..")) throw new Error("bad key"); return key; };

function memory(): Store {
  const m = new Map<string, string>();
  return {
    kind: "memory", durable: false,
    async get(k) { const s = m.get(k); return s == null ? null : JSON.parse(s); },
    async set(k, v) { m.set(safe(k), JSON.stringify(v)); },
    async del(k) { m.delete(k); },
    async list(p) { return [...m.keys()].filter((k) => k.startsWith(p)).sort(); },
  };
}

function file(dir: string): Store {
  const at = (k: string) => path.join(dir, safe(k) + ".json");
  return {
    kind: "file", durable: true,
    async get(k) { try { return JSON.parse(await fs.readFile(at(k), "utf8")); } catch { return null; } },
    async set(k, v) { const f = at(k); await fs.mkdir(path.dirname(f), { recursive: true }); const tmp = f + "." + process.pid + ".tmp"; await fs.writeFile(tmp, JSON.stringify(v)); await fs.rename(tmp, f); },
    async del(k) { await fs.rm(at(k), { force: true }); },
    async list(p) {
      const base = p.endsWith("/") ? p : path.posix.dirname(p) + "/", root = path.join(dir, base);
      const names = await fs.readdir(root).catch(() => [] as string[]);
      return names.filter((n) => n.endsWith(".json")).map((n) => base + n.slice(0, -5)).filter((k) => k.startsWith(p)).sort();
    },
  };
}

function blob(token: string): Store {
  // A Blob store is public or private from the day it was made: the first write that goes through says which.
  let access: "public" | "private" = "public", sure = false;
  const lib = () => import("@vercel/blob"), other = () => (access === "public" ? "private" : "public") as "public" | "private";
  const name = (k: string) => `obsyd/${safe(k)}.json`;
  return {
    kind: "blob", durable: true,
    async get(k) {
      const { get } = await lib(), read = async (a: "public" | "private") => { const r = await get(name(k), { access: a, token, useCache: false }).catch(() => null); return r?.stream ? JSON.parse(await new Response(r.stream).text()) : null; };
      const v = await read(access); if (v != null || sure) return v;
      const w = await read(other()); if (w != null) { access = other(); sure = true; } return w;
    },
    async set(k, v) {
      const { put } = await lib(), write = (a: "public" | "private") => put(name(k), JSON.stringify(v), { access: a, token, addRandomSuffix: false, allowOverwrite: true, contentType: "application/json", cacheControlMaxAge: 60 });
      try { await write(access); } catch (e) { try { await write(other()); access = other(); } catch { throw e; } }
      sure = true;
    },
    async del(k) { const { del } = await lib(); await del(name(k), { token }).catch(() => {}); },
    async list(p) {
      const { list } = await lib(); const out: string[] = []; let cursor: string | undefined;
      do { const r = await list({ prefix: `obsyd/${p}`, token, cursor, limit: 1000 }); for (const b of r.blobs) out.push(b.pathname.slice(6, -5)); cursor = r.hasMore ? r.cursor : undefined; } while (cursor);
      return out.sort();
    },
  };
}

function redis(url: string, token: string): Store {
  const call = async (...cmd: (string | number)[]) => {
    const r = await fetch(url, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(cmd), cache: "no-store" });
    const j = await r.json().catch(() => ({})); if (!r.ok || j.error) throw new Error(j.error || `store ${r.status}`); return j.result;
  };
  return {
    kind: "redis", durable: true,
    async get(k) { const s = await call("GET", "obsyd:" + k); return s == null ? null : JSON.parse(s); },
    async set(k, v) { await call("SET", "obsyd:" + safe(k), JSON.stringify(v)); },
    async del(k) { await call("DEL", "obsyd:" + k); },
    async list(p) {
      const out: string[] = []; let cur = "0";
      do { const [next, keys] = await call("SCAN", cur, "MATCH", `obsyd:${p}*`, "COUNT", 1000); cur = String(next); for (const k of keys as string[]) out.push(k.slice(6)); } while (cur !== "0");
      return [...new Set(out)].sort();
    },
  };
}

const g = globalThis as unknown as { __obsydStore?: Store };
export function store(): Store {
  if (g.__obsydStore) return g.__obsydStore;
  let s: Store;
  if (env.blobToken()) s = blob(env.blobToken());
  else if (env.kvUrl() && env.kvToken()) s = redis(env.kvUrl(), env.kvToken());
  else if (env.onVercel()) s = memory(); // its disk is read-only, and forgotten between two requests
  else s = file(path.join(process.cwd(), ".data"));
  return (g.__obsydStore = s);
}
