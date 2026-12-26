import type { ComponentType } from "react";
import {
  HiOutlineAcademicCap,
  HiOutlineArchiveBox,
  HiOutlineBuildingStorefront,
  HiOutlineChartBar,
  HiOutlineChatBubbleLeftRight,
  HiOutlineCloud,
  HiOutlineCube,
  HiOutlineDocumentText,
  HiOutlineEnvelope,
  HiOutlineGlobeAlt,
  HiOutlineHeart,
  HiOutlineMapPin,
  HiOutlineShoppingCart,
  HiOutlineSparkles,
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
  /** Punchy opening line, shown above the blurb on the feature card. */
  headline?: string;
  /** The standout features: `short` lines on the feature card, full boxes at the top of the preview panel. */
  highlights?: { icon: ComponentType<{ className?: string }>; title: string; short: string; text: string }[];
  /** What the product does, listed under the summary in the preview panel. */
  features?: { title: string; text: string }[];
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
    name: "KwitsMates: Group Trips & Bill Splitting",
    short: "KwitsMates",
    icon: HiOutlineMapPin,
    eyebrow: "My app · Just launched",
    tier: "feature",
    categories: ["portals", "integrations"],
    company: "My own product",
    url: "https://kwitsmates.com/",
    cta: "Start a trip, no account needed",
    images: m("kwitsmates", 5),
    headline: "400 unread messages. Who paid for the tacos?",
    blurb:
      "Every trip ends this way, so I built the app that fixes it: everything your group trip needs, in one place.",
    summary:
      "One app instead of a group chat, a spreadsheet and an awkward talk about money. I designed, built and launched it solo, from first line of code to live website in under a week.",
    highlights: [
      {
        icon: HiOutlineDocumentText,
        title: "Nobody reads the itinerary. AI does.",
        short: "Upload an itinerary, get a day-by-day trip",
        text: "Upload a PDF, Word, Excel or HTML file, or just photos. AI finds the days, times and places and builds the whole trip. You check it before anything is saved.",
      },
      {
        icon: HiOutlineEnvelope,
        title: "Booked a flight? Just forward the email.",
        short: "Forward a booking email, get your tickets",
        text: "Everyone gets their own KwitsMates address. Forward a booking and AI pulls out the time, place, price and tickets. One PDF with tickets for the whole group is split into one for each person.",
      },
    ],
    features: [
      { title: "Shared itinerary", text: "Plans for each day with times, places, notes and costs. Hold one to move it, or tap for directions." },
      { title: "Tickets and passes", text: "Boarding passes, tickets and hotel bookings in one place, one for each friend. They open without signal." },
      { title: "Bill splitting", text: "33 currencies with the rate of that day. Split equally or your own way, even when several people paid." },
      { title: "Who owes who", text: "Shows who pays whom with as few payments as possible, and friends tick it off when it's paid." },
      { title: "Spending breakdown", text: "Totals per person, category, country and day, plus a moving map of who pays whom." },
      { title: "Friends and live updates", text: "Invite by link, code or QR. Changes and notifications reach everyone on the trip." },
      { title: "Works offline", text: "Changes save on the phone first, then sync once there's signal." },
      { title: "Stampbook", text: "Stand at a famous place and collect its stamp, with 2,900+ places in 198 countries." },
      { title: "Share your trip", text: "Turn a trip into a poster, stamp, photo or route map. It never shows money or names." },
      { title: "Traveler ID", text: "Your trips, countries and stamps on one card, with ten ranks from Couch Potato up." },
      { title: "Web and Android", text: "One codebase for both, plus home screen widgets on Android. iOS soon." },
    ],
    tags: ["React Native", "Expo", "TypeScript", "Supabase", "Cloudflare", "AI", "Offline-first"],
  },
  {
    name: "ShidoHR: HR & Payroll System",
    short: "ShidoHR",
    icon: HiOutlineCloud,
    eyebrow: "My SaaS · Building now",
    tier: "feature",
    categories: ["portals"],
    company: "My SaaS product",
    url: "https://shidohr.com/",
    images: m("shidohr", 1),
    blurb:
      "The SaaS I'm building: HR and payroll for growing businesses, with employee records, leave, time records, payroll and payslips, and Philippine statutory deductions built in.",
    summary:
      "ShidoHR is the SaaS product I'm building: an HR and payroll platform for growing businesses. It covers employee records, schedules and leave, daily time records, payroll and payslips, with SSS, PhilHealth, Pag-IBIG, and withholding tax built in, plus a guided setup tour. It runs on a Laravel API with a React and TypeScript front end on PostgreSQL, and I'm building it end to end, from the database and API to the UI and deployment.",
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
    name: "BlkOwnedShops",
    icon: HiOutlineMapPin,
    eyebrow: "Team project · Site demo",
    tier: "card",
    categories: ["portals"],
    url: "/projects/blackownedshop/index.html",
    cta: "Open site demo",
    images: m("blackownedshop", 4),
    blurb: "Directory of Black owned businesses with live search and a map. I built most of it in Laravel and React.",
    summary:
      "A directory that helps people find Black owned businesses near them (2020). It was a small team project and I wrote most of the code: the React search that updates the list and the map together, business pages with photos, hours, location and reviews, the trending slider, receipt uploads that count toward a community goal, and the login and sign up screens, all on a Laravel back end. The original site is offline, so this demo is a static copy of the public pages with made-up businesses. Search, filters, maps and forms work in your browser, and nothing you type is sent anywhere.",
    tags: ["Full stack", "Laravel", "React", "MySQL", "Maps", "Business directory"],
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
    name: "HERmones",
    icon: HiOutlineSparkles,
    eyebrow: "MindNation · Freelance",
    tier: "card",
    categories: ["portals"],
    company: "MindNation (Freelance)",
    url: "/projects/hermones/index.html",
    cta: "Open UI demo",
    images: m("hermones", 5),
    blurb: "Women's hormone app forked from MindNation, with a retro comic look. I converted the Figma screens into UI.",
    summary:
      "A women's hormone and menopause app with a bold retro comic style, forked from MindNation. My part was the UI: I converted the Figma screens into working pages. The demo is a static copy of six of those pages: home, what's inside the app, FAQs, the facts behind it, the HERd community and the founder's story. The site is live at hermones.com.",
    tags: ["UI", "Figma to UI", "Laravel", "Women's health", "Responsive"],
  },
  {
    name: "HeyBlu",
    icon: HiOutlineChatBubbleLeftRight,
    eyebrow: "MindNation · Freelance",
    tier: "card",
    categories: ["portals"],
    company: "MindNation (Freelance)",
    url: "/projects/heyblu/index.html",
    cta: "Open UI demo",
    images: m("heyblu", 5),
    blurb: "Support app forked from MindNation: press a button and talk to a trained listener for eight minutes. I converted the Figma screens into UI.",
    summary:
      "An app for people who need someone to talk to: an eight-minute call with a trained listener. It is a fork of MindNation, on the same Laravel code. My part was the UI: I converted the Figma screens into working pages. The demo is a static copy of the 2025 homepage and FAQ, with bright illustrated sections and a pop-up that leads to the app stores. The live site at heyblu.co has since been redesigned.",
    tags: ["UI", "Figma to UI", "Laravel", "Mental health", "Responsive"],
  },
  {
    name: "Coursebank Open edX Theme",
    short: "Coursebank",
    icon: HiOutlineAcademicCap,
    eyebrow: "Coursebank.ph · UI demo",
    tier: "card",
    categories: ["cms"],
    company: "Coursebank.ph (Freelance)",
    url: "/projects/coursebank/index.html",
    cta: "Open UI demo",
    images: m("coursebank", 4),
    blurb: "Pixel-perfect theme for an online learning platform, built from mockup designs on Open edX.",
    summary:
      "Front-end work for Coursebank.ph, an online learning platform (2023 to 2024). I built a pixel-perfect Coursebank theme from the designer's mockups, then applied and customized it on the Open edX platform, working with the designers and developers to keep the UI consistent across the site. This demo is the HTML version of the theme: 18 pages, from the home page and course catalog to the lesson view and sign up. The courses and reviews are sample data, and the forms don't send anything.",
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
    name: "Restaurant POS and Inventory System",
    short: "Restaurant POS",
    icon: HiOutlineShoppingCart,
    eyebrow: "Solo project · Working demo",
    tier: "card",
    categories: ["portals"],
    url: "/projects/webpos/pos.html",
    cta: "Open POS demo",
    images: m("webpos", 5),
    blurb: "Point of sale for a restaurant, where every sale takes its ingredients out of stock. Built solo.",
    summary:
      "A web point of sale with ingredient inventory for a restaurant, built solo on CodeIgniter and MySQL (2017). Cashiers search or scan an item, split the payment between cash, check, card and charge, and print the receipt. Each menu item has a recipe, so a sale deducts its ingredients, and stock cards, receiving, issuance and adjustments keep the count right. It also covers X and Z readings, end of batch, VAT, discounts and role-based access. The demo runs in your browser on a made-up restaurant: try a sale, then check the stock card. Your sales stay until you close the tab, and other changes are not saved.",
    tags: ["Full stack", "PHP", "CodeIgniter", "MySQL", "jQuery", "POS", "Inventory"],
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
    name: "Ticketing Management System",
    short: "Ticketing System",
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
      "Custom ticket tracking system for a fuel retailer, built from requirements gathered with the business owner, end users, and management. The demo runs the original Laravel ticketing app in the browser on fictional data, with no sign-in. A guided walkthrough follows one ticket from the station that files it, to the admin who assigns it, to the HQ team that answers in a live thread, and on to closing it and the audit trail. Dashboards, reports with PDF and Excel export, branches, and user management all work too.",
    tags: ["Full stack", "Laravel", "Real-time", "Internal tools"],
  },
  {
    name: "Inventory Management System",
    short: "Inventory System",
    icon: HiOutlineArchiveBox,
    eyebrow: "KKK Turbo · App demo",
    tier: "card",
    categories: ["portals"],
    company: "KKK Turbo (Freelance)",
    url: "/projects/kkk-inventory/dashboard",
    cta: "Open app demo",
    images: m("kkk-inventory", 5),
    blurb: "Purchase orders, stock, and cost reports for a group of fuel stations. Two-person freelance project.",
    summary:
      "Inventory system for the same fuel retailer, built in Laravel by a teammate and me. Stations request stock, the owner approves, deliveries are checked in with photos, and stock is issued or moved between stations. I built the dashboard, the expense and inventory reports (per station, per company, and for the whole group), the audit trail, the printed purchase order and issuance forms, and the supplier, category, unit, and employee pages. The demo runs the original app in the browser on five months of made-up data, with no sign-in. A guided walkthrough follows one order from the request to the report that shows its cost.",
    tags: ["Full stack", "Laravel", "Reports", "Audit trail", "Internal tools"],
  },
  {
    name: "Gerona Marketplace",
    icon: HiOutlineBuildingStorefront,
    eyebrow: "Freelance · App demo",
    tier: "card",
    categories: ["portals"],
    company: "Freelance",
    url: "/projects/gerona-marketplace/Index",
    cta: "Open app demo",
    images: m("gerona-marketplace", 5),
    blurb: "Online wet market for a town in Tarlac: meat, fish, and vegetables by the kilo, from several sellers. Freelance.",
    summary:
      "Online market for the town of Gerona, Tarlac. I built it as a freelance developer, in CodeIgniter and MySQL on a ready-made Bootstrap theme. Customers search by product or shop, buy by the kilo, reserve items, and pay cash on delivery. Sellers manage their own products and ship their own orders. The admin approves new accounts and edits the categories and homepage slides. The demo runs the original pages in the browser with made-up shops and orders. Place an order as a customer, then switch to the seller to ship it.",
    tags: ["CodeIgniter", "PHP", "MySQL", "jQuery", "E-commerce"],
  },
  {
    name: "Monique Ong Website",
    short: "Monique Ong",
    icon: SiWordpress,
    eyebrow: "MindNation · Freelance",
    tier: "card",
    categories: ["cms"],
    company: "MindNation (Freelance)",
    url: "/projects/monique-ong/index.html",
    cta: "Open site demo",
    images: m("monique-ong", 4),
    blurb: "Personal brand site for a speaker and mental health advocate, built with WordPress and Elementor.",
    summary:
      "Personal brand website for Monique Ong, a speaker and mental health advocate, built with WordPress and Elementor. It covers her story, speaking, workshops and masterclasses, a blog, a quiz and a free guide. The live site has since been redesigned. This is a static copy of the 2023 version I built, with plain blocks where a few photos are no longer available.",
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
    name: "Survey Inspector",
    icon: SiWordpress,
    eyebrow: "The Marketing Group · Site demo",
    tier: "card",
    categories: ["cms"],
    company: "The Marketing Group",
    url: "/projects/survey-inspector/index.html",
    cta: "Open site demo",
    images: m("survey-inspector", 3),
    blurb: "Review site with a detective for a mascot. I built its WordPress theme from scratch.",
    summary:
      "A home for survey site reviews, fronted by a detective with a magnifying glass. I built the custom WordPress theme from scratch with Bootstrap and SCSS: article cards, category pages, menu tabs that scroll on small screens, and its own Top Reviews sidebar widget. The demo is a static copy of the site on sample articles.",
    tags: ["WordPress", "Custom theme", "PHP", "Bootstrap", "SCSS", "Responsive"],
  },
  {
    name: "J&J Holistic Nutritional Therapy",
    short: "J&J Holistic",
    icon: SiWordpress,
    eyebrow: "Freelance · Site demo",
    tier: "card",
    categories: ["cms"],
    company: "Freelance",
    url: "/projects/jjholistic/index.html",
    cta: "Open site demo",
    images: m("jjholistic", 5),
    blurb: "Nutrition clinic site with separate adults and kids sections and eight online intake forms. I took it from Figma to HTML to WordPress.",
    summary:
      "Website for a holistic nutrition clinic (2022). I worked on it as a freelance full-stack developer: I turned the Figma design into HTML and deployed it to WordPress as a custom theme. It has separate front pages for adults and kids, service and blog pages, and eight online forms, from booking and consent to a long pediatric assessment. The original site is offline, so the demo shows the theme with sample services, articles and contact details. Staff and patient stories are left out, and the forms don't send anything.",
    tags: ["WordPress", "Figma to HTML", "Custom theme", "PHP", "ACF", "Bootstrap", "SCSS", "Healthcare"],
  },
  {
    name: "Zivon Tech",
    icon: SiWordpress,
    eyebrow: "Freelance · Site demo",
    tier: "card",
    categories: ["cms"],
    company: "Freelance",
    url: "/projects/zivontech/index.html",
    cta: "Open site demo",
    images: m("zivontech", 5),
    blurb: "Company site for a Singapore IT consultancy, with its services, a referral program and a contact form. I worked on it in Elementor.",
    summary:
      "WordPress and Elementor site for Zivon Tech, an IT consultancy in Singapore (January 2023). My part was the Elementor work, as a freelancer. The site is set up on the Techbiz theme with a child theme, an animated banner, a page of services, a referral program page that explains the rewards step by step, and a contact form. The demo is a static copy from that time, with sample contact details; the project pages were still placeholders. The company's current website is a newer one.",
    tags: ["WordPress", "Elementor", "Child theme", "LayerSlider", "Contact Form 7"],
  },
  {
    name: "MyBeeHive",
    icon: HiOutlineShoppingCart,
    eyebrow: "Freelance · Page demo",
    tier: "card",
    categories: ["cms"],
    company: "Freelance",
    url: "/projects/beehive/index.html",
    cta: "Open page demo",
    images: m("beehive", 3),
    blurb: "Homepage for a beekeeping supply store, taken from Figma to HTML to WordPress.",
    summary:
      "Website for a store that sells beekeeping supplies (2020). I worked on it as a freelance full-stack developer: I turned the Figma design into HTML and deployed it to WordPress. The demo shows the HTML homepage: category menu, photo slider, special offer with a stock bar, and product grids, built with Bootstrap 4, SCSS and Gulp. It uses sample products, and search and the cart are not connected. The phone layout was added for this demo.",
    tags: ["Figma to HTML", "WordPress", "HTML/CSS", "Bootstrap", "SCSS", "E-commerce"],
  },
  {
    name: "Times New Roman Magazine",
    short: "TNR",
    icon: SiWordpress,
    eyebrow: "QADWorks · Site demo",
    tier: "card",
    categories: ["cms"],
    company: "QADWorks",
    url: "/projects/tnr/index.html",
    cta: "Open site demo",
    images: m("tnr", 5),
    blurb: "Black-and-white online magazine, taken from Figma to HTML to deployment.",
    summary:
      "An online magazine (2023) with a newspaper look, on WordPress and Elementor. I worked on it at QADWorks, from the Figma design to HTML to deployment. The demo is a rebuild based on the site's original logo and styles, so the layout is close to it but not an exact copy. It has a homepage, article and writer pages, and an article list with search and filters. All articles, writers and images are sample content made for the demo.",
    tags: ["Figma to HTML", "WordPress", "Elementor", "Magazine", "Responsive"],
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
    line: "AI assistant for CRM data, customer portal, Dynamics 365 and SharePoint integrations",
    bullets: [
      "Started and led an AI assistant for Microsoft Dynamics 365 CRM that later became a team project, using an MCP server for CRM tool calls, MarkItDown to convert documents for RAG, Qdrant vector search, and self-hosted LLMs (Ollama).",
      "Added Azure Key Vault and a build-and-test pipeline to the assistant, and worked on its AI document review feature.",
      "Built the John Foord Customer Portal from the ground up in Laravel, React, and TypeScript, with two-factor login, Dynamics 365 CRM sync, and Google Maps: cp.johnfoord.com.",
      "Lead contributor on an internal operations app (React, .NET 8, Azure SQL) connected to Dynamics 365 CRM and SharePoint.",
      "Built an AI web crawler (.NET) that searches the web and extracts structured records with self-hosted LLMs.",
      "Built Selenium scrapers for economic index data (CPI and PPI) and React apps that chart it inside SharePoint.",
      "Migrated the company website (johnfoord.com) from Vodien hosting to Azure, and now maintain it.",
      "Set up Microsoft sign-in (Azure MSAL) and Azure DevOps build and deployment pipelines.",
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
      "Turned the Figma designs for TNR into a WordPress editorial blog and deployed it.",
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
      "Converted the Figma screens into UI for HERmones, a women's hormone and menopause app forked from MindNation (hermones.com).",
      "Converted the Figma screens into UI for HeyBlu, a mental well-being app also forked from MindNation.",
    ],
  },
  {
    company: "Freelance",
    role: "Full Stack Developer",
    period: "2018 – now",
    line: "SelectStart, Coursebank, Respawnify, Energetic Smile, SACA Technologies, IronOrbit and more client sites",
    bullets: [
      "SelectStart: Worked on a gaming and e-sports platform with a creator marketplace, using Laravel and React (selectstart.gg).",
      "Coursebank: Built a pixel-perfect theme from mockup designs and customized it on the Open edX learning platform (2023 - 2024).",
      "Respawnify: Built a custom WordPress theme for a video game marketing and merch agency with Tailwind CSS, ACF, and Contact Form 7.",
      "Energetic Smile: Turned the designer's mockups into a responsive WordPress website for a dental practice and launched it (energeticsmile.com).",
      "SACA Technologies: Built the UI for a managed IT company's website, turning the designer's designs into responsive pages.",
      "IronOrbit: Hand-coded the designer's Figma and PDF designs into responsive pages for a cloud desktop provider.",
      "Anti-Human Trafficking Intelligence Initiative: Built a nonprofit's custom WordPress theme with Roots Sage and ACF.",
      "MyBeeHive: Turned the Figma designs into HTML for a beekeeping supplies store and deployed it to WordPress.",
      "J&J Holistic: Turned the Figma designs into a custom WordPress theme for a nutritional therapy practice and deployed it.",
      "Zivon Tech: Built a technology company's WordPress website with Elementor.",
    ],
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
      "Built the custom WordPress theme for Survey Inspector, a survey site review website.",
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
    items: ["JavaScript", "TypeScript", "React", "React Native", "Next.js", "Vue.js", "Redux", "Zustand", "HTML5", "CSS3", "Tailwind CSS", "Bootstrap", "Ant Design"],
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
      "Antigravity",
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
  { label: "Healthcare", projects: ["Hospital Management System", "Energetic Smile", "HERmones", "J&J Holistic Nutritional Therapy"] },
  { label: "Mental health", projects: ["MindNation Web App", "HeyBlu"] },
  { label: "HR & payroll", projects: ["ShidoHR: HR & Payroll System"] },
  { label: "Schools", projects: ["Breeze", "Coursebank Open edX Theme"] },
  { label: "Gaming", projects: ["SelectStart", "Respawnify"] },
  { label: "E-commerce", projects: ["Gerona Marketplace", "Inevitably Homegrown", "MyBeeHive"] },
  { label: "Ticketing", projects: ["Ticketing Management System"] },
  { label: "Booking", projects: ["MindNation Web App", "SelectStart"] },
  { label: "Inventory", projects: ["Inventory Management System", "Restaurant POS and Inventory System"] },
  { label: "POS", projects: ["Restaurant POS and Inventory System"] },
  { label: "Event management", projects: ["Breeze", "SelectStart"] },
  { label: "IoT", projects: ["Duke Connected Equipment Platform"] },
  { label: "Mobile chat", projects: ["Banter App"] },
  {
    label: "Marketing websites",
    projects: ["IronOrbit Website", "SACA Technologies Website", "Energetic Smile", "Respawnify", "Doventry", "Monique Ong Website", "Zivon Tech", "J&J Holistic Nutritional Therapy"],
  },
  {
    label: "WordPress",
    projects: ["Respawnify", "Anti-Human Trafficking Intelligence Initiative", "Energetic Smile", "Monique Ong Website", "Doventry", "Survey Inspector", "J&J Holistic Nutritional Therapy", "Zivon Tech", "MyBeeHive", "Times New Roman Magazine"],
  },
];

/** Fired by the hero tags; WorkSection scrolls to and highlights the projects named in `detail`. */
export const SHOW_PROJECTS_EVENT = "show-projects";
