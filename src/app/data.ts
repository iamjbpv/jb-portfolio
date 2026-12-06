import type { ComponentType } from "react";
import {
  HiOutlineAcademicCap,
  HiOutlineChartBar,
  HiOutlineChatBubbleLeftRight,
  HiOutlineCloud,
  HiOutlineCube,
  HiOutlineDocumentText,
  HiOutlineGlobeAlt,
  HiOutlineHeart,
  HiOutlineTicket,
  HiOutlineTruck,
} from "react-icons/hi2";
import { SiShopify, SiWordpress } from "react-icons/si";

export type Category = "portals" | "integrations" | "cms";

export const categories: { id: Category | "all"; label: string }[] = [
  { id: "all", label: "All" },
  { id: "portals", label: "Portals and dashboards" },
  { id: "integrations", label: "Integrations" },
  { id: "cms", label: "WordPress and Shopify" },
];

export type Project = {
  name: string;
  /** Short display name for cards and lists (defaults to name). */
  short?: string;
  icon: ComponentType<{ className?: string }>;
  summary: string;
  /** One line for cards and list rows. */
  blurb: string;
  /** Mono label above the title, e.g. "QADWORKS · TEAM PROJECT". */
  eyebrow: string;
  tier: "feature" | "highlight" | "card" | "list";
  categories: Category[];
  company?: string;
  tags?: string[];
  url?: string;
  cta?: string;
  /** Screenshots, first one is the card cover. */
  images?: string[];
  /** Set false for sites that refuse to load in an iframe (X-Frame-Options / CSP) or are http-only. */
  embed?: boolean;
  /** A public site that has since gone offline (no link or screenshots), as opposed to a private client system. */
  offline?: boolean;
};

const m = (slug: string, count: number) =>
  Array.from({ length: count }, (_, i) => `/projects/media/${slug}/${String(i + 1).padStart(2, "0")}.webp`);

