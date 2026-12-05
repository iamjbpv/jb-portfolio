"use client";

import { useState } from "react";
import { HiBars3, HiXMark } from "react-icons/hi2";

export default function MobileNav({ items, resume }: { items: { href: string; label: string }[]; resume: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="md:hidden">
      <button
        type="button"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex h-10 w-10 items-center justify-center rounded-[10px] border border-line bg-card text-ink"
      >
        {open ? <HiXMark className="text-xl" /> : <HiBars3 className="text-xl" />}
      </button>
      {open ? (
        <div className="absolute inset-x-0 top-full border-b border-line bg-ground px-6 pb-6 pt-2 shadow-lg">
          <nav aria-label="Mobile" className="flex flex-col">
            {items.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="border-b border-line-soft py-3 text-base font-medium text-ink"
              >
                {item.label}
              </a>
            ))}
          </nav>
          <a
            href={resume}
            download
            className="mt-4 flex min-h-12 items-center justify-center rounded-xl bg-inverse font-semibold text-on-inverse"
          >
            Download resume
          </a>
        </div>
      ) : null}
    </div>
  );
}
