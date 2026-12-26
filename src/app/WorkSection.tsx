"use client";

import { LayoutGroup, motion } from "framer-motion";
import { useCallback, useEffect, useState } from "react";
import { HiArrowRight } from "react-icons/hi2";
import { categories, projects, SHOW_PROJECTS_EVENT, type Category, type Project } from "./data";
import { PrivateCover, ProjectPreview } from "./ProjectPreview";

type Filter = Category | "all";
type OnOpen = (project: Project) => void;

const lift = { y: -4 };

/* Display order (feature, highlights, cards, list), so Previous/Next follows what's on screen
   whatever order the entries have in data.ts. Array.sort is stable, so ties keep data order. */
const tierRank: Record<Project["tier"], number> = { feature: 0, highlight: 1, card: 2, list: 3 };
const ordered = [...projects].sort((a, b) => tierRank[a.tier] - tierRank[b.tier]);

export default function WorkSection() {
  const [filter, setFilter] = useState<Filter>("all");
  const [preview, setPreview] = useState<{ origin: Project; current: Project } | null>(null);

  const visible = filter === "all" ? ordered : ordered.filter((p) => p.categories.includes(filter));
  const open: OnOpen = (project) => setPreview({ origin: project, current: project });
  const close = useCallback(() => setPreview(null), []);
  const navigate = useCallback((project: Project) => setPreview((s) => (s ? { ...s, current: project } : s)), []);

  const at = preview ? visible.indexOf(preview.current) : -1;
  const prev = at > 0 ? visible[at - 1] : undefined;
  const next = at >= 0 && at < visible.length - 1 ? visible[at + 1] : undefined;

  const byTier = (tier: Project["tier"]) => ordered.filter((p) => p.tier === tier);

  // The hero tags ask to see the projects for a field: show All, scroll to the first one and flash them all.
  useEffect(() => {
    const onShow = (e: Event) => {
      const names = (e as CustomEvent<string[]>).detail;
      setPreview(null);
      setFilter("all");
      window.setTimeout(() => {
        const cards = [...document.querySelectorAll<HTMLElement>("#work [data-project]")].filter((el) =>
          names.includes(el.dataset.project ?? ""),
        );
        if (!cards.length) return;
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        cards[0].scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
        cards.forEach((el) => {
          el.classList.remove("project-flash");
          void el.offsetWidth; // restart the animation if the same tag is clicked twice
          el.classList.add("project-flash");
        });
      }, 80);
    };
    window.addEventListener(SHOW_PROJECTS_EVENT, onShow);
    return () => window.removeEventListener(SHOW_PROJECTS_EVENT, onShow);
  }, []);

  return (
    <section id="work" className="mx-auto flex max-w-[1200px] flex-col gap-8 px-6 pb-[88px] pt-12">
      <div className="reveal flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="mb-2.5 font-mono text-[13px] uppercase tracking-[0.08em] text-accent">01 / Selected work</p>
          <h2 className="font-display text-4xl font-bold tracking-[-0.02em] sm:text-[44px]">Projects I have worked on</h2>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter projects">
          {categories.map((c) => {
            const active = filter === c.id;
            const count = c.id === "all" ? projects.length : projects.filter((p) => p.categories.includes(c.id as Category)).length;
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(c.id)}
                className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium transition ${
                  active ? "border-inverse bg-inverse text-on-inverse" : "border-line-strong bg-card text-ink hover:border-ink"
                }`}
              >
                {c.label}
                <span className={`font-mono text-[11px] ${active ? "opacity-70" : "text-muted"}`}>{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Namespacing layoutIds per filter keeps cards from flying between the two layouts. */}
      <LayoutGroup id={filter}>
        {filter === "all" ? (
          <div className="flex flex-col gap-6">
            {byTier("feature").map((p) => (
              <FeatureCard key={p.name} project={p} onOpen={open} />
            ))}
            <div className="grid gap-6 md:grid-cols-2">
              {byTier("highlight").map((p) => (
                <HighlightCard key={p.name} project={p} onOpen={open} />
              ))}
            </div>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {byTier("card").map((p, i) => (
                <SmallCard key={p.name} project={p} onOpen={open} delay={(i % 3) * 50} />
              ))}
            </div>
            {byTier("list").length ? (
              <div className="mt-4">
                <p className="reveal mb-2 font-mono text-xs uppercase tracking-[0.08em] text-muted">More work</p>
                <ul>
                  {byTier("list").map((p) => (
                    <ListRow key={p.name} project={p} onOpen={open} />
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : (
          <div key={filter} className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((p, i) => (
              <SmallCard key={p.name} project={p} onOpen={open} delay={i * 40} entrance />
            ))}
          </div>
        )}

        <ProjectPreview
          origin={preview?.origin ?? null}
          current={preview?.current ?? null}
          prev={prev}
          next={next}
          onNavigate={navigate}
          onClose={close}
        />
      </LayoutGroup>
    </section>
  );
}

/* ----------------------------------------------------------------- cards */

const cardBase =
  "group w-full overflow-hidden border border-line bg-card text-left text-ink transition-[border-color,box-shadow] hover:border-line-strong hover:shadow-[0_16px_40px_rgba(13,19,33,0.10)]";

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="font-mono text-xs uppercase tracking-[0.08em] text-muted">{children}</p>;
}

function Cover({ project, className }: { project: Project; className: string }) {
  const src = project.images?.[0];
  if (!src) {
    return <PrivateCover project={project} className={className} />;
  }
  return (
    <motion.img
      layoutId={`cover-${project.name}`}
      src={src}
      alt=""
      loading="lazy"
      className={`object-cover object-top transition-transform duration-500 group-hover:scale-[1.02] ${className}`}
    />
  );
}

function OpenLabel({ children = "View project" }: { children?: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 font-semibold text-accent">
      {children}
      <HiArrowRight className="transition-transform group-hover:translate-x-1" />
    </span>
  );
}

function FeatureCard({ project, onOpen }: { project: Project; onOpen: OnOpen }) {
  return (
    <div className="reveal">
      <motion.button
        type="button"
        layoutId={`card-${project.name}`}
        data-project={project.name}
        onClick={() => onOpen(project)}
        whileHover={lift}
        className={`${cardBase} flex flex-col rounded-3xl md:flex-row`}
      >
        <div className="min-w-0 bg-sunken px-5 pt-5 sm:px-8 sm:pt-8 md:flex md:flex-[1.75]">
          {/* From md up the cover fills the card, however tall the text beside it is. */}
          <div className="relative h-[220px] w-full overflow-hidden rounded-t-xl shadow-[0_12px_40px_rgba(13,19,33,0.14)] sm:h-[380px] md:h-auto md:min-h-[380px]">
            <Cover project={project} className="absolute inset-0 h-full w-full" />
          </div>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-4 p-6 sm:p-9">
          <Eyebrow>{project.eyebrow}</Eyebrow>
          <h3 className="font-display text-[32px] font-bold leading-tight tracking-[-0.02em]">{project.short ?? project.name}</h3>
          {project.headline ? <p className="text-lg font-semibold leading-snug">{project.headline}</p> : null}
          <p className="leading-relaxed text-muted">{project.blurb}</p>
          {project.highlights?.length ? (
            <ul className="flex flex-col gap-2.5">
              {project.highlights.map((h) => (
                <li key={h.title} className="flex items-start gap-3 rounded-xl bg-accent-soft px-3.5 py-3 text-[15px] font-semibold leading-snug text-accent-on-soft">
                  <h.icon className="mt-0.5 shrink-0 text-lg" />
                  {h.short}
                </li>
              ))}
            </ul>
          ) : null}
          <Tags tags={project.tags} />
          <span className="mt-auto pt-2">
            <OpenLabel />
          </span>
        </div>
      </motion.button>
    </div>
  );
}

function HighlightCard({ project, onOpen }: { project: Project; onOpen: OnOpen }) {
  return (
    <div className="reveal h-full">
      <motion.button
        type="button"
        layoutId={`card-${project.name}`}
        data-project={project.name}
        onClick={() => onOpen(project)}
        whileHover={lift}
        className={`${cardBase} flex h-full flex-col rounded-[20px]`}
      >
        <div className="bg-sunken px-5 pt-5 sm:px-6 sm:pt-6">
          <div className="overflow-hidden rounded-t-lg shadow-[0_10px_30px_rgba(13,19,33,0.12)]">
            <Cover project={project} className="block h-[200px] w-full sm:h-[260px]" />
          </div>
        </div>
        <div className="flex flex-1 flex-col gap-3 p-6">
          <Eyebrow>{project.eyebrow}</Eyebrow>
          <h3 className="font-display text-2xl font-bold tracking-[-0.01em]">{project.short ?? project.name}</h3>
          <p className="text-[15px] leading-relaxed text-muted">{project.blurb}</p>
          <span className="mt-auto pt-1 text-sm">
            <OpenLabel />
          </span>
        </div>
      </motion.button>
    </div>
  );
}

function SmallCard({
  project,
  onOpen,
  delay = 0,
  entrance = false,
}: {
  project: Project;
  onOpen: OnOpen;
  delay?: number;
  /** Play the on-load entrance (used when a filter swaps the grid) instead of the scroll reveal. */
  entrance?: boolean;
}) {
  return (
    <div className={`${entrance ? "reveal-load" : "reveal"} h-full`} style={{ animationDelay: `${delay}ms` }}>
      <motion.button
        type="button"
        layoutId={`card-${project.name}`}
        data-project={project.name}
        onClick={() => onOpen(project)}
        whileHover={lift}
        className={`${cardBase} flex h-full flex-col rounded-2xl`}
      >
        <div className="aspect-[16/10] w-full overflow-hidden border-b border-line-soft">
          <Cover project={project} className="h-full w-full" />
        </div>
        <div className="flex flex-1 flex-col gap-1.5 p-4">
          <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">{project.eyebrow}</p>
          <h3 className="font-display text-lg font-bold">{project.short ?? project.name}</h3>
          <p className="text-sm leading-relaxed text-muted">{project.blurb}</p>
        </div>
      </motion.button>
    </div>
  );
}

function ListRow({ project, onOpen }: { project: Project; onOpen: OnOpen }) {
  return (
    <li className="reveal">
      <motion.button
        type="button"
        layoutId={`card-${project.name}`}
        data-project={project.name}
        onClick={() => onOpen(project)}
        className="group flex w-full flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t border-line-soft bg-ground py-4 text-left transition-colors hover:bg-card sm:px-2"
      >
        <span className="font-semibold text-ink">{project.short ?? project.name}</span>
        <span className="flex items-center gap-3 text-sm text-muted">
          {project.blurb}
          <HiArrowRight className="shrink-0 text-accent opacity-0 transition group-hover:translate-x-1 group-hover:opacity-100" />
        </span>
      </motion.button>
    </li>
  );
}

function Tags({ tags }: { tags?: string[] }) {
  if (!tags?.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {tags.map((tag) => (
        <span key={tag} className="rounded-md bg-chip px-2.5 py-1 text-xs font-medium">
          {tag}
        </span>
      ))}
    </div>
  );
}