export const projects: Project[] = [
  {
    name: "ShidoHR: HR & Payroll System",
    short: "ShidoHR",
    icon: HiOutlineCloud,
    eyebrow: "My SaaS · Building now",
    tier: "feature",
    categories: ["portals"],
    company: "My SaaS product",
    url: "https://edge.whiteplant-da54ca11.southeastasia.azurecontainerapps.io/",
    images: m("shidohr", 1),
    blurb:
      "The SaaS I'm building: HR and payroll for growing businesses, with employee records, leave, time records, payroll and payslips, and Philippine statutory deductions built in.",
    summary:
      "ShidoHR is the SaaS product I'm building: an HR and payroll platform for growing businesses. It covers employee records, schedules and leave, daily time records, payroll and payslips, with SSS, PhilHealth, Pag-IBIG, and withholding tax built in, plus a guided setup tour. It's a ground-up rebuild of an older CodeIgniter and MySQL HR and payroll system as a Laravel API with a React and TypeScript front end on PostgreSQL, and I'm building it end to end, from the database and API to the UI and deployment.",
    tags: ["SaaS", "HRIS", "Payroll", "Laravel", "React", "TypeScript", "PostgreSQL", "Azure Container Apps"],
  },
  {
    name: "Odfjell Customer Portal",
    icon: HiOutlineChartBar,
    eyebrow: "QADWorks · Private client system",
    tier: "highlight",
    categories: ["portals"],
    company: "QADWorks",
    blurb: "Team project: a portal where terminal customers track stock, movements and orders. My part was UI implementation.",
    summary:
      "Customer-facing web app where terminal customers monitor stock levels, product movements, orders, and shipments. Team project: I worked on UI implementation.",
    tags: ["UI implementation", "Team project", "Dashboards"],
  },
  {
    name: "Respawnify",
    icon: SiWordpress,
    eyebrow: "WordPress · UI demo",
    tier: "highlight",
    categories: ["cms"],
    url: "/projects/respawnify/index.html",
    cta: "Open UI demo",
    images: m("respawnify", 2),
    blurb: "Custom WordPress theme for a game marketing and merch agency, built with Tailwind CSS, ACF and Contact Form 7.",
    summary:
      "Marketing site for a video game marketing and merch agency, built as a custom WordPress theme with Tailwind CSS, ACF, and Contact Form 7. This is a static UI demo of the homepage and careers page.",
    tags: ["WordPress", "Custom theme", "Tailwind CSS", "ACF"],
  },
  {
    name: "Quantem SOF & Odfjell SOF",
    short: "Quantem and Odfjell SOF",
    icon: HiOutlineTruck,
    eyebrow: "QADWorks · Team project",
    tier: "card",
    categories: ["portals"],
    company: "QADWorks",
    blurb: "Paper forms to digital Work Packets for tanker terminals.",
    summary:
      "Replaces the paper trail of tanker cargo operations with one digital workspace per vessel. I collaborated on Work Packets, turning the terminal's paper forms and checklists into trackable digital ones, and on UI implementation.",
    tags: ["UI implementation", "Work Packets", "Maritime", "Terminal operations"],
  },
  {
    name: "John Foord Customer Portal",
    short: "John Foord Portal",
    icon: HiOutlineChartBar,
    eyebrow: "John Foord · Live",
    tier: "card",
    categories: ["portals", "integrations"],
    company: "John Foord",
    url: "https://cp.johnfoord.com/",
    images: m("john-foord-portal", 1),
    blurb: "Dynamics 365 sync, cron jobs, Google Maps.",
    summary:
      "Built from the ground up: authentication, Microsoft Dynamics 365 CRM integration and data synchronization, scheduled cron jobs, and Google Maps location pinpointing.",
    tags: ["Full stack", "Dynamics 365", "Google Maps", "Cron jobs"],
  },
  {
    name: "SelectStart",
    icon: HiOutlineGlobeAlt,
    eyebrow: "Freelance · UI demo",
    tier: "card",
    categories: ["portals"],
    company: "Freelance",
    url: "/projects/selectstart/",
    cta: "Open UI demo",
    images: m("selectstart", 4),
    blurb: "Gaming platform and creator marketplace. Freelance full stack work (Laravel + React).",
    summary:
      "Gaming and e-sports platform with a creator and influencer marketplace: community boards, topics, videos and events, creator services with bookings and reviews, teams and agencies, messaging, and a wallet. Full stack freelance development (Laravel + React). This is an interactive UI demo of the full site running on sample data.",
    tags: ["Full stack", "Laravel", "React", "Gaming", "Marketplace"],
  },
  {
    name: "Breeze",
    icon: HiOutlineAcademicCap,
    eyebrow: "QADWorks · Live",
    tier: "card",
    categories: ["portals", "integrations"],
    company: "QADWorks",
    url: "https://breeze.school/",
    images: m("breeze", 1),
    blurb: "Frontend and API integration, team project.",
    summary:
      "Student engagement platform for extracurricular tracking, event management, attendance, and soft skills development. I worked on frontend development and API integration as part of the team.",
    tags: ["Frontend", "API integration", "EdTech"],
  },
  {
    name: "Anti-Human Trafficking Intelligence Initiative",
    short: "Anti-Human Trafficking Initiative",
    icon: SiWordpress,
    eyebrow: "WordPress · Site snapshot",
    tier: "card",
    categories: ["cms"],
    url: "/projects/fmfs/index.html",
    cta: "Open site demo",
    images: m("fmfs", 3),
    blurb: "Nonprofit site on a custom Roots Sage theme with ACF and AJAX listings.",
    summary:
      "Nonprofit website built as a custom WordPress theme on Roots Sage (Blade templates, webpack), with ACF and Custom Post Type UI powering team, partner, news, media, and event content, plus AJAX \"load more\" listings and a media slider. This is a static snapshot of the full 2020 staging site.",
    tags: ["WordPress", "Custom theme", "Sage", "ACF", "AJAX"],
  },
  {
    name: "MindNation Web App",
    short: "MindNation",
    icon: HiOutlineGlobeAlt,
    eyebrow: "MindNation · Freelance",
    tier: "card",
    categories: ["portals", "integrations"],
    company: "MindNation (Freelance)",
    url: "/projects/mindnation/index.html",
    cta: "Open UI demo",
    images: m("mindnation", 3),
    blurb: "Mental health app where people book sessions with care providers. Agora video sessions, micro-break reminders, dashboards.",
    summary:
      "MindNation is a mental health app where people book sessions with mental health care providers. I added features and fixed UI bugs in the web application, integrated Agora web conferencing for live sessions, built micro-break health reminders, and created dashboard and chart components. The demo is a static copy of the public homepage with the member Microbreaks and video-session booking tools layered on top, running on sample data.",
    tags: ["Frontend", "Mental health", "Booking", "Agora", "Dashboards"],
  },
  {
    name: "Coursebank Open edX Theme",
    short: "Coursebank",
    icon: HiOutlineAcademicCap,
    eyebrow: "Coursebank.ph · Freelance",
    tier: "card",
    categories: ["cms"],
    company: "Coursebank.ph (Freelance)",
    offline: true,
    blurb: "Pixel-perfect theme for an online learning platform, built from mockup designs on Open edX.",
    summary:
      "Front-end work for Coursebank.ph, an online learning platform (2023 to 2024). I built a pixel-perfect Coursebank theme from the designer's mockups, then applied and customized it on the Open edX platform, working with the designers and developers to keep the UI consistent across the site.",
    tags: ["Frontend", "Open edX", "Theming", "Pixel-perfect UI", "EdTech"],
  },
  {
    name: "Hospital Management System",
    short: "Hospital Management",
    icon: HiOutlineHeart,
    eyebrow: "Solo project · UI demo",
    tier: "card",
    categories: ["portals"],
    url: "/projects/hospitalv3/index.html",
    cta: "Open UI demo",
    images: m("hospitalv3", 3),
    blurb: "Patient records, billing, prescriptions and printable forms for a dialysis clinic. Built solo.",
    summary:
      "Clinic management system for a nephrology and dialysis practice, built solo on CodeIgniter with AdminLTE. It covers patient records, treatments and visits, billing and prescriptions with printable forms, lab results and reports, medical abstracts and certificates, nephrologist orders, service pricing, and users with role-based access. The demo runs in the browser on made-up patients and a placeholder doctor and clinic, and changes are not saved.",
    tags: ["Full stack", "PHP", "CodeIgniter", "jQuery", "Healthcare"],
  },
  {
    name: "Trading Economics + Dynamics CRM Integration",
    short: "Trading Economics + Dynamics CRM",
    icon: HiOutlineDocumentText,
    eyebrow: "John Foord · Internal tools",
    tier: "card",
    categories: ["integrations"],
    company: "John Foord",
    blurb: "CPI and PPI extraction, SharePoint sync, Azure MSAL.",
    summary:
      "Tools that extract Trading Economics CPI and PPI data and sync Microsoft Dynamics 365 CRM with SharePoint Lists, plus a lightweight data viewer embedded in SharePoint, secured with Azure MSAL.",
    tags: ["Dynamics 365", "SharePoint", "Azure MSAL", "Integrations"],
  },
  {
    name: "Duke Connected Equipment Platform",
    short: "Duke Connected Equipment",
    icon: HiOutlineCube,
    eyebrow: "Duke Software Development Center",
    tier: "card",
    categories: ["portals"],
    company: "Duke Software Development Center",
    blurb: "Dashboard screens and BDD tests, team project.",
    summary:
      "Web dashboard for monitoring equipment status and readings from IoT devices. As part of an Agile team I built dashboard screens, connected them to REST APIs, and wrote BDD automated tests.",
    tags: ["IoT", "Dashboards", "REST APIs", "BDD"],
  },
  {
    name: "Banter App",
    icon: HiOutlineChatBubbleLeftRight,
    eyebrow: "QADWorks",
    tier: "card",
    categories: ["integrations"],
    company: "QADWorks",
    blurb: "Backend features with MQTT and SignalR.",
    summary: "Real-time chat application. I built backend features for live messaging using MQTT and SignalR.",
    tags: ["Backend", "MQTT", "SignalR", "Real-time"],
  },
  {
    name: "Ticketing and Inventory Management System",
    short: "Ticketing and Inventory",
    icon: HiOutlineTicket,
    eyebrow: "KKK Turbo · App demo",
    tier: "card",
    categories: ["portals"],
    company: "KKK Turbo (Freelance)",
    url: "/projects/kkk-ticketing/dashboard",
    cta: "Open app demo",
    images: m("kkk-ticketing", 5),
    blurb: "Station maintenance tickets: file, assign, discuss live, close, and audit. Freelance.",
    summary:
      "Custom ticket tracking and inventory management systems for a fuel retailer, built from requirements gathered with the business owner, end users, and management. The demo runs the original Laravel ticketing app in the browser on fictional data, with no sign-in. A guided walkthrough follows one ticket from the station that files it, to the admin who assigns it, to the HQ team that answers in a live thread, and on to closing it and the audit trail. Dashboards, reports with PDF and Excel export, branches, and user management all work too.",
    tags: ["Full stack", "Laravel", "Real-time", "Internal tools"],
  },
  {
    name: "Monique Ong Website",
    short: "Monique Ong",
    icon: SiWordpress,
    eyebrow: "MindNation · Freelance",
    tier: "card",
    categories: ["cms"],
    company: "MindNation (Freelance)",
    url: "https://moniqueong.com/",
    images: m("monique-ong", 1),
    blurb: "WordPress and Elementor site.",
    summary: "Personal website built with WordPress and Elementor.",
    tags: ["WordPress", "Elementor"],
  },
  {
    name: "Energetic Smile",
    icon: HiOutlineGlobeAlt,
    eyebrow: "WordPress · Live",
    tier: "card",
    categories: ["cms"],
    url: "https://energeticsmile.com/",
    images: m("energetic-smile", 1),
    blurb: "Bright, welcoming dental practice site, from the designer's mockups to a live WordPress launch.",
    summary:
      "A bright, welcoming website for Energetic Smile, a dental practice. I took the designer's mockups and brought them to life as a responsive, pixel-accurate build, then set it up on WordPress and launched it.",
    tags: ["UI", "Design to HTML", "WordPress", "Deployment", "Healthcare"],
  },
  {
    name: "IronOrbit Website",
    short: "IronOrbit",
    icon: HiOutlineCloud,
    eyebrow: "Team project · Site demo",
    tier: "card",
    categories: ["cms"],
    url: "/projects/ironorbit/index.html",
    cta: "Open site demo",
    images: m("ironorbit", 5),
    blurb: "Space-themed site for a cloud desktop provider. I hand-coded the designer's Figma and PDF designs into responsive pages.",
    summary:
      "A space-themed marketing site for IronOrbit, a cloud hosted-desktop provider (2018 to 2019). My part was the UI: I hand-coded the designer's Figma and PDF designs into responsive pages, from the rocket-launch homepage to the Orbital Atomics page for GPU-powered CAD desktops, and hunted down layout bugs across every breakpoint and browser zoom level. I also added invisible reCAPTCHA to the lead forms and built the referral program landing page as a WordPress template with ACF and Contact Form 7. The demo is a static copy of the site with tracking removed and the forms answered in the browser; the referral page is rebuilt from its template and design mockup.",
    tags: ["UI", "Figma to HTML", "HTML/CSS", "jQuery", "Responsive", "WordPress"],
  },
  {
    name: "SACA Technologies Website",
    short: "SACA Technologies",
    icon: HiOutlineGlobeAlt,
    eyebrow: "Team project · Site demo",
    tier: "card",
    categories: ["cms"],
    url: "/projects/sacatech/index.html",
    cta: "Open site demo",
    images: m("sacatech", 5),
    blurb: "Managed IT company site with a built-in job board. I turned the designer's designs into the site's UI.",
    summary:
      "The website for SACA Technologies, a managed IT company and IronOrbit's parent (2019). My part was the UI: I turned the designer's designs into responsive pages across the whole site, from the service and city pages to the blog and careers. The site also runs its own job board, where staff sign in, write postings in a WYSIWYG editor, and collect resume uploads from applicants. The demo is a static copy with tracking removed, and the job board runs in your browser on fictional postings: type any username and password to open the admin panel, and your changes show up on the public careers pages.",
    tags: ["UI", "HTML/CSS", "PHP", "MySQL", "jQuery", "Job board"],
  },
  {
    name: "Doventry",
    icon: SiWordpress,
    eyebrow: "QADWorks · Live",
    tier: "card",
    categories: ["cms"],
    company: "QADWorks",
    url: "https://doventry.com/",
    embed: false,
    images: m("doventry", 1),
    blurb: "Cinematic author and filmmaker site, from the designer's mockups to a live WordPress launch.",
    summary:
      "A moody, cinematic home for Doventry Books, an author and filmmaker's books, films and email list. I turned the designer's dark-and-gold mockups into a responsive build that keeps every detail, set it up on WordPress, and launched it.",
    tags: ["UI", "Design to HTML", "WordPress", "Deployment"],
  },
  {
    name: "Inevitably Homegrown",
    icon: SiShopify,
    eyebrow: "QADWorks · Live",
    tier: "card",
    categories: ["cms"],
    company: "QADWorks",
    url: "https://inevitablyhomegrown.com",
    embed: false,
    images: m("inevitably-homegrown", 1),
    blurb: "Shopify store from blank slate to open for business: Figma to custom theme, products stocked, launched.",
    summary:
      "I took Inevitably Homegrown's Shopify store from blank slate to open for business: turned the Figma designs into a custom theme, stocked the catalog with products, set up the store, and launched it.",
    tags: ["Shopify", "E-commerce", "Figma to HTML", "Store setup", "Launch"],
  },
];

