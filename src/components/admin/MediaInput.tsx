"use client";
import { useId, useRef, useState } from "react";
import { ACCEPT, uploadMedia, type Uploaded } from "@/lib/upload";
import { normalizeImageUrl } from "@/lib/site";
import { useToast } from "./toast";
import { inputCls } from "./ui";

/** An image already on the site that can be reused instead of uploading a new one. */
export type LibraryImage = { url: string; title: string; note: string };

/**
 * Upload-or-paste-URL control with a preview. With a `library`, it can also pick an
 * image already used by a project, so nothing has to be uploaded twice.
 */
export function MediaInput({
  label,
  value,
  onChange,
  folder,
  kind = "image",
  hint,
  aspect = "aspect-video",
  library,
}: {
  label: string;
  value: string | null | undefined;
  onChange: (url: string, meta?: Uploaded) => void;
  folder: string;
  kind?: keyof typeof ACCEPT;
  hint?: string;
  aspect?: string;
  library?: LibraryImage[];
}) {
  const id = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState("");

  const handle = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const res = await uploadMedia(file, folder);
      onChange(res.url, res);
      toast("Uploaded");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Upload failed", "error");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const isImage = value && !/\.(mp4|pdf)(\?|$)/i.test(value);
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-xs font-medium uppercase tracking-wider text-ink-3">{label}</label>
      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); handle(e.dataTransfer.files[0]); }}
        className={`relative grid ${kind === "image" ? aspect : "min-h-24"} place-items-center overflow-hidden rounded-xl border border-dashed transition-colors ${
          dragOver ? "border-accent bg-accent/10" : "border-line-strong bg-white/[0.02]"
        }`}
      >
        {value && isImage ? (
          // eslint-disable-next-line @next/next/no-img-element -- admin preview of arbitrary uploads
          <img src={value} alt="" className="absolute inset-0 h-full w-full object-cover" />
        ) : value ? (
          <a href={value} target="_blank" rel="noreferrer" className="px-4 text-center text-xs text-ink-2 underline">
            {decodeURIComponent(value.split("/").pop() ?? value)}
          </a>
        ) : (
          <p className="px-4 text-center text-xs text-ink-3">Drop a file here or</p>
        )}
        <div className="absolute bottom-2 right-2 flex flex-wrap justify-end gap-2">
          {library && library.length > 0 && (
            <button
              type="button"
              onClick={() => setPicking((x) => !x)}
              aria-expanded={picking}
              className="rounded-full bg-accent px-3 py-1.5 text-xs font-medium text-white hover:brightness-110"
            >
              {picking ? "Close" : "Pick from projects"}
            </button>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
            className="rounded-full bg-black/70 px-3 py-1.5 text-xs text-white backdrop-blur-none hover:bg-black"
          >
            {busy ? "Uploading…" : value ? "Replace" : "Upload"}
          </button>
          {value && (
            <button type="button" onClick={() => onChange("")} className="rounded-full bg-black/70 px-3 py-1.5 text-xs text-danger hover:bg-black">
              Remove
            </button>
          )}
        </div>
      </div>
      {picking && library && (
        <LibraryPicker
          library={library}
          query={query}
          onQuery={setQuery}
          selected={value ?? ""}
          onPick={(url) => {
            onChange(url);
            setPicking(false);
          }}
        />
      )}
      <input ref={fileRef} type="file" accept={ACCEPT[kind]} className="sr-only" tabIndex={-1} onChange={(e) => handle(e.target.files?.[0])} />
      <input
        id={id}
        type="url"
        value={value ?? ""}
        onChange={(e) => onChange(kind === "image" ? normalizeImageUrl(e.target.value.trim()) : e.target.value)}
        placeholder={kind === "video" ? "…or paste a YouTube / Vimeo / TikTok / Google Drive link" : "…or paste a URL / Google Drive link"}
        className={inputCls}
      />
      {hint && <p className="text-xs text-ink-3">{hint}</p>}
    </div>
  );
}

/** Searchable grid of project images; clicking one uses it. */
function LibraryPicker({
  library,
  query,
  onQuery,
  selected,
  onPick,
}: {
  library: LibraryImage[];
  query: string;
  onQuery: (q: string) => void;
  selected: string;
  onPick: (url: string) => void;
}) {
  const q = query.trim().toLowerCase();
  const shown = q ? library.filter((x) => `${x.title} ${x.note}`.toLowerCase().includes(q)) : library;
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-line-strong bg-black/30 p-3">
      <input
        type="search"
        value={query}
        onChange={(e) => onQuery(e.target.value)}
        placeholder={`Search ${library.length} images by project…`}
        className={inputCls}
        autoFocus
      />
      {shown.length === 0 ? (
        <p className="py-6 text-center text-xs text-ink-3">No project images match.</p>
      ) : (
        <ul className="grid max-h-80 grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
          {shown.map((img) => {
            const on = img.url === selected;
            return (
              <li key={img.url}>
                <button
                  type="button"
                  onClick={() => onPick(img.url)}
                  title={`${img.title} — ${img.note}`}
                  aria-pressed={on}
                  className={`group relative block aspect-square w-full overflow-hidden rounded-lg border text-left ${
                    on ? "border-accent ring-2 ring-accent" : "border-line hover:border-ink-2"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- admin thumbnails of arbitrary hosts */}
                  <img src={img.url} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent px-1.5 pb-1 pt-4 text-[10px] leading-tight text-white">
                    <span className="line-clamp-1">{img.title}</span>
                    <span className="text-white/60">{img.note}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
