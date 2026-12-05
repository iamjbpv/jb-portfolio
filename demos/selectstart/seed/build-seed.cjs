/*
 * Builds the demo seed database for the Selectstart UI demo.
 *
 * Input : a JSON dump of the ss_v2 MySQL database (see README.md)
 * Output: src/mock/seed.json   – the in-browser database
 *         seed/images.json     – list of /images/... paths the seed references
 *         <out>/images/avatars – generated SVG avatars / group emblems
 *
 * Real *public* content (boards, tags, countries, languages, posts, board
 * descriptions, custom pages) is kept. Every user, group, service, booking,
 * chat, review and transaction is replaced by fictional demo data so no
 * personal information ends up in the published demo.
 *
 * usage: node seed/build-seed.cjs <db.json> <publicOutDir>
 */
const fs = require('fs');
const path = require('path');

const [, , dumpPath, outDir] = process.argv;
if (!dumpPath || !outDir) {
  console.error('usage: node seed/build-seed.cjs <db.json> <publicOutDir>');
  process.exit(1);
}
const src = JSON.parse(fs.readFileSync(dumpPath, 'utf8'));
const ROOT = path.resolve(__dirname, '..');

// ---------------------------------------------------------------- helpers
let seedN = 7;
const rand = () => ((seedN = (seedN * 16807) % 2147483647) - 1) / 2147483646;
const pick = (a) => a[Math.floor(rand() * a.length)];
const pickN = (a, n) => {
  const c = [...a];
  const r = [];
  while (r.length < n && c.length) r.push(c.splice(Math.floor(rand() * c.length), 1)[0]);
  return r;
};
const int = (a, b) => a + Math.floor(rand() * (b - a + 1));

// All timestamps are shifted so the newest real post lands near "now".
const NOW = new Date('2026-12-01T09:00:00Z');
const fixText = (s) =>
  typeof s === 'string'
    ? s.replace(/(\w)\?(s|t|re|ll|ve|d|m)\b/g, '$1’$2').replace(/�/g, '’').replace(/(\w) \?(\w)/g, '$1 ‘$2')
    : s;
const toIso = (d) => d.toISOString().replace(/\.\d+Z$/, '.000000Z');
const daysAgo = (n, h = 0) => toIso(new Date(NOW.getTime() - n * 864e5 - h * 36e5));
const editor = (...paragraphs) =>
  JSON.stringify({
    time: 1700000000000,
    blocks: paragraphs.map((p) =>
      typeof p === 'string' ? { type: 'paragraph', data: { text: p } } : p
    ),
    version: '2.22.1',
  });

// ---------------------------------------------------------------- real content
const DROP_TAGS = new Set([52, 62, 63]);
const DROP_BOARDS = new Set([57, 58, 67]);
const JUNK_POSTS = (p) => p.id >= 467 || p.id === 426 || String(p.title).toLowerCase().includes('test');

const keptPosts = src.posts.filter((p) => !JUNK_POSTS(p) && p.state === 'public');
const newest = Math.max(...keptPosts.map((p) => new Date(p.created_at.replace(' ', 'T') + 'Z').getTime()));
const SHIFT = NOW.getTime() - 2 * 864e5 - newest;
const shiftTs = (s) => {
  if (!s || typeof s !== 'string' || !/^\d{4}-\d\d-\d\d/.test(s)) return s;
  const hasTime = s.length > 10;
  const d = new Date((hasTime ? s.replace(' ', 'T') : s + 'T00:00:00') + 'Z');
  // never in the future (some real rows were edited long after creation)
  const out = new Date(Math.min(d.getTime() + SHIFT, NOW.getTime() - 3600e3));
  return hasTime ? toIso(out) : out.toISOString().slice(0, 10);
};
const shiftRow = (r) => {
  const o = { ...r };
  for (const k of ['created_at', 'updated_at']) if (k in o) o[k] = o[k] ? shiftTs(o[k]) : daysAgo(400);
  return o;
};

const db = {};
db.countries = src.countries.map((c) => ({ ...c }));
db.languages = src.languages.map((l) => ({ ...l }));
db.tags = src.tags.filter((t) => !DROP_TAGS.has(t.id)).map(shiftRow);
db.boards = src.boards.filter((b) => !DROP_BOARDS.has(b.id)).map((b) => shiftRow({ ...b, desc: fixText(b.desc) }));
const boardIds = new Set(db.boards.map((b) => b.id));
db.board_descriptions = src.board_descriptions.filter((r) => boardIds.has(r.board_id)).map((r) => shiftRow({ ...r, content: fixText(r.content) }));
db.board_links = src.board_links.filter((r) => boardIds.has(r.board_id)).map(shiftRow);
db.board_tabs = src.board_tabs.filter((r) => boardIds.has(r.board_id)).map(shiftRow);
db.board_tags = src.board_tags.filter((r) => boardIds.has(r.board_id) && !DROP_TAGS.has(r.tag_id));
db.menu_tabs = src.menu_tabs.map((m) => (m.name === 'home' ? { ...m, title: 'Selectstart' } : { ...m }));
db.custom_pages = src.custom_pages.slice(0, 2).map(shiftRow);
db.custom_codes = src.custom_codes.map((c) => ({ ...c, content: '' }));
db.stop_words = src.stop_words.map((s) => ({ ...s }));
db.roles = src.roles.map((r) => ({ ...r }));
db.badges = [];
db.advertisements = src.advertisements.map(shiftRow);