export type Job = {
  company: string;
  role: string;
  /** Short label, e.g. "2022 – 2025". */
  period: string;
  line: string;
  bullets: string[];
  /** Earlier roles are folded into one row. */
  early?: boolean;
};

export const experience: Job[] = [
  {
    company: "Johnfoord",
    role: "Azure Application Developer",
    period: "2025 – now",
    line: "Customer portal, Dynamics 365 and SharePoint integrations, Azure MSAL",
    bullets: [
      "Developed tools to extract and display Trading Economics data, including CPI and PPI data.",
      "Built integrations between Microsoft Dynamics 365 CRM and SharePoint Lists using internal APIs.",
      "Created an internal app to make CRM and SharePoint data easier to access and modify.",
      "Built a SharePoint-embeddable interface for viewing extracted economic data.",
      "Implemented Azure MSAL authentication for secure Microsoft account login.",
      "Built the John Foord Customer Portal from the ground up, including authentication, Dynamics 365 CRM integration, CRM data sync, scheduled cron jobs, and Google Maps integration for location pinpointing.",
    ],
  },
  {
    company: "QADWorks",
    role: "Full Stack Developer",
    period: "2022 – 2025",
    line: "UI implementation on Odfjell and Quantem systems, Breeze frontend, Shopify and WordPress builds",
    bullets: [
      "Built responsive, API-connected frontend features for Odfjell and Quantem vessel cargo operations, supporting cargo activity tracking, terminal workflows, and logistics documentation from business requirements and design specifications.",
      "Worked with designers and backend developers to connect user interfaces with APIs and databases.",
      "Developed and launched Shopify and WordPress projects, including e-commerce features and client websites.",
      "Supported multiple client projects as an additional development resource, helping reduce team workload and keep project deliverables on schedule.",
    ],
  },
  {
    company: "MindNation",
    role: "Front-End Developer · Freelance",
    period: "2023 – 2025",
    line: "Features and bug fixes, Agora conferencing, micro-break reminders, dashboards",
    bullets: [
      "Added new features, improved existing screens, and fixed UI/application bugs.",
      "Integrated Agora web conferencing and built micro-break reminders.",
      "Built dashboards, charts, landing pages, and other interactive UI components.",
      "Developed a WordPress website using Elementor for moniqueong.com.",
    ],
  },
  {
    company: "Coursebank.ph",
    role: "Front-End Developer · Freelance",
    period: "2023 – 2024",
    line: "Pixel-perfect Open edX theme from mockup designs",
    bullets: [
      "Developed a pixel-perfect Coursebank theme from mockup designs.",
      "Applied and customized the Coursebank theme for the Open edX platform.",
      "Worked with designers and developers to apply UI consistently across the learning platform.",
    ],
  },
  {
    company: "Selectstart.gg",
    role: "Full Stack Developer · Freelance",
    period: "Freelance",
    line: "Gaming and e-sports platform with a creator marketplace (Laravel + React)",
    bullets: ["Worked on SelectStart, a gaming/e-sports related website: selectstart.gg."],
  },
  {
    company: "Duke Software Development Center",
    role: "Software Engineer II",
    period: "2020 – 2022",
    line: "IoT equipment dashboard, REST APIs, BDD tests in an Agile team",
    bullets: [
      "Worked on Duke Connected Equipment Platform, a dashboard used to monitor equipment data from IoT devices.",
      "Built dashboard screens for equipment status, readings, and related device information.",
      "Connected frontend screens with backend services and REST APIs.",
      "Wrote automated tests using BDD and worked in an Agile environment.",
    ],
  },
  {
    company: "KKK Turbo",
    role: "Full Stack Developer · Freelance",
    period: "2019 – 2020",
    line: "Custom ticketing and inventory systems",
    early: true,
    bullets: [
      "Gathered requirements with business owners, end users, and management.",
      "Developed a custom ticketing system for operational request tracking.",
      "Developed inventory management features for stock tracking and records.",
    ],
  },
  {
    company: "The Marketing Group",
    role: "Full Stack Developer",
    period: "2017 – 2020",
    line: "Responsive websites, custom WordPress themes, HTML email templates",
    early: true,
    bullets: [
      "Built responsive websites from design requirements and client specifications.",
      "Developed custom WordPress themes, reusable sections, and frontend styling.",
      "Created HTML email templates and handled ongoing maintenance and enhancements.",
    ],
  },
  {
    company: "Ecell Global",
    role: "Software Engineer",
    period: "2017 – 2018",
    line: "Process automation tools and Shopify theme work",
    early: true,
    bullets: [
      "Developed tools to automate manual processes.",
      "Customized Shopify themes and enhanced e-commerce store features.",
    ],
  },
  {
    company: "JDEV I.T Business Solutions",
    role: "Junior Programmer",
    period: "2016 – 2017",
    line: "Client web apps, HRIS and payroll modules",
    early: true,
    bullets: [
      "Developed web applications based on client requirements.",
      "Built HRIS modules and payroll system features for business operations.",
    ],
  },
];

