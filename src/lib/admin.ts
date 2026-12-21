import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createSessionClient } from "./supabase/server";
import { isSupabaseConfigured } from "./supabase/env";
import { driveFileId, normalizeImageUrl } from "./site";
import { isCreativeProject } from "./work";
import type { LibraryImage } from "@/components/admin/MediaInput";

/** Returns the signed-in owner and a session client, or redirects. Used by every admin page and action. */
export const requireOwner = cache(async () => {
  if (!isSupabaseConfigured) redirect("/admin/login");
  const supabase = await createSessionClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");
  const { data: isOwner } = await supabase.rpc("is_owner");
  if (!isOwner) redirect("/admin/login?error=not_owner");
  return { supabase, user };
});

/**
 * Columns the admin may write, per table. Anything else in a payload is dropped,
 * so a crafted request cannot set ids, timestamps or columns that don't exist.
 */
export const WRITABLE: Record<string, readonly string[]> = {
  projects: [
    "slug", "title_th", "title_en", "short_th", "short_en", "overview_th", "overview_en",
    "problem_th", "problem_en", "solution_th", "solution_en", "my_role_th", "my_role_en",
    "process_th", "process_en", "features_th", "features_en", "result_th", "result_en",
    "awards_th", "awards_en", "role_th", "role_en", "year", "team_size", "tools", "tags",
    "thumbnail_url", "hero_url", "video_url", "video_width", "video_height", "github_url", "demo_url", "external_url",
    "status", "featured", "seo_title_th", "seo_title_en", "seo_description_th",
    "seo_description_en", "og_image_url",
  ],
  categories: ["slug", "name_th", "name_en", "hidden", "parent_id"],
  skills: ["name_th", "name_en", "group_th", "group_en"],
  experiences: [
    "kind", "title_th", "title_en", "org_th", "org_en", "location_th", "location_en",
    "period", "description_th", "description_en",
  ],
  awards: ["title_th", "title_en", "issuer_th", "issuer_en", "year", "description_th", "description_en", "project_id"],
  certificates: [
    "title_th", "title_en", "issuer_th", "issuer_en", "description_th", "description_en",
    "issued", "image_url", "file_url", "credential_url",
  ],
  social_links: ["platform", "label", "url"],
  translations: ["key", "th", "en"],
  profile: [
    "full_name_th", "full_name_en", "nickname_th", "nickname_en", "job_title_th", "job_title_en",
    "hero_title_th", "hero_title_en", "hero_subtitle_th", "hero_subtitle_en",
    "short_bio_th", "short_bio_en", "long_bio_th", "long_bio_en", "location_th", "location_en",
    "university_th", "university_en", "interests_th", "interests_en",
    "photo_url", "resume_url", "email", "phone", "website", "show_email", "show_phone",
  ],
  site_settings: [
    "site_name", "accent_color", "default_lang", "seo_title_th", "seo_title_en",
    "seo_description_th", "seo_description_en", "og_image_url", "contact_heading_th",
    "contact_heading_en", "contact_text_th", "contact_text_en", "footer_note_th", "footer_note_en",
    "portal_software_1", "portal_software_2", "portal_software_3",
    "portal_creative_1", "portal_creative_2", "portal_creative_3",
  ],
};

export const SORTABLE_TABLES = ["projects", "categories", "skills", "experiences", "awards", "certificates", "social_links"] as const;
export type SortableTable = (typeof SORTABLE_TABLES)[number];

const PORTAL_FIELDS = ["software", "creative"].flatMap((s) => [1, 2, 3].map((n) => `portal_${s}_${n}`));

const IMAGE_FIELDS = new Set(["thumbnail_url", "hero_url", "og_image_url", "photo_url", "image_url", ...PORTAL_FIELDS]);

const URL_FIELDS = new Set([
  "thumbnail_url", "hero_url", "video_url", "github_url", "demo_url", "external_url",
  "og_image_url", "photo_url", "resume_url", "website", "url", "image_url", "file_url", "credential_url",
  ...PORTAL_FIELDS,
]);

/** Keeps only whitelisted columns, trims strings, turns "" into null and rejects non-http(s) URLs. */
export function cleanPayload(table: string, input: Record<string, unknown>) {
  const allowed = WRITABLE[table];
  if (!allowed) throw new Error(`Table ${table} is not editable`);
  const out: Record<string, unknown> = {};
  for (const key of allowed) {
    if (!(key in input)) continue;
    let value = input[key];
    if (typeof value === "string") {
      value = value.trim();
      if (value === "") value = null;
    }
    if (URL_FIELDS.has(key) && typeof value === "string" && !/^(https?:\/\/|mailto:)/i.test(value)) {
      throw new Error(`Invalid URL in ${key}`);
    }
    if (IMAGE_FIELDS.has(key) && typeof value === "string") value = normalizeImageUrl(value);
    if (Array.isArray(value)) {
      value = value.map((v) => String(v).trim()).filter(Boolean).slice(0, 50);
    }
    out[key] = value;
  }
  return out;
}

type LibraryRow = {
  title_th: string | null;
  title_en: string | null;
  thumbnail_url: string | null;
  hero_url: string | null;
  video_url: string | null;
  project_categories: { category_id: string }[] | null;
  project_images: { url: string; kind: string; sort_order: number }[] | null;
};

/**
 * Every image already used by a project (cover, hero, gallery, Drive video thumbnail),
 * split into software and creative, so the portals in Settings can reuse them without
 * a new upload. Each list has its own side first, then the other side.
 */
export async function projectImageLibrary(supabase: Awaited<ReturnType<typeof requireOwner>>["supabase"]) {
  const [{ data: rows }, { data: cats }] = await Promise.all([
    supabase
      .from("projects")
      .select("title_th, title_en, thumbnail_url, hero_url, video_url, project_categories(category_id), project_images(url, kind, sort_order)")
      .order("sort_order"),
    supabase.from("categories").select("id, slug, parent_id"),
  ]);
  const categories = (cats ?? []) as { id: string; slug: string; parent_id: string | null }[];
  const byId = new Map(categories.map((c) => [c.id, c]));
  const software: LibraryImage[] = [];
  const creative: LibraryImage[] = [];
  const seen = new Set<string>();
  for (const p of (rows ?? []) as LibraryRow[]) {
    const title = p.title_th || p.title_en || "Untitled";
    const projectCats = (p.project_categories ?? []).map((pc) => byId.get(pc.category_id)).filter((c) => c !== undefined);
    const list = isCreativeProject({ video_url: p.video_url, categories: projectCats }, categories) ? creative : software;
    const drive = p.video_url ? driveFileId(p.video_url) : null;
    const candidates: [string | null, string][] = [
      [p.thumbnail_url, "Cover"],
      [p.hero_url, "Hero"],
      [drive ? `https://lh3.googleusercontent.com/d/${drive}=w1200` : null, "Video frame"],
      ...[...(p.project_images ?? [])]
        .filter((img) => img.kind === "image")
        .sort((a, b) => a.sort_order - b.sort_order)
        .map((img, i): [string, string] => [img.url, `Gallery ${i + 1}`]),
    ];
    for (const [url, note] of candidates) {
      if (!url || seen.has(url)) continue;
      seen.add(url);
      list.push({ url, title, note });
    }
  }
  return { software: [...software, ...creative], creative: [...creative, ...software] };
}
