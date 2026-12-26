import { HiArrowDown, HiArrowRight, HiCheck, HiChevronDown } from "react-icons/hi2";
import { experience, links, projects, stack } from "./data";
import HeroTags from "./HeroTags";
import MobileNav from "./MobileNav";
import ThemeToggle from "./ThemeToggle";
import WorkSection from "./WorkSection";

const nav = [
  { href: "#work", label: "Work" },
  { href: "#experience", label: "Experience" },
  { href: "#stack", label: "Stack" },
  { href: "#contact", label: "Contact" },
];

/** The newest product: the first feature project in data.ts. */
const newest = projects.find((p) => p.tier === "feature");

/** What the hero card says I take on, and the numbers that back it up. */
const offers = [
  "Web apps and portals",
  "Websites and online stores",
  "Integrations and automations",
  "Fixing or finishing an app",
];

const stats = [
  { value: String(projects.length), label: "projects shipped" },
  { value: String(projects.filter((p) => p.url).length), label: "live to click through" },
  { value: "10+", label: "industries served" },
  { value: "9+", label: "years on the web" },
];

const mainJobs = experience.filter((j) => !j.early);
const earlyJobs = experience.filter((j) => j.early);
const earlyPeriod = earlyJobs.length
  ? `${earlyJobs[earlyJobs.length - 1].period.split(" ")[0]} – ${earlyJobs[0].period.split(" ").pop()}`
  : "";

function SectionLabel({ children, className = "text-accent" }: { children: React.ReactNode; className?: string }) {
  return <p className={`mb-2.5 font-mono text-[13px] uppercase tracking-[0.08em] ${className}`}>{children}</p>;
}

