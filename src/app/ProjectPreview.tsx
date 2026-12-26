"use client";

/* Screenshots are pre-optimized WebP files that must be plain <img> elements so framer-motion
   can morph them between the card and the panel (shared layoutId). */
/* eslint-disable @next/next/no-img-element */

import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  HiArrowLeft,
  HiArrowRight,
  HiChevronLeft,
  HiChevronRight,
  HiOutlineArrowTopRightOnSquare,
  HiOutlineComputerDesktop,
  HiOutlineDevicePhoneMobile,
  HiOutlineLockClosed,
  HiOutlinePhoto,
  HiOutlinePlayCircle,
  HiXMark,
} from "react-icons/hi2";
import type { Project } from "./data";

export const spring = { type: "spring", stiffness: 300, damping: 32 } as const;

function displayUrl(url: string) {
  if (url.startsWith("/")) return `jbvillamayor.netlify.app${url}`;
  return url.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

const pad = (n: number) => String(n).padStart(2, "0");

/* ------------------------------------------------------- private cover */

const grid = {
  backgroundImage: "linear-gradient(var(--line) 1px, transparent 1px), linear-gradient(90deg, var(--line) 1px, transparent 1px)",
  backgroundSize: "24px 24px",
  maskImage: "radial-gradient(ellipse at center, black 30%, transparent 75%)",
  WebkitMaskImage: "radial-gradient(ellipse at center, black 30%, transparent 75%)",
};

/** Stand-in for projects without screenshots (private client systems), on cards and in the panel. */
export function PrivateCover({ project, className = "", large = false }: { project: Project; className?: string; large?: boolean }) {
  const label = project.offline ? "No longer online" : project.url ? "No screenshots yet" : "Private client system";
  return (
    <div className={`relative flex flex-col items-center justify-center gap-3 overflow-hidden bg-sunken ${className}`}>
      <div aria-hidden className="absolute inset-0" style={grid} />
      <span
        className={`relative flex items-center justify-center border border-line bg-card text-accent shadow-[0_8px_24px_rgba(13,19,33,0.08)] ${
          large ? "h-20 w-20 rounded-3xl" : "h-14 w-14 rounded-2xl"
        }`}
      >
        <project.icon className={large ? "text-4xl" : "text-2xl"} />
      </span>
      <span className="relative flex items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1 font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
        <HiOutlineLockClosed className="shrink-0" /> {label}
      </span>
      {large && !project.url ? (
        <p className="relative max-w-xs px-4 text-center text-sm text-muted">
          {project.offline
            ? "This site has since been taken down, so there are no screenshots. The details on the right cover what I worked on."
            : "Screenshots aren’t shown to protect the client’s data. The details on the right cover what I worked on."}
        </p>
      ) : null}
    </div>
  );
}

/* ----------------------------------------------------------------- panel */

type PreviewProps = {
  /** The card that was clicked: the panel morphs out of (and back into) it. */
  origin: Project | null;
  /** The project on show; differs from origin after Previous/Next. */
  current: Project | null;
  prev?: Project;
  next?: Project;
  onNavigate: (project: Project) => void;
  onClose: () => void;
};

export function ProjectPreview({ origin, current, prev, next, onNavigate, onClose }: PreviewProps) {
  return (
    <AnimatePresence>
      {origin && current ? (
        <Panel key={origin.name} origin={origin} current={current} prev={prev} next={next} onNavigate={onNavigate} onClose={onClose} />
      ) : null}
    </AnimatePresence>
  );
}

function Panel({
  origin,
  current,
  prev,
  next,
  onNavigate,
  onClose,
}: Omit<PreviewProps, "origin" | "current"> & { origin: Project; current: Project }) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center sm:p-6" role="dialog" aria-modal="true" aria-label={current.name}>
      <motion.div
        className="absolute inset-0 bg-[#0d1321]/70 backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      />

      <motion.div
        layoutId={`card-${origin.name}`}
        transition={spring}
        className="relative flex h-full w-full max-w-7xl flex-col overflow-hidden border border-line bg-card shadow-2xl shadow-black/40 sm:h-[90vh] sm:rounded-3xl"
      >
        <PanelContent
          key={current.name}
          project={current}
          shareCover={current === origin}
          firstOpen={current === origin}
          prev={prev}
          next={next}
          onNavigate={onNavigate}
          onClose={onClose}
          closeRef={closeRef}
        />
      </motion.div>
    </div>
  );
}

type View = "screens" | "live";

