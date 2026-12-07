import "server-only";

export const JUP_BASE = "https://api.jup.ag/prediction/v1";

const hasKey = () => Boolean(process.env.JUP_API_KEY);

function headers(): HeadersInit {
  const h: Record<string, string> = { accept: "application/json" };
  if (process.env.JUP_API_KEY) h["x-api-key"] = process.env.JUP_API_KEY;
  return h;
}

// Keyless access is limited to ~0.5 req/s, so without a key we serialize calls with a gap.
let chain: Promise<unknown> = Promise.resolve();
const KEYLESS_GAP_MS = 2100;

async function rawGet(path: string): Promise<Response> {
  return fetch(`${JUP_BASE}${path}`, { headers: headers(), cache: "no-store" });
}

export async function jupGet<T = unknown>(path: string): Promise<T> {
  const run = async () => {
    let res = await rawGet(path);
    if (res.status === 429) {
      await new Promise((r) => setTimeout(r, 2500));
      res = await rawGet(path);
    }
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`Jupiter ${res.status} on ${path}: ${body.slice(0, 200)}`);
    }
    return (await res.json()) as T;
  };
  if (hasKey()) return run();
  const next = chain.then(async () => {
    try {
      return await run();
    } finally {
      await new Promise((r) => setTimeout(r, KEYLESS_GAP_MS));
    }
  });
  chain = next.catch(() => undefined);
  return next as Promise<T>;
}

// Tiny in-memory TTL cache (per serverless instance).
const cache = new Map<string, { at: number; value: unknown; pending?: Promise<unknown> }>();

export async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  const now = Date.now();
  if (hit && now - hit.at < ttlMs) return hit.value as T;
  if (hit?.pending) return hit.pending as Promise<T>;
  const pending = load()
    .then((value) => {
      cache.set(key, { at: Date.now(), value });
      return value;
    })
    .catch((err) => {
      // Serve stale on failure if we have it
      if (hit) {
        cache.set(key, { at: hit.at, value: hit.value });
        return hit.value as T;
      }
      cache.delete(key);
      throw err;
    });
  cache.set(key, { at: hit?.at ?? 0, value: hit?.value, pending });
  return pending;
}
