"use client";

import { SHOW_PROJECTS_EVENT, workedOn } from "./data";

const chip = "rounded-md bg-chip px-3 py-1.5 text-[13px] font-medium text-ink";

/** The hero's "fields and systems" tags. Clicking one scrolls to the related projects in WorkSection. */
export default function HeroTags() {
  const show = (projects: string[]) =>
    window.dispatchEvent(new CustomEvent<string[]>(SHOW_PROJECTS_EVENT, { detail: projects }));

  return (
    <ul aria-label="Fields and systems I've worked on" className="flex max-w-[640px] flex-wrap gap-2">
      {workedOn.map(({ label, projects }) => (
        <li key={label}>
          {projects.length ? (
            <button
              type="button"
              onClick={() => show(projects)}
              aria-label={`${label}: show related projects`}
              className={`${chip} cursor-pointer transition-colors hover:bg-accent-soft hover:text-accent-on-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent`}
            >
              {label}
            </button>
          ) : (
            <span className={`${chip} inline-block`}>{label}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