// ---------------------------------------------------------------- demo users
const PH = 288;
const COUNTRY_POOL = [PH, PH, PH, ...db.countries.filter((c) => ['SG', 'MY', 'ID', 'TH', 'US', 'JP', 'KR', 'AU', 'VN'].includes(c.code)).map((c) => c.id)];
const people = [
  // username, display name, gender, influencer, verified, level, bio
  ['DemoPlayer', 'Demo Player', 'male', 1, 1, 7, 'Hi! This is the demo account. Explore the marketplace, create topics, book services and chat with other players.'],
  ['selectstart_news', 'Selectstart Newsroom', null, 1, 1, 9, 'Official news desk – daily gaming news, patch notes and esports coverage.'],
  ['KaelStorm', 'Kael Navarro', 'male', 1, 1, 8, 'Mythic Glory MLBB jungler. Coaching since 2019, 300+ students ranked up.'],
  ['MikaPlays', 'Mika Santos', 'female', 1, 1, 8, 'Variety streamer – Genshin, Valorant and cozy games. Brand partnerships welcome!'],
  ['RogueByte', 'Andre Lim', 'male', 1, 0, 6, 'Valorant Immortal 3. Duo queue, aim training and VOD reviews.'],
  ['LunaVerse', 'Luna Reyes', 'female', 1, 1, 7, 'Cosplayer & content creator. Shoutouts, unboxings and event hosting.'],
  ['TitanCast', 'Marco Dela Cruz', 'male', 1, 1, 7, 'Esports shoutcaster – MPL qualifiers, community cups and charity streams.'],
  ['PixelNomad', 'Jun Tanaka', 'male', 1, 0, 5, 'Retro collector and pixel artist. I sell limited-run merch for gamers.'],
  ['VioletAce', 'Bea Villanueva', 'female', 1, 1, 6, 'PUBG Mobile conqueror, squad leader and tournament organizer.'],
  ['NightOwlGG', 'Paolo Garcia', 'male', 0, 0, 4, 'Night-shift gamer. Always looking for a chill squad.'],
  ['ZeroFrame', 'Kenji Ito', 'male', 1, 0, 6, 'Fighting game enthusiast – Tekken 8 and Street Fighter 6 lessons.'],
  ['AuroraFox', 'Sofia Cruz', 'female', 0, 0, 3, 'Casual Genshin player and lore nerd.'],
  ['BlitzKrieg', 'Daniel Ong', 'male', 1, 0, 5, 'Warzone & CoD Mobile coach. Movement, loadouts and rotations.'],
  ['MossyStone', 'Iris Mendoza', 'female', 0, 0, 2, 'Minecraft builder and redstone tinkerer.'],
  ['HexaCore', 'Ravi Kapoor', 'male', 1, 1, 7, 'PC hardware reviewer. Sponsored reviews and build guides.'],
  ['SakuraBlade', 'Yumi Park', 'female', 1, 0, 5, 'Wild Rift main – support mains unite!'],
  ['IronMango', 'Carlo Bautista', 'male', 0, 0, 3, 'Ragnarok veteran. Guild master of “Prontera Pirates”.'],
  ['EchoDrift', 'Nina Torres', 'female', 1, 0, 4, 'Apex and Valorant clips, editing services for creators.'],
  ['CobaltRush', 'Leo Fernandez', 'male', 0, 0, 2, 'New to the scene – learning MOBA fundamentals.'],
  ['StarlitSage', 'Hana Kim', 'female', 1, 1, 6, 'Honkai & Genshin theorycrafter. Account reviews and team building.'],
  ['GrimTide', 'Victor Ramos', 'male', 0, 0, 3, 'Horror game connoisseur. Dead by Daylight survivor main.'],
  ['NovaQuill', 'Clara Aquino', 'female', 1, 0, 5, 'Gaming journalist and copywriter for game studios.'],
  ['TurboTaco', 'Miguel Herrera', 'male', 0, 0, 2, 'Racing games, sim rigs and speedruns.'],
  ['ArcLight', 'Ethan Wong', 'male', 1, 1, 6, 'Team manager at Manila Wolves. DM for tryouts.'],
];
const COLORS = [
  ['#7c3aed', '#2563eb'], ['#db2777', '#f97316'], ['#059669', '#0ea5e9'], ['#dc2626', '#7c2d12'],
  ['#0891b2', '#4f46e5'], ['#ca8a04', '#dc2626'], ['#4338ca', '#9333ea'], ['#16a34a', '#65a30d'],
];
const avatarDir = path.join(outDir, 'images', 'avatars');
fs.mkdirSync(avatarDir, { recursive: true });
const avatarSvg = (label, i, shape = 'circle') => {
  const [a, b] = COLORS[i % COLORS.length];
  const initials = label.replace(/[^A-Za-z0-9 ]/g, ' ').trim().split(/\s+|(?=[A-Z])/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  const bg = shape === 'shield'
    ? `<path d="M128 12 L232 52 V124 C232 186 186 230 128 246 C70 230 24 186 24 124 V52 Z" fill="url(#g)"/>`
    : `<rect width="256" height="256" fill="url(#g)"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>${shape === 'shield' ? '<rect width="256" height="256" fill="#0f172a"/>' : ''}${bg}<text x="128" y="${shape === 'shield' ? 150 : 146}" font-family="Segoe UI, Arial, sans-serif" font-size="${shape === 'shield' ? 84 : 96}" font-weight="700" fill="#fff" text-anchor="middle">${initials}</text></svg>`;
};

db.users = [];
db.user_details = [];
db.user_infos = [];
db.user_socials = [];
db.user_descriptions = [];
db.user_galleries = [];
db.user_languages = [];
db.user_days = [];
db.user_times = [];
db.user_notifs = [];
db.user_roles = [];
db.user_follows = [];
db.wallets = [];
db.transactions = [];
const boardImgs = db.boards.filter((b) => b.type === 'game').map((b) => b.bg).filter(Boolean);
people.forEach(([username, fname, gender, inf, ver, level, bio], i) => {
  const id = i + 1;
  fs.writeFileSync(path.join(avatarDir, `user-${id}.svg`), avatarSvg(fname, i));
  const created = daysAgo(900 - i * 20);
  db.users.push({ id, username, email: `${username.toLowerCase()}@demo.selectstart.gg`, password: 'demo1234', email_verified_at: created, state: null, remember_token: null, deleted_at: null, created_at: created, updated_at: daysAgo(i) });
  db.user_details.push({ user_id: id, is_influencer: inf, is_verified: ver, type: null, photo: `/images/avatars/user-${id}.svg`, badge_id: null, group_id: null, level, created_at: created, updated_at: daysAgo(i) });
  db.user_infos.push({ user_id: id, f_name: fname, bdate: `199${i % 10}-0${(i % 9) + 1}-1${i % 9}`, desc: bio, gender, country_id: i < 2 ? PH : pick(COUNTRY_POOL), display_email: inf ? 1 : 0, contact_number: null, public_email_address: inf ? `${username.toLowerCase()}@demo.selectstart.gg` : null, created_at: created, updated_at: daysAgo(i) });
  const h = username.toLowerCase();
  db.user_socials.push({ user_id: id, facebook: inf ? `https://facebook.com/${h}` : null, twitter: inf ? `https://twitter.com/${h}` : null, youtube: inf && i % 2 ? `https://youtube.com/@${h}` : null, twitch: inf ? `https://twitch.tv/${h}` : null, tiktok: inf && i % 3 === 0 ? `https://tiktok.com/@${h}` : null, instagram: inf ? `https://instagram.com/${h}` : null, discord_server: i % 2 ? 'https://discord.gg/selectstart' : null, discord_id: `${username}#${1000 + i * 37}`, website: null, created_at: created, updated_at: created });
  db.user_descriptions.push({ user_id: id, content: editor(bio, inf ? 'Open for collaborations – send me a message or book one of my services below.' : 'Add me in game and let’s play!'), state: 'public', created_at: created, updated_at: created });
  if (inf) {
    pickN(boardImgs, 3).forEach((src2, k) => db.user_galleries.push({ id: db.user_galleries.length + 1, user_id: id, src: src2, is_cover: k === 0 ? 1 : 0, created_at: created, updated_at: created }));
  }
  db.user_languages.push({ user_id: id, language_id: 41 });
  if (i % 3 === 0) db.user_languages.push({ user_id: id, language_id: 152 });
  db.user_days.push({ user_id: id, sunday: 1, monday: 1, tuesday: i % 2, wednesday: 1, thursday: i % 2 ? 0 : 1, friday: 1, saturday: 1, created_at: created, updated_at: created });
  db.user_times.push({ id: db.user_times.length + 1, user_id: id, start: '18:00:00', end: '23:00:00', created_at: created, updated_at: created });
  db.user_notifs.push({ user_id: id, email_update: 1, email_summary: 1, email_messages: 1, push_notif: 1, created_at: created, updated_at: created });
  { const bal = id === 1 ? 250 : int(0, 900); db.wallets.push({ id, user_id: id, freezed: 0, available: bal, total: bal, created_at: created, updated_at: created }); }
});
// languages table may not have English at 41 – fall back to the real ids
const eng = db.languages.find((l) => /^english$/i.test(l.name));
const fil = db.languages.find((l) => /filipino|tagalog/i.test(l.name));
db.user_languages = db.user_languages.map((ul) => ({ user_id: ul.user_id, language_id: ul.language_id === 41 ? (eng ? eng.id : 1) : fil ? fil.id : 2 }));
db.user_roles.push({ user_id: 1, role_id: 2 }); // demo user is a moderator so moderator tools are visible
db.user_roles.push({ user_id: 2, role_id: 1 });
const USERS = db.users.map((u) => u.id);
const CREATORS = db.user_details.filter((d) => d.is_influencer).map((d) => d.user_id);
const others = (n, exclude = []) => pickN(USERS.filter((u) => u !== 1 && !exclude.includes(u)), n);
others(9).forEach((p) => db.user_follows.push({ user_id: 1, profile_id: p, notify: 1, feed: 1 }));
others(12).forEach((u) => db.user_follows.push({ user_id: u, profile_id: 1, notify: 1, feed: 1 }));
CREATORS.forEach((c) => others(int(2, 8), [c]).forEach((u) => db.user_follows.push({ user_id: u, profile_id: c, notify: 1, feed: 1 })));

// ---------------------------------------------------------------- posts (real content, demo authors)
const authorFor = (p) => (p.user_id === 39 || p.user_id === 9 ? 2 : pick(USERS.slice(2)));
const postIds = new Set(keptPosts.map((p) => p.id));
db.posts = keptPosts.map((p) => {
  const o = shiftRow({ ...p, title: fixText(String(p.title)), user_id: authorFor(p) });
  if (o.date) o.date = shiftTs(o.date);
  o.group_id = null;
  return o;
});
// make sure the demo user owns a few posts and the event dates look upcoming
db.posts.filter((p) => p.type === 'topic').slice(-6).forEach((p) => (p.user_id = 1));
db.posts.filter((p) => p.type === 'event').forEach((p, i) => {
  p.date = toIso(new Date(NOW.getTime() + (i - 6) * 9 * 864e5)).slice(0, 10);
});
const lfgSeeds = [
  ['LF2M Mythic push tonight – need roam + gold lane', 9, 'Looking for 2 chill but serious players for Mythic grind tonight 9PM GMT+8. Mic required.'],
  ['Valorant 5-stack for Premier – Ascendant+', 29, 'Our Premier team needs a controller main. Practice Tue/Thu 8-11PM.'],
  ['Genshin co-op: weekly bosses & domains', 19, 'AR 55+, happy to help newer players with weekly bosses. Add me!'],
  ['PUBG Mobile squad for scrims', 12, 'Conqueror lobby scrims every weekend, need an IGL.'],
];
lfgSeeds.forEach(([title, tag, body], i) => {
  const id = 1000 + i;
  db.posts.push({ id, user_id: [9, 5, 12, 10][i], title, type: 'lfg', desc: null, img1: null, img2: null, rating: null, url_id: null, date: null, venue: null, url: null, country_id: PH, group_id: null, is_featured: 0, is_promoted: 0, state: 'public', created_at: daysAgo(i + 1, 3), updated_at: daysAgo(i + 1, 3), image: null });
  postIds.add(id);
  src.post_tags.push({ post_id: id, tag_id: tag });
  src.post_descriptions.push({ post_id: id, content: editor(body), state: 'public', created_at: null, updated_at: null });
});
const reviewSeeds = [
  ['Genshin Impact is still the best-looking open world on mobile', 19, 5, 'Gorgeous world, generous events and the exploration never gets old. Gacha rates can sting, but you can clear everything F2P.'],
  ['Wild Rift: perfect MOBA for short sessions', 32, 4, 'Matches are 15–18 minutes and the controls feel great. Ranked matchmaking could be better.'],
  ['Valorant – tactical shooter done right', 29, 4, 'Crisp gunplay and great agent design. Smurfs are a problem in lower ranks.'],
];
reviewSeeds.forEach(([title, tag, rating, body], i) => {
  const id = 1100 + i;
  db.posts.push({ id, user_id: [3, 15, 4][i], title, type: 'review', desc: null, img1: null, img2: null, rating, url_id: null, date: null, venue: null, url: null, country_id: PH, group_id: null, is_featured: i === 0 ? 1 : 0, is_promoted: 0, state: 'public', created_at: daysAgo(i * 3 + 2), updated_at: daysAgo(i * 3 + 2), image: null });
  postIds.add(id);
  src.post_tags.push({ post_id: id, tag_id: tag });
  src.post_descriptions.push({ post_id: id, content: editor(body), state: 'public', created_at: null, updated_at: null });
});
db.post_tags = src.post_tags.filter((r) => postIds.has(r.post_id) && !DROP_TAGS.has(r.tag_id));
const limitImages = (content) => {
  // keep at most two images per article to keep the demo light
  try {
    const j = JSON.parse(content);
    let n = 0;
    j.blocks = (j.blocks || []).filter((b) => b.type !== 'image' || ++n <= 2);
    return JSON.stringify(j);
  } catch (e) {
    return content;
  }
};
db.post_descriptions = src.post_descriptions.filter((r) => postIds.has(r.post_id)).map((r) => shiftRow({ ...r, content: limitImages(fixText(r.content)) }));
db.post_times = src.post_times.filter((r) => postIds.has(r.post_id)).map(shiftRow);
db.post_days = [];
// events get a start time, LFG posts an availability window + days (the real data has none)
db.posts.filter((p) => p.type === 'event' && !db.post_times.some((t) => t.post_id === p.id)).forEach((p, i) =>
  db.post_times.push({ id: db.post_times.length + 100, post_id: p.id, start: ['10:00:00', '14:00:00', '19:00:00', '20:30:00'][i % 4], end: null, created_at: p.created_at, updated_at: p.created_at }));
db.posts.filter((p) => p.type === 'lfg').forEach((p, i) => {
  db.post_times.push({ id: db.post_times.length + 100, post_id: p.id, start: ['20:00:00', '18:00:00', '21:00:00', '13:00:00'][i % 4], end: ['23:00:00', '22:00:00', '01:00:00', '17:00:00'][i % 4], created_at: p.created_at, updated_at: p.created_at });
  db.post_days.push({ post_id: p.id, sunday: 1, monday: i % 2, tuesday: 1, wednesday: i % 2 ? 0 : 1, thursday: 1, friday: 1, saturday: 1, created_at: p.created_at, updated_at: p.created_at });
});
db.post_upvotes = [];
db.posts.forEach((p) => others(int(0, 9)).forEach((u) => db.post_upvotes.push({ post_id: p.id, user_id: u })));
const COMMENTS = [
  'This is huge news, can’t wait to try it!', 'Anyone want to squad up for this event?', 'Finally! Been waiting for this update for months.',
  'Great write-up, thanks for sharing.', 'Hope they fix matchmaking with this patch.', 'The rewards look really good this time.',
  'Who else is grinding this weekend?', 'Saving my gems for this banner 👀', 'Big W for the community.', 'Is this available in SEA servers too?',
];
db.post_coms = [];
db.post_com_upvotes = [];
const recentTopics = db.posts.filter((p) => p.type !== 'video').slice(-60);
recentTopics.forEach((p) => {
  const n = int(0, 4);
  for (let k = 0; k < n; k++) {
    const id = db.post_coms.length + 1;
    db.post_coms.push({ id, post_id: p.id, user_id: pick(USERS), parent_id: null, content: editor(pick(COMMENTS)), state: 'public', created_at: daysAgo(int(0, 30), int(0, 23)), updated_at: daysAgo(0) });
    if (rand() < 0.4) db.post_coms.push({ id: id + 1, post_id: p.id, user_id: pick(USERS), parent_id: id, content: editor(pick(['Same here!', 'Agreed 💯', 'Add me, let’s play', 'Yes, it is live in SEA now.'])), state: 'public', created_at: daysAgo(0, int(1, 20)), updated_at: daysAgo(0) });
    others(int(0, 4)).forEach((u) => db.post_com_upvotes.push({ post_com_id: id, user_id: u }));
  }
});
db.board_follows = [1, 15, 25, 28, 44].map((b) => ({ board_id: b, user_id: 1, notify: 1, feed: 1 }));
db.boards.forEach((b) => others(int(1, 6)).forEach((u) => db.board_follows.push({ board_id: b.id, user_id: u, notify: 1, feed: 1 })));

// ---------------------------------------------------------------- groups
db.groups = [];
db.group_descriptions = [];
db.group_links = [];
db.group_members = [];
db.group_revs = [];
db.group_rev_upvotes = [];
db.group_follows = [];
db.rosters = [];
db.roster_members = [];
db.portfolios = [];
db.portfolio_coms = [];
db.portfolio_upvotes = [];
db.portfolio_com_upvotes = [];
const groupsDef = [
  // name, type, owner, members, recruiting, desc
  ['Manila Wolves', 'team', 24, [3, 5, 9, 13, 16], 1, 'Semi-pro MLBB and Valorant organization based in Manila. Weekly scrims, bootcamps and community tournaments.'],
  ['Stellar Talent Co.', 'agency', 4, [6, 8, 15, 18, 20], 1, 'Talent agency representing gaming creators across Southeast Asia. We connect brands with authentic gaming voices.'],
  ['Selectstart Creators', 'agency', 2, [1, 3, 4, 7, 22], 1, 'The official creator collective of Selectstart – campaigns, launches and community events.'],
  ['Night Owls Esports', 'team', 10, [1, 11, 21, 23], 1, 'Late-night grinders playing PUBG Mobile, Warzone and anything with a ranked ladder.'],
  ['Prontera Pirates', 'team', 17, [12, 14, 19], 0, 'Ragnarok guild turned multi-game community. GvG every Saturday.'],
  ['Pixel Forge Studio', 'agency', 8, [11, 22], 1, 'Creative agency for gaming brands: thumbnails, overlays, trailers and merch design.'],
];
groupsDef.forEach(([name, type, owner, members, recruiting, desc], i) => {
  const id = i + 1;
  fs.writeFileSync(path.join(avatarDir, `group-${id}.svg`), avatarSvg(name, i + 3, 'shield'));
  const created = daysAgo(600 - i * 40);
  db.groups.push({ id, user_id: owner, name, type, desc, email: `hello@${name.toLowerCase().replace(/[^a-z]/g, '')}.demo`, contact_number: null, address: 'Metro Manila', country_id: PH, photo: `/images/avatars/group-${id}.svg`, recruiting, state: 'active', created_at: created, updated_at: daysAgo(i * 3) });
  db.group_descriptions.push({ group_id: id, content: editor(desc, type === 'team' ? 'Tryouts are open! Apply using the Join button and our managers will reach out.' : 'Brands: send us a message to start a campaign with our talents.'), state: 'public', created_at: created, updated_at: created });
  const slug = name.toLowerCase().replace(/[^a-z]/g, '');
  db.group_links.push({ group_id: id, facebook: `https://facebook.com/${slug}`, instagram: `https://instagram.com/${slug}`, twitter: `https://twitter.com/${slug}`, youtube: `https://youtube.com/@${slug}`, twitch: type === 'team' ? `https://twitch.tv/${slug}` : null, tiktok: null, linkedin: type === 'agency' ? `https://linkedin.com/company/${slug}` : null, discord_server: 'https://discord.gg/selectstart', discord_id: null, website: null, url: null, url_label: null, created_at: created, updated_at: created });
  db.group_members.push({ group_id: id, user_id: owner, status: 'member', role: 'owner' });
  members.forEach((m, k) => db.group_members.push({ group_id: id, user_id: m, status: 'member', role: k === 0 ? 'staff' : 'member' }));
  others(int(2, 8), [owner, ...members]).forEach((u) => db.group_follows.push({ group_id: id, user_id: u, notify: 1, feed: 1 }));
});
// demo user's pending request & a pending applicant on a group the demo user does not own
db.group_members.push({ group_id: 2, user_id: 1, status: 'pending', role: 'member' });
db.group_members.push({ group_id: 4, user_id: 19, status: 'pending', role: 'member' });
db.group_members.push({ group_id: 4, user_id: 13, status: 'pending', role: 'member' });
// the demo user owns Night Owls so all owner tools can be tried
db.groups[3].user_id = 1;
db.group_members = db.group_members.filter((m) => !(m.group_id === 4 && (m.user_id === 10 || m.user_id === 1)));
db.group_members.push({ group_id: 4, user_id: 1, status: 'member', role: 'owner' }, { group_id: 4, user_id: 10, status: 'member', role: 'staff' });
db.user_details.forEach((d) => {
  const m = db.group_members.find((x) => x.user_id === d.user_id && x.status === 'member');
  d.group_id = m ? m.group_id : null;
});
[['Main Roster', 1, [3, 5, 9, 13, 16]], ['Academy', 1, []], ['PUBG Mobile Squad', 4, [11, 21, 23, 10]], ['Warzone Duo', 4, [1]]].forEach(([name, g, ms], i) => {
  db.rosters.push({ id: i + 1, name, group_id: g, created_at: daysAgo(200), updated_at: daysAgo(200) });
  ms.forEach((u) => db.roster_members.push({ roster_id: i + 1, user_id: u }));
});
const GROUP_REVIEWS = ['Super professional team, our campaign went live on schedule and the results were great.', 'Great community and well-organized scrims.', 'Responsive managers and talented creators.', 'Had a blast at their community cup!'];
db.groups.forEach((g) => {
  others(int(1, 3), [g.user_id]).forEach((u, k) => {
    const id = db.group_revs.length + 1;
    db.group_revs.push({ id, group_id: g.id, user_id: u, parent_id: null, rating: int(4, 5), content: pick(GROUP_REVIEWS), state: 'public', created_at: daysAgo(int(5, 90)), updated_at: daysAgo(3) });
    if (k === 0) db.group_revs.push({ id: id + 1, group_id: g.id, user_id: g.user_id, parent_id: id, rating: null, content: 'Thank you for the kind words! 🙌', state: 'public', created_at: daysAgo(2), updated_at: daysAgo(2) });
  });
});
const portfolioDefs = [
  [2, 'Genshin Impact 4.0 launch campaign', 'Coordinated 12 creators across TikTok and YouTube for the Fontaine launch – 3.4M combined views.'],
  [2, 'Hardware unboxing series', 'Six-episode sponsored unboxing series for a peripherals brand.'],
  [3, 'Selectstart Community Cup Season 3', 'Hosted a 64-team community cup with live casting and giveaways.'],
  [6, 'Esports team rebrand', 'Full identity, jersey and stream overlay package for a collegiate esports team.'],
  [4, 'PUBG Mobile National Qualifier – Top 8', 'Our squad finished top 8 in the national qualifier.'],
];
portfolioDefs.forEach(([g, title, body], i) => {
  const id = i + 1;
  { const img = pick(boardImgs); db.portfolios.push({ id, user_id: db.groups[g - 1].user_id, group_id: g, title, img1: img, img2: null, desc: body, description: editor(body, { type: 'image', data: { file: { url: img }, caption: '', withBorder: false, stretched: false, withBackground: false } }), state: 'public', created_at: daysAgo(30 + i * 15), updated_at: daysAgo(10 + i) }); }
  others(int(1, 6)).forEach((u) => db.portfolio_upvotes.push({ portfolio_id: id, user_id: u }));
  db.portfolio_coms.push({ id: db.portfolio_coms.length + 1, portfolio_id: id, user_id: pick(USERS), parent_id: null, content: editor(pick(['Amazing work!', 'Congrats team 🎉', 'Love this!'])), state: 'public', created_at: daysAgo(i + 1), updated_at: daysAgo(i + 1) });
});

// ---------------------------------------------------------------- services
db.services = [];
db.service_descriptions = [];
db.service_tags = [];
db.service_upvotes = [];
db.service_revs = [];
db.service_rev_upvotes = [];
const servicesDef = [
  // owner, title, type, platform, followers, rates, tags, shipping
  [3, 'MLBB Jungle Coaching – Epic to Mythic', 'lesson', null, null, [15, 40, 70], [9, 25]],
  [3, 'Duo queue with a Mythic Glory jungler', 'teammate', null, null, [8, null, null], [9]],
  [4, 'Sponsored Instagram Reel', 'campaign', 'instagram', 85000, [250, null, null], [19, 21]],
  [4, 'Twitch stream integration (2 hrs)', 'campaign', 'twitch', 42000, [400, null, null], [19, 29]],
  [5, 'Valorant aim & crosshair-placement lesson', 'lesson', null, null, [12, 30, 55], [29, 24]],
  [5, 'Ranked duo – Immortal teammate', 'teammate', null, null, [10, null, null], [29]],
  [6, 'Personalized video shoutout', 'shoutout', null, null, [20, null, null], [14]],
  [6, 'Cosplay appearance at your event', 'others', null, null, [300, null, null], [21]],
  [7, 'Tournament shoutcasting (per match day)', 'shoutcasting', null, null, [150, null, null], [21, 9]],
  [7, 'Hype intro / caster voice-over', 'shoutout', null, null, [35, null, null], [21]],
  [8, 'Limited “Pixel Hero” enamel pin set', 'merchandise', null, null, [18, null, null], [14], 'Worldwide'],
  [8, 'Custom pixel-art Twitch emotes (x5)', 'others', null, null, [60, null, null], [14]],
  [9, 'PUBG Mobile squad coaching', 'lesson', null, null, [15, 35, 60], [12]],
  [11, 'Tekken 8 fundamentals – 1 hour', 'lesson', null, null, [20, null, null], [49]],
  [13, 'Warzone movement & loadout coaching', 'lesson', null, null, [18, 45, null], [30, 24]],
  [15, 'Sponsored PC hardware review (YouTube)', 'campaign', 'youtube', 120000, [800, null, null], [20, 6]],
  [16, 'Wild Rift support duo', 'playmate', null, null, [7, null, null], [32]],
  [20, 'Genshin account review & team building', 'lesson', null, null, [10, 25, null], [19]],
  [22, 'Game review article / press release', 'campaign', 'website', 15000, [120, null, null], [20]],
  [1, 'Chill co-op sessions with the demo account', 'playmate', null, null, [5, null, null], [19, 29]],
  [1, 'Demo merch: Selectstart hoodie', 'merchandise', null, null, [35, null, null], [14], 'Philippines, Singapore'],
];
const RATE_NOTES = {
  lesson: 'Rates: 1 session / 3 sessions / 5 sessions.',
  teammate: 'Rate is per game.', playmate: 'Rate is per hour.', campaign: 'Includes one revision and a performance report.',
  shoutout: 'Delivered within 48 hours.', shoutcasting: 'Includes pre-show and post-match analysis.', merchandise: 'Price per item, shipping calculated at checkout.', others: 'Message me for custom requests.',
};
servicesDef.forEach(([owner, title, type, platform, followers, rates, tags, shipping], i) => {
  const id = i + 1;
  const created = daysAgo(300 - i * 12);
  db.services.push({ id, user_id: owner, title, type, platform, url: platform ? `https://${platform}.com/${db.users[owner - 1].username.toLowerCase()}` : null, desc: null, followers, rate_1: rates[0], rate_2: rates[1], rate_3: rates[2], shipping: shipping || null, currency: 'USD', state: 'public', created_at: created, updated_at: daysAgo(i) });
  db.service_descriptions.push({ service_id: id, content: editor(`${title}.`, RATE_NOTES[type], 'Send me a message before booking if you have questions!'), state: 'public', created_at: created, updated_at: created });
  tags.forEach((t) => db.service_tags.push({ service_id: id, tag_id: t }));
  others(int(0, 7), [owner]).forEach((u) => db.service_upvotes.push({ service_id: id, user_id: u }));
});
const SERVICE_REVIEWS = ['Super helpful, climbed two ranks after a week!', 'Very professional and on time.', 'Great communication and amazing results.', 'Fun sessions, would book again.', 'Delivered exactly what we needed for the campaign.'];
db.services.forEach((s) => {
  others(int(0, 3), [s.user_id]).forEach((u, k) => {
    const id = db.service_revs.length + 1;
    db.service_revs.push({ id, service_id: s.id, user_id: u, parent_id: null, rating: int(4, 5), content: editor(pick(SERVICE_REVIEWS)), state: 'public', created_at: daysAgo(int(3, 120)), updated_at: daysAgo(2) });
    if (k === 0 && rand() < 0.5) db.service_revs.push({ id: id + 1, service_id: s.id, user_id: s.user_id, parent_id: id, rating: null, content: editor('Thanks for booking! 🙏'), state: 'public', created_at: daysAgo(1), updated_at: daysAgo(1) });
  });
});
db.profile_revs = [];
db.profile_rev_upvotes = [];
CREATORS.forEach((c) => others(int(0, 3), [c]).forEach((u) => db.profile_revs.push({ id: db.profile_revs.length + 1, profile_id: c, user_id: u, parent_id: null, rating: int(4, 5), content: pick(['Awesome creator to work with!', 'Very friendly and skilled.', 'Highly recommended.', 'Professional and fun!']), state: 'public', created_at: daysAgo(int(3, 200)), updated_at: daysAgo(1) })));

// ---------------------------------------------------------------- bookings, wallet, chat
db.books = [];
const book = (user_id, service_id, status, d, extra = {}) => {
  const s = db.services[service_id - 1];
  const id = db.books.length + 1;
  const rate = 1 + (id % 3); // hours
  const fee = 1;
  db.books.push({ id, user_id, owner_id: s.user_id, service_id, title: s.title, details: extra.details || 'Looking forward to this! Let me know the best time to start.', type: s.type, pref_date: toIso(new Date(NOW.getTime() + d * 864e5)).slice(0, 10), start_time: extra.start_time || '20:00:00', platform: 'discord_server', platform_id: `DemoPlayer#1000`, platform_url: null, rate, currency: 'USD', sub_total: rate * s.rate_1, fee, total: rate * s.rate_1 + fee, status, created_at: daysAgo(Math.max(0, -d + 3)), updated_at: daysAgo(Math.max(0, -d + 1)) });
  return id;
};
// bookings made by the demo user
book(1, 1, 'accepted', 3); book(1, 5, 'inquiry', 6); book(1, 7, 'completed', -12); book(1, 9, 'cancelled', -30); book(1, 14, 'rescheduled', 9);
// bookings on the demo user's services (earnings)
book(4, 20, 'inquiry', 2, { details: 'Can we play Genshin co-op this weekend?' }); book(9, 20, 'accepted', 5); book(12, 21, 'completed', -8); book(17, 21, 'completed', -20); book(19, 20, 'cancelled', -15);
db.transactions = db.books.filter((b) => ['accepted', 'completed'].includes(b.status)).map((b, i) => ({ id: i + 1, user_id: b.user_id, wallet_id: b.user_id, type: 'book', type_id: b.id, extra_id: null, account_id: null, amount: b.sub_total, fee: b.fee, total: b.total, status: 'completed', created_at: b.created_at, updated_at: b.updated_at }));
db.transactions.push({ id: db.transactions.length + 1, user_id: 1, wallet_id: 1, type: 'topup', type_id: null, extra_id: null, account_id: 'DEMO-PAYPAL', amount: 300, fee: 0, total: 300, status: 'completed', created_at: daysAgo(40), updated_at: daysAgo(40) });
db.chat_threads = [];
db.chat_participants = [];
db.chat_messages = [];
const thread = (other, msgs, refType, refId) => {
  const id = db.chat_threads.length + 1;
  db.chat_threads.push({ id, ref_id: null, subject: null, preview: msgs[msgs.length - 1][1], type: 'user', created_at: daysAgo(msgs.length), updated_at: daysAgo(0, id) });
  [1, other].forEach((u) => db.chat_participants.push({ id: db.chat_participants.length + 1, chat_thread_id: id, user_id: u, ref_id: null, type: 'user', created_at: null, updated_at: null }));
  msgs.forEach(([from, body], k) => db.chat_messages.push({ id: db.chat_messages.length + 1, chat_thread_id: id, user_id: from === 'me' ? 1 : other, ref_id: k === 0 && refId ? refId : null, type: k === 0 && refType ? refType : 'chat', body, state: k === msgs.length - 1 && from !== 'me' ? 'unread' : 'read', created_at: daysAgo(0, (msgs.length - k) * 2 + id), updated_at: daysAgo(0, (msgs.length - k) * 2 + id) }));
};
thread(3, [['me', 'Hi Kael! Is your coaching slot on Friday still open?'], ['them', 'Yes it is! I can do 8PM GMT+8.'], ['me', 'Perfect, booking it now.'], ['them', 'Got it – see you on Discord 🎮']], 'service', 1);
thread(4, [['them', 'Hey! Loved your co-op service, can we do Genshin this weekend?'], ['me', 'Sure! Saturday works for me.'], ['them', 'Awesome, I just sent the booking request.']], 'service', 20);
thread(24, [['them', 'Hi DemoPlayer, Manila Wolves is holding tryouts next week. Interested?'], ['me', 'Definitely! What roles are you looking for?'], ['them', 'Roam and gold lane. I’ll send details soon.']]);
thread(7, [['them', 'Thanks for watching the community cup stream!'], ['me', 'Your casting was 🔥']]);

// boards whose artwork is missing from the source site get a generated emblem
fs.mkdirSync(path.join(outDir, 'images', 'avatars'), { recursive: true });
db.boards.forEach((bd, i) => {
  if (bd.id !== 32) return; // Among Us – original image files are missing
  fs.writeFileSync(path.join(outDir, 'images', 'avatars', `board-${bd.id}.svg`), avatarSvg(bd.title, i));
  bd.logo = bd.bg = `/images/avatars/board-${bd.id}.svg`;
});

// ---------------------------------------------------------------- write
const outSeed = path.join(ROOT, 'src', 'mock', 'seed.json');
fs.writeFileSync(outSeed, JSON.stringify(db));
const refs = new Set();
JSON.stringify(db).replace(/\/images\/[^"\\ )]+/g, (m) => refs.add(m));
const imgList = [...refs].filter((r) => !r.startsWith('/images/avatars/')).sort();
fs.writeFileSync(path.join(ROOT, 'src', 'mock', 'seed-meta.json'), JSON.stringify({ now: NOW.toISOString() }));
fs.writeFileSync(path.join(__dirname, 'images.json'), JSON.stringify(imgList, null, 1));
console.log('seed:', (fs.statSync(outSeed).size / 1e6).toFixed(2), 'MB;', Object.keys(db).length, 'tables;', db.posts.length, 'posts;', imgList.length, 'images');
