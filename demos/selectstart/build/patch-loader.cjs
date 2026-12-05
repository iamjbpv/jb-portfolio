/*
 * Tiny webpack loader that fixes a few bugs in the original frontend at build
 * time, so the demo works without editing the ss_v2 source. Each patch is an
 * exact text replacement; the build warns if the source changed and a patch
 * no longer applies.
 */
const reschedFix = [
  ['Axios.put(`/api/book/resched/${book.id}`, formData)', 'Axios.put(`/api/book/resched/${reschData.id}`, formData)'],
  [
    "setBook(prevState => ({ ...prevState, ...formData, status: 'rescheduled' }))",
    // the list component has no setBook – update the rescheduled row in the list instead
    "setItems(prev => { const up = (b) => (b.id === reschData.id ? { ...b, ...formData, status: 'rescheduled' } : b); return prev && Array.isArray(prev.data) ? { ...prev, data: prev.data.map(up) } : Array.isArray(prev) ? prev.map(up) : prev; })",
  ],
];

const PATCHES = {
  'pages/transaction/tabs/BookingsTab.js': reschedFix,
  'pages/transaction/tabs/Services.js': reschedFix,
};

module.exports = function patchLoader(source) {
  const file = this.resourcePath.replace(/\\/g, '/');
  const key = Object.keys(PATCHES).find((k) => file.endsWith(k));
  if (!key) return source;
  let out = source;
  for (const [from, to] of PATCHES[key]) {
    if (!out.includes(from)) {
      this.emitWarning(new Error(`[selectstart demo] patch not applied in ${key}: ${from.slice(0, 60)}…`));
      continue;
    }
    out = out.split(from).join(to);
  }
  return out;
};