export const stack: { title: string; items: string[] }[] = [
  {
    title: "Frontend",
    items: ["JavaScript", "TypeScript", "React", "Next.js", "Vue.js", "Redux", "Zustand", "HTML5", "CSS3", "Tailwind CSS", "Bootstrap", "Ant Design"],
  },
  {
    title: "Backend and APIs",
    items: ["Node.js", "Express", "PHP", "Laravel", ".NET", "REST APIs", "SignalR", "MQTT", "Pusher"],
  },
  {
    title: "Databases",
    items: ["MySQL", "PostgreSQL", "MongoDB", "Supabase"],
  },
  {
    title: "CMS, cloud and tools",
    items: [
      "WordPress",
      "Shopify",
      "Elementor",
      "Azure Services",
      "Azure Pipelines",
      "Cloudflare",
      "Git",
      "Jira",
      "Linux",
      "ChatGPT",
      "OpenCode",
      "Claude Code",
      "Cursor",
    ],
  },
];

export const links = {
  email: "janbrian.villamayor@outlook.com",
  linkedin: "https://www.linkedin.com/in/jbvillamayor/",
  github: "https://github.com/iamjbpv",
  resume: "/Jan-Brian-Villamayor-Resume-ATS.pdf",
};

/** Fields and kinds of systems I've worked on, shown as tags in the hero. Each tag lists the projects
 *  (by `name`) it scrolls to; a tag with no projects here is shown but isn't clickable. */