function PanelContent({
  project,
  shareCover,
  firstOpen,
  prev,
  next,
  onNavigate,
  onClose,
  closeRef,
}: {
  project: Project;
  shareCover: boolean;
  firstOpen: boolean;
  prev?: Project;
  next?: Project;
  onNavigate: (project: Project) => void;
  onClose: () => void;
  closeRef: React.RefObject<HTMLButtonElement | null>;
}) {
  const images = project.images ?? [];
  const canEmbed = Boolean(project.url) && project.embed !== false;
  const [view, setView] = useState<View>(images.length || !canEmbed ? "screens" : "live");
  const [index, setIndex] = useState(0);
  /* Once the visitor navigates, the cover no longer shares a layoutId with the grid card,
     so it can't fly back to the wrong place when the panel closes. */
  const [detached, setDetached] = useState(!shareCover);

  const step = useCallback(
    (delta: number) => {
      setDetached(true);
      setIndex((i) => (images.length ? (i + delta + images.length) % images.length : 0));
    },
    [images.length],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step]);

  const fadeIn = {
    initial: { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0, transition: { delay: firstOpen ? 0.18 : 0, duration: 0.25 } },
    exit: { opacity: 0, transition: { duration: 0.08 } },
  };

  return (
    <>
      {/* Top bar */}
      <motion.div {...fadeIn} className="flex items-center gap-3 border-b border-line px-4 py-3 sm:px-5">
        <div className="min-w-0 flex-1">
          <p className="truncate font-mono text-[11px] uppercase tracking-[0.08em] text-muted">{project.eyebrow}</p>
          <h3 className="truncate font-display text-lg font-semibold tracking-tight text-ink sm:text-xl">{project.name}</h3>
        </div>

        {images.length && canEmbed ? (
          <div className="flex rounded-xl border border-line bg-chip p-1 text-xs font-semibold sm:text-sm">
            {(
              [
                ["screens", HiOutlinePhoto, "Screens"],
                ["live", HiOutlinePlayCircle, "Live preview"],
              ] as const
            ).map(([value, Icon, label]) => {
              const active = view === value;
              const tone = active ? (value === "live" ? "text-white" : "text-on-inverse") : value === "live" ? "text-accent" : "text-muted";
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    setDetached(true);
                    setView(value);
                  }}
                  aria-pressed={active}
                  aria-label={label}
                  className="relative flex items-center gap-1.5 rounded-lg px-3 py-1.5"
                >
                  {active ? (
                    <motion.span
                      layoutId="preview-tab"
                      transition={spring}
                      className={`absolute inset-0 rounded-lg ${value === "live" ? "bg-accent-solid" : "bg-inverse"}`}
                    />
                  ) : null}
                  {value === "live" && !active ? <LiveDot /> : <Icon className={`relative ${tone}`} />}
                  <span className={`relative ${tone}`}>
                    {value === "live" ? (
                      <>
                        Live<span className="hidden sm:inline"> preview</span>
                      </>
                    ) : (
                      label
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}

        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="rounded-lg p-2 text-muted transition hover:bg-chip hover:text-ink"
        >
          <HiXMark className="text-xl" />
        </button>
      </motion.div>

      <div className="grid min-h-0 flex-1 overflow-y-auto lg:grid-cols-[minmax(0,1fr)_360px] lg:overflow-hidden">
        {/* Stage: no fixed min height below lg, or the row shrinks to it and the live preview covers the details. */}
        <div className="flex min-w-0 flex-col bg-sunken p-3 sm:p-6 lg:min-h-0">
          {view === "live" && canEmbed && project.url ? (
            <LiveFrame url={project.url} name={project.name} />
          ) : (
            <Screens
              project={project}
              images={images}
              index={index}
              setIndex={(i) => {
                setDetached(true);
                setIndex(i);
              }}
              step={step}
              detached={detached}
              onLive={
                canEmbed
                  ? () => {
                      setDetached(true);
                      setView("live");
                    }
                  : undefined
              }
            />
          )}
        </div>

        {/* Details */}
        <motion.aside {...fadeIn} className="flex min-w-0 flex-col border-t border-line lg:overflow-y-auto lg:border-l lg:border-t-0">
          <div className="flex flex-1 flex-col gap-6 p-5 sm:p-6">
            <p className="leading-relaxed text-body">{project.summary}</p>

            {project.highlights?.length ? (
              <ul className="flex flex-col gap-3">
                {project.highlights.map((h) => (
                  <li key={h.title} className="rounded-xl bg-accent-soft p-4 text-sm leading-relaxed text-body">
                    <h.icon className="mb-2 text-2xl text-accent" />
                    <strong className="mb-1 block font-display text-base font-bold leading-snug text-ink">{h.title}</strong>
                    {h.text}
                  </li>
                ))}
              </ul>
            ) : null}

            {project.features?.length ? (
              <div>
                <p className="mb-2.5 font-mono text-[11px] uppercase tracking-[0.08em] text-muted">{project.highlights?.length ? "Also in the app" : "What it does"}</p>
                <ul className="flex flex-col gap-3">
                  {project.features.map((f) => (
                    <li key={f.title} className="text-sm leading-relaxed text-body">
                      <strong className="block font-semibold text-ink">{f.title}</strong>
                      {f.text}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {project.tags?.length ? (
              <div>
                <p className="mb-2.5 font-mono text-[11px] uppercase tracking-[0.08em] text-muted">Highlights</p>
                <div className="flex flex-wrap gap-1.5">
                  {project.tags.map((tag) => (
                    <span key={tag} className="rounded-md bg-chip px-2.5 py-1 text-xs font-medium text-ink">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {project.url ? (
              <div className="mt-auto flex flex-col gap-2">
                <a
                  href={project.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-accent-solid px-5 text-sm font-semibold text-white transition hover:bg-accent-hover"
                >
                  {project.cta ?? "Open live site"} <HiOutlineArrowTopRightOnSquare />
                </a>
                {!canEmbed ? (
                  <p className="text-center text-xs text-muted">This site can&apos;t be embedded, so it opens in a new tab.</p>
                ) : null}
              </div>
            ) : (
              <p className="mt-auto flex items-start gap-2 rounded-xl bg-sunken p-3 text-xs leading-relaxed text-muted">
                <HiOutlineLockClosed className="mt-0.5 shrink-0" />
                {project.offline ? "This site is no longer online." : "Private client system, not publicly accessible."}
              </p>
            )}
          </div>

          {prev || next ? (
            <nav aria-label="Other projects" className="grid grid-cols-2 border-t border-line">
              {[prev, next].map((p, i) =>
                p ? (
                  <button
                    key={i}
                    type="button"
                    onClick={() => onNavigate(p)}
                    className={`flex min-w-0 flex-col gap-1 p-4 text-sm transition hover:bg-sunken ${
                      i === 0 ? "items-start border-r border-line text-left" : "items-end text-right"
                    }`}
                  >
                    <span className="flex items-center gap-1 font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
                      {i === 0 ? <HiArrowLeft /> : null}
                      {i === 0 ? "Previous" : "Next"}
                      {i === 1 ? <HiArrowRight /> : null}
                    </span>
                    <span className="w-full truncate font-medium text-ink">{p.short ?? p.name}</span>
                  </button>
                ) : (
                  <span key={i} className={i === 0 ? "border-r border-line" : ""} />
                ),
              )}
            </nav>
          ) : null}
        </motion.aside>
      </div>
    </>
  );
}

function BrowserBar({ url }: { url: string }) {
  return (
    <div className="flex items-center gap-3 border-b border-line bg-chip px-3 py-2">
      <div className="hidden gap-1.5 sm:flex" aria-hidden>
        <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
        <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
        <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
      </div>
      <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md bg-card px-2.5 py-1 font-mono text-[11px] text-muted">
        {url.startsWith("http://") ? null : <HiOutlineLockClosed className="shrink-0 text-live" />}
        <span className="truncate">{url}</span>
      </div>
    </div>
  );
}

function Screens({
  project,
  images,
  index,
  setIndex,
  step,
  detached,
  onLive,
}: {
  project: Project;
  images: string[];
  index: number;
  setIndex: (i: number) => void;
  step: (delta: number) => void;
  detached: boolean;
  /** Switches to the interactive iframe, when the site can be embedded. */
  onLive?: () => void;
}) {
  if (!images.length) {
    return <PrivateCover project={project} large className="min-h-[300px] flex-1 rounded-xl border border-line" />;
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4">
      <div className="relative flex w-full max-w-[calc((90vh-16rem)*1.6)] flex-col overflow-hidden rounded-xl border border-line bg-card shadow-[0_12px_40px_rgba(13,19,33,0.14)]">
        <BrowserBar url={project.url ? displayUrl(project.url) : `${project.short ?? project.name} (private)`} />
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-sunken">
          {index === 0 && !detached ? (
            <motion.img
              layoutId={`cover-${project.name}`}
              transition={spring}
              src={images[0]}
              alt={`${project.name} screenshot 1`}
              className="absolute inset-0 h-full w-full object-cover object-top"
            />
          ) : (
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.img
                key={images[index]}
                src={images[index]}
                alt={`${project.name} screenshot ${index + 1}`}
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ duration: 0.25 }}
                className="absolute inset-0 h-full w-full object-cover object-top"
              />
            </AnimatePresence>
          )}

          {onLive ? (
            <button
              type="button"
              onClick={onLive}
              className="absolute bottom-3 right-3 z-10 flex items-center gap-2 rounded-full bg-[#0d1321]/80 px-3.5 py-2 text-xs font-semibold text-white shadow-lg backdrop-blur transition hover:bg-[#0d1321]"
            >
              <LiveDot /> Try the live site here
            </button>
          ) : null}

          {images.length > 1 ? (
            <>
              <button
                type="button"
                onClick={() => step(-1)}
                aria-label="Previous screenshot"
                className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-[#0d1321]/65 text-white backdrop-blur transition hover:bg-[#0d1321]/85"
              >
                <HiChevronLeft />
              </button>
              <button
                type="button"
                onClick={() => step(1)}
                aria-label="Next screenshot"
                className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-[#0d1321]/65 text-white backdrop-blur transition hover:bg-[#0d1321]/85"
              >
                <HiChevronRight />
              </button>
            </>
          ) : null}
        </div>
      </div>

      {images.length > 1 ? (
        <div className="flex max-w-full items-center gap-3">
          <div className="flex min-w-0 gap-2 overflow-x-auto pb-1">
            {images.map((src, i) => (
              <button
                key={src}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Show screenshot ${i + 1}`}
                className={`relative h-12 w-20 shrink-0 overflow-hidden rounded-lg border-2 transition sm:h-14 sm:w-24 ${
                  i === index ? "border-accent" : "border-transparent opacity-60 hover:opacity-100"
                }`}
              >
                <img src={src} alt="" loading="lazy" className="h-full w-full object-cover object-top" />
              </button>
            ))}
          </div>
          <span className="shrink-0 font-mono text-xs text-muted">
            {pad(index + 1)} / {pad(images.length)}
          </span>
        </div>
      ) : null}
    </div>
  );
}

function LiveFrame({ url, name }: { url: string; name: string }) {
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [loaded, setLoaded] = useState(false);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted">Interactive preview, scroll and click around</span>
        <div className="flex rounded-lg border border-line bg-card p-0.5">
          {(
            [
              ["desktop", HiOutlineComputerDesktop, "Desktop view"],
              ["mobile", HiOutlineDevicePhoneMobile, "Mobile view"],
            ] as const
          ).map(([value, Icon, label]) => (
            <button
              key={value}
              type="button"
              aria-label={label}
              aria-pressed={device === value}
              onClick={() => setDevice(value)}
              className={`rounded-md p-1.5 transition ${device === value ? "bg-inverse text-on-inverse" : "text-muted hover:bg-chip"}`}
            >
              <Icon />
            </button>
          ))}
        </div>
      </div>

      <div className="flex min-h-[420px] flex-1 justify-center">
        <motion.div
          layout
          transition={spring}
          className={`relative flex flex-col overflow-hidden bg-card shadow-lg ${
            device === "mobile" ? "w-[390px] max-w-full rounded-[2rem] border-[10px] border-inverse" : "w-full rounded-xl border border-line"
          }`}
        >
          {device === "desktop" ? <BrowserBar url={displayUrl(url)} /> : null}
          <div className="relative flex-1">
            {!loaded ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-sm text-muted">
                <span className="h-8 w-8 animate-spin rounded-full border-2 border-accent border-t-transparent" />
                Loading {name}…
              </div>
            ) : null}
            <iframe
              src={url}
              title={`${name} live preview`}
              onLoad={() => setLoaded(true)}
              className={`absolute inset-0 h-full w-full border-0 transition-opacity duration-300 ${loaded ? "opacity-100" : "opacity-0"}`}
              referrerPolicy="strict-origin-when-cross-origin"
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
            />
          </div>
        </motion.div>
      </div>
    </div>
  );
}

function LiveDot() {
  return (
    <span className="relative flex h-2 w-2 shrink-0">
      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-live opacity-70 motion-reduce:animate-none" />
      <span className="relative inline-flex h-2 w-2 rounded-full bg-live" />
    </span>
  );
}
