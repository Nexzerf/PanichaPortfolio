import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { DB_SCHEMA, SUPABASE_ANON_KEY, SUPABASE_URL } from "./env";

/** Session-aware client for admin pages and server actions. RLS decides what the user may do. */
export async function createSessionClient() {
  const cookieStore = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    db: { schema: DB_SCHEMA },
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component: the proxy refreshes the session instead.
        }
      },
    },
  });
}

/** Tag on every cached public read; any write from /admin expires it. */
export const PUBLIC_DATA_TAG = "portfolio";
/** How long public reads are reused before Next checks the database again (seconds). */
const PUBLIC_DATA_TTL = 600;

/**
 * Cookieless anonymous client for the public site's reads, cached in Next's data cache.
 * Without it every page view made ~10 round trips to the database; now a visit is served
 * from the cache and the database is asked at most every few minutes (or right after an
 * edit in /admin, which expires the tag). Only GET/HEAD are cached; anything else
 * passes straight through.
 */
export function createCachedReadClient() {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    db: { schema: DB_SCHEMA },
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const method = (init?.method ?? "GET").toUpperCase();
        if (method !== "GET" && method !== "HEAD") return fetch(input, init);
        return fetch(input, { ...init, cache: "force-cache", next: { revalidate: PUBLIC_DATA_TTL, tags: [PUBLIC_DATA_TAG] } });
      },
    },
  });
}

/**
 * Cookieless anonymous client for the public site.
 * It never carries the owner's session, so visitors (and the owner browsing the
 * public site) only ever receive rows that RLS exposes to `anon`.
 */
export function createPublicClient() {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    db: { schema: DB_SCHEMA },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
