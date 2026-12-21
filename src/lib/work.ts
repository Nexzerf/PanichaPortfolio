import type { Category, ProjectWithRelations } from "./types";

export type WorkSide = "software" | "creative";

/**
 * Top-level categories that hold creative work (video, graphics, photos). Anything else
 * — Development, UI/UX, AI, … — is software. A project with a video is creative too.
 * Add a slug here when a new creative top-level category is created in /admin.
 */
export const CREATIVE_ROOTS = new Set(["video-editor", "graphic", "graphics", "photography", "photo", "motion"]);

export type Shelf = { key: string; category: Category | null; projects: ProjectWithRelations[] };

export type WorkSplit = {
  software: ProjectWithRelations[];
  creative: ProjectWithRelations[];
  /** Top-level categories to filter software by (only those that narrow the list). */
  softwareFilters: { category: Category; count: number }[];
  /** Creative work grouped by subcategory (or top-level category when it has none). */
  shelves: Shelf[];
  /** Which side, and which filter or shelf, an old ?category= link points to. */
  locate: (slug: string) => { side: WorkSide; slug: string } | null;
};

/** Creative = has a video, or sits under a creative top-level category; anything else is software. */
export function isCreativeProject(
  p: { video_url: string | null; categories: Pick<Category, "slug" | "parent_id">[] },
  categories: Pick<Category, "id" | "slug" | "parent_id">[],
) {
  const byId = new Map(categories.map((c) => [c.id, c]));
  return Boolean(p.video_url) || p.categories.some((c) => CREATIVE_ROOTS.has((c.parent_id ? byId.get(c.parent_id) ?? c : c).slug));
}

export function splitWork(projects: ProjectWithRelations[], categories: Category[]): WorkSplit {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const root = (c: Category) => (c.parent_id ? byId.get(c.parent_id) ?? c : c);
  const isCreative = (p: ProjectWithRelations) => isCreativeProject(p, categories);

  const software = projects.filter((p) => !isCreative(p));
  const creative = projects.filter(isCreative);

  // Software filters: top-level categories, skipping any that every project has.
  const counts = new Map<string, number>();
  for (const p of software) {
    for (const id of new Set(p.categories.map((c) => root(c).id))) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const softwareFilters = categories
    .filter((c) => !c.parent_id && counts.get(c.id) && counts.get(c.id)! < software.length)
    .map((c) => ({ category: c, count: counts.get(c.id)! }));

  // Creative shelves: the most specific category of each project.
  const shelfMap = new Map<string, Shelf>();
  for (const p of creative) {
    const sub = p.categories.find((c) => c.parent_id) ?? p.categories.find((c) => CREATIVE_ROOTS.has(c.slug)) ?? null;
    const key = sub?.id ?? "other";
    if (!shelfMap.has(key)) shelfMap.set(key, { key, category: sub, projects: [] });
    shelfMap.get(key)!.projects.push(p);
  }
  const order = (s: Shelf) => {
    if (!s.category) return Number.MAX_SAFE_INTEGER;
    const r = root(s.category);
    return r.sort_order * 1000 + (s.category.parent_id ? s.category.sort_order : -1);
  };
  // The fullest row first (that's where most of the work is), then the order set in /admin.
  const shelves = [...shelfMap.values()].sort((a, b) => b.projects.length - a.projects.length || order(a) - order(b));

  const locate = (slug: string) => {
    if (shelves.some((s) => s.category?.slug === slug)) return { side: "creative" as const, slug };
    const c = categories.find((x) => x.slug === slug);
    if (!c) return null;
    if (CREATIVE_ROOTS.has(root(c).slug)) return { side: "creative" as const, slug };
    return { side: "software" as const, slug: softwareFilters.some((f) => f.category.slug === slug) ? slug : "all" };
  };

  return { software, creative, softwareFilters, shelves, locate };
}

const LONG_FIELDS = ["overview", "problem", "solution", "my_role", "process", "features", "result", "awards"] as const;

/** Drops the case-study text and gallery, which cards and the player never show. */
export function forCards(p: ProjectWithRelations): ProjectWithRelations {
  const slim: ProjectWithRelations = { ...p, images: [] };
  for (const f of LONG_FIELDS) {
    (slim as Record<string, unknown>)[`${f}_th`] = null;
    (slim as Record<string, unknown>)[`${f}_en`] = null;
  }
  return slim;
}

/** True for clips taller than they are wide (9:16 shorts). */
export const isVerticalProject = (p: Pick<ProjectWithRelations, "video_width" | "video_height">) =>
  Boolean(p.video_width && p.video_height && p.video_height > p.video_width);