export default function Home() {
  return (
    <div id="top">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-line bg-ground/90 backdrop-blur-md">
        <div className="relative mx-auto flex max-w-[1200px] items-center gap-6 px-6 py-3.5">
          <a href="#top" className="flex items-center gap-2.5 font-display text-lg font-bold text-ink">
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-inverse text-[15px] text-on-inverse">JB</span>
            JB Villamayor
          </a>
          <nav aria-label="Main" className="ml-auto hidden items-center gap-6 text-[15px] font-medium md:flex">
            {nav.map((item) => (
              <a key={item.href} href={item.href} className="text-muted transition-colors hover:text-ink">
                {item.label}
              </a>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2 md:ml-0">
            <ThemeToggle />
            <a
              href={links.resume}
              download
              className="hidden min-h-11 items-center rounded-[10px] bg-inverse px-[18px] text-[15px] font-medium text-on-inverse transition-opacity hover:opacity-90 md:inline-flex"
            >
              Download resume
            </a>
            <MobileNav items={nav} resume={links.resume} />
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-12 px-6 pb-[72px] pt-16 sm:pt-[88px]">
          <div className="reveal-load flex min-w-0 flex-[999_1_560px] flex-col gap-6">
            <p className="font-mono text-[13px] uppercase tracking-[0.08em] text-accent">
              Full stack developer · Tarlac, PH · Remote
            </p>
            <h1 className="text-balance font-display text-[clamp(40px,6vw,76px)] font-bold leading-[1.02] tracking-[-0.03em]">
              Got an idea? Let&apos;s build it.
            </h1>
            <p className="max-w-[620px] text-lg leading-relaxed text-muted sm:text-[19px]">
              Whatever the idea, chances are I&apos;ve built something close to it. 9+ years of full stack work with React,
              Next.js, Laravel, Node and .NET.
            </p>
            <HeroTags />
            <div className="flex flex-wrap gap-3">
              <a
                href="#work"
                className="group inline-flex min-h-[52px] items-center gap-2 rounded-xl bg-accent-solid px-6 font-semibold text-white transition hover:bg-accent-hover"
              >
                See selected work <HiArrowDown className="transition-transform group-hover:translate-y-0.5" />
              </a>
              <a
                href="#contact"
                className="inline-flex min-h-[52px] items-center rounded-xl border border-line-strong bg-card px-6 font-semibold text-ink transition hover:border-ink"
              >
                Get in touch
              </a>
            </div>
          </div>

          <aside
            className="reveal-load flex min-w-0 flex-[1_1_320px] flex-col gap-5 rounded-[20px] border border-line bg-card p-6"
            style={{ animationDelay: "120ms" }}
          >
            <div className="flex items-center gap-2.5 text-sm font-semibold">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-live opacity-60 motion-reduce:animate-none" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-live" />
              </span>
              Open to working with you
            </div>
            <div>
              <p className="font-display text-2xl font-bold tracking-[-0.01em]">Need something built?</p>
              <ul className="mt-3 flex flex-col gap-2 text-[15px]">
                {offers.map((offer) => (
                  <li key={offer} className="flex items-start gap-2.5">
                    <HiCheck className="mt-0.5 shrink-0 text-lg text-accent" />
                    {offer}
                  </li>
                ))}
              </ul>
            </div>
            <a
              href="#contact"
              className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-accent-solid px-5 text-sm font-semibold text-white transition hover:bg-accent-hover"
            >
              Tell me about your idea
              <HiArrowRight className="transition-transform group-hover:translate-x-1" />
            </a>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-4">
              {stats.map((s) => (
                <div key={s.label} className="flex flex-col-reverse">
                  <dt className="text-xs leading-snug text-muted">{s.label}</dt>
                  <dd className="font-display text-[28px] font-bold leading-tight">{s.value}</dd>
                </div>
              ))}
            </dl>
            {newest?.url ? (
              <a
                href={newest.url}
                target="_blank"
                rel="noreferrer"
                className="group -mt-1 flex items-center justify-between gap-3 rounded-xl bg-accent-soft px-4 py-2.5 text-sm font-semibold text-accent-on-soft"
              >
                <span>
                  <span className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-muted">Just launched </span>
                  {newest.short ?? newest.name}, my group trip app
                </span>
                <HiArrowRight className="shrink-0 transition-transform group-hover:translate-x-1" />
              </a>
            ) : null}
          </aside>
        </section>

        <WorkSection />

        {/* Experience */}
        <section id="experience" className="border-y border-line bg-card">
          <div className="mx-auto flex max-w-[1200px] flex-wrap gap-12 px-6 py-[88px]">
            <div className="reveal min-w-0 flex-[1_1_280px]">
              <SectionLabel>02 / Experience</SectionLabel>
              <h2 className="mb-4 font-display text-4xl font-bold tracking-[-0.02em] sm:text-[44px]">Where I have worked</h2>
              <p className="leading-relaxed text-muted">Product teams, agencies and freelance clients, mostly remote.</p>
              <p className="mt-3 text-sm text-muted">Select a role to see what I did there.</p>
            </div>
            <div className="flex min-w-0 flex-[999_1_560px] flex-col">
              {mainJobs.map((job) => (
                <JobRow key={job.company} period={job.period} title={job.company} role={job.role} line={job.line}>
                  <Bullets items={job.bullets} />
                </JobRow>
              ))}
              {earlyJobs.length ? (
                <JobRow
                  period={earlyPeriod}
                  title={earlyJobs.map((j) => j.company).join(", ")}
                  line="Ticketing and inventory systems, WordPress themes, Shopify, HRIS and payroll"
                  last
                >
                  <div className="flex flex-col gap-5">
                    {earlyJobs.map((job) => (
                      <div key={job.company}>
                        <p className="text-sm">
                          <strong className="font-semibold">{job.company}</strong> · {job.role}{" "}
                          <span className="font-mono text-xs text-muted">({job.period})</span>
                        </p>
                        <Bullets items={job.bullets} />
                      </div>
                    ))}
                  </div>
                </JobRow>
              ) : null}
            </div>
          </div>
        </section>

        {/* Stack */}
        <section id="stack" className="mx-auto flex max-w-[1200px] flex-col gap-8 px-6 py-[88px]">
          <div className="reveal">
            <SectionLabel>03 / Stack</SectionLabel>
            <h2 className="font-display text-4xl font-bold tracking-[-0.02em] sm:text-[44px]">Tools I reach for</h2>
          </div>
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {stack.map((group, i) => (
              <div key={group.title} className="reveal border-t-2 border-ink pt-4" style={{ animationDelay: `${i * 50}ms` }}>
                <h3 className="mb-3 font-semibold">{group.title}</h3>
                <p className="text-[15px] leading-[1.9] text-muted">{group.items.join(" · ")}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Contact */}
      <footer id="contact" className="bg-band text-white">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-end justify-between gap-10 px-6 py-24">
          <div className="reveal min-w-0 flex-[999_1_520px]">
            <SectionLabel className="text-band-accent">04 / Contact</SectionLabel>
            <h2 className="font-display text-[clamp(36px,5vw,60px)] font-bold leading-[1.05] tracking-[-0.02em]">
              Have a portal, dashboard or internal tool to build?
            </h2>
            <a href={`mailto:${links.email}`} className="mt-5 inline-block text-lg text-band-muted transition-colors hover:text-white">
              {links.email}
            </a>
          </div>
          <div className="reveal flex flex-[1_1_260px] flex-col gap-3">
            <a
              href={`mailto:${links.email}`}
              className="flex min-h-[52px] items-center justify-center rounded-xl bg-accent-solid font-semibold text-white transition hover:bg-accent-hover"
            >
              Email me
            </a>
            {[
              ["LinkedIn", links.linkedin],
              ["GitHub", links.github],
            ].map(([label, href]) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-[52px] items-center justify-center rounded-xl border border-[#3a4459] font-semibold text-white transition hover:border-white/60"
              >
                {label}
              </a>
            ))}
          </div>
        </div>
        <div className="mx-auto flex max-w-[1200px] flex-wrap justify-between gap-3 border-t border-band-line px-6 py-6 text-[13px] text-band-muted">
          <span>© 2026 Jan Brian Villamayor</span>
          <span>Built with Next.js, Tailwind CSS and Framer Motion</span>
        </div>
      </footer>
    </div>
  );
}

function JobRow({
  period,
  title,
  role,
  line,
  last = false,
  children,
}: {
  period: string;
  title: string;
  role?: string;
  line: string;
  last?: boolean;
  children: React.ReactNode;
}) {
  return (
    <details className={`reveal group ${last ? "" : "border-b border-line-soft"}`}>
      <summary className="flex cursor-pointer list-none gap-x-6 gap-y-1 py-[18px] max-sm:flex-wrap [&::-webkit-details-marker]:hidden">
        <span className="w-[130px] shrink-0 pt-0.5 font-mono text-[13px] text-muted">{period}</span>
        <span className="min-w-0 flex-1">
          <strong className="font-semibold">{title}</strong>
          {role ? <span> · {role}</span> : null}
          <span className="block text-sm text-muted">{line}</span>
        </span>
        <HiChevronDown aria-hidden className="mt-1 shrink-0 text-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="pb-5 sm:pl-[154px]">{children}</div>
    </details>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="mt-2 flex flex-col gap-1.5 text-sm leading-relaxed text-body">
      {items.map((item) => (
        <li
          key={item}
          className="relative pl-4 before:absolute before:left-0 before:top-[0.6em] before:h-1 before:w-1 before:rounded-full before:bg-accent"
        >
          {item}
        </li>
      ))}
    </ul>
  );
}