export const workedOn: { label: string; projects: string[] }[] = [
  { label: "Logistics", projects: ["Quantem SOF & Odfjell SOF", "Odfjell Customer Portal"] },
  { label: "Healthcare", projects: ["Hospital Management System", "Energetic Smile"] },
  { label: "Mental health", projects: ["MindNation Web App"] },
  { label: "HR & payroll", projects: ["ShidoHR: HR & Payroll System"] },
  { label: "Schools", projects: ["Breeze", "Coursebank Open edX Theme"] },
  { label: "Gaming", projects: ["SelectStart", "Respawnify"] },
  { label: "E-commerce", projects: ["Inevitably Homegrown"] },
  { label: "Ticketing", projects: ["Ticketing and Inventory Management System"] },
  { label: "Booking", projects: ["MindNation Web App", "SelectStart"] },
  { label: "Inventory", projects: ["Ticketing and Inventory Management System"] },
  { label: "POS", projects: [] },
  { label: "Event management", projects: ["Breeze", "SelectStart"] },
  { label: "IoT", projects: ["Duke Connected Equipment Platform"] },
  { label: "Mobile chat", projects: ["Banter App"] },
  {
    label: "Marketing websites",
    projects: ["IronOrbit Website", "SACA Technologies Website", "Energetic Smile", "Respawnify", "Doventry", "Monique Ong Website"],
  },
  {
    label: "WordPress",
    projects: ["Respawnify", "Anti-Human Trafficking Intelligence Initiative", "Energetic Smile", "Monique Ong Website", "Doventry"],
  },
];

/** Fired by the hero tags; WorkSection scrolls to and highlights the projects named in `detail`. */
export const SHOW_PROJECTS_EVENT = "show-projects";
