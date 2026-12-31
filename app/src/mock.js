// Sample files for running the UI in a plain browser (npm run dev). The real app never loads this.
const DAY = 864e5, NOW = Date.now();
const tree = new Map(); // path -> {dir, size, mtime, kids:Set}
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const parent = p => { const t = p.replace(/\\+$/, ''), i = t.lastIndexOf('\\'); const par = t.slice(0, i); return /^[A-Za-z]:$/.test(par) ? par + '\\' : par; };
const base = p => p.replace(/\\+$/, '').split('\\').pop();
function add(path, dir, kb = 0, days = rnd() * 60) {
  tree.set(path, { dir, size: Math.round(kb * 1024), mtime: NOW - days * DAY, kids: dir ? new Set() : null });
  if (!/^[A-Za-z]:\\$/.test(path)) tree.get(parent(path))?.kids.add(path);
}
function build(at, spec) {
  for (const [k, v] of Object.entries(spec)) {
    const p = at.endsWith('\\') ? at + k : at + '\\' + k;
    if (v && typeof v === 'object' && !Array.isArray(v)) { add(p, true); build(p, v); }
    else { const [kb, d] = Array.isArray(v) ? v : [v]; add(p, false, kb, d); }
  }
}
const H0 = 'C:\\Users\\Sam';
add('C:\\', true); add('D:\\', true);
build('C:\\', {
  Users: { Sam: {
    Desktop: { Moodboard: { 'sunset-palette.png': [820, 2], 'type-specimens.pdf': [2400, 3] }, 'Quarterly plan.docx': [48, 1], 'todo.txt': [2, .1], 'Untitled folder': {} },
    Documents: { Work: { 'Roadmap 2027.pptx': [5600, 4], 'Budget.xlsx': [88, 6], Contracts: { 'NDA - signed.pdf': [310, 40] } }, Personal: { 'Taxes 2025.pdf': [900, 120] }, 'Resume.pdf': [120, 30] },
    Downloads: { 'setup-tool.exe': [45000, 1], 'holiday-photos.zip': [230000, 2], 'podcast-ep42.mp3': [61000, 3], 'invoice-1043.pdf': [90, .3], 'cat.gif': [1900, 12], 'boarding-pass.pdf': [210, .6], 'IMG_5521.jpg': [3300, .8] },
    Pictures: { Wallpapers: { 'dunes.jpg': 3200, 'fjord.jpg': 4100 }, Screenshots: { 'Screenshot 1.png': 300 }, 'profile.png': 340 },
    Music: { 'Lo-fi mix': { 'track 01.mp3': 5200 }, 'Ringtone.wav': 400 },
    Videos: {}
  } },
  Windows: { System32: { 'kernel32.dll': 800 } }
});
// a big folder like a real Downloads, to keep long lists honest
{ const big = H0 + '\\Archive'; add(big, true);
  for (let i = 0; i < 40; i++) { const d = big + '\\Project ' + String(i + 1).padStart(2, '0'); add(d, true); for (let j = 0; j < 6; j++) add(d + '\\part-' + j + '.txt', false, 4); }
  const ext = ['pdf', 'jpg', 'png', 'zip', 'mp3', 'docx', 'txt', 'exe'];
  for (let i = 0; i < 300; i++) add(big + '\\file-' + String(i).padStart(3, '0') + '.' + ext[i % ext.length], false, 20 + rnd() * 9000); }
build('D:\\', { Backups: { '2026-12 full.zip': [4.2e6, 10] }, Games: {} });
const H = 'C:\\Users\\Sam';
const entry = (p, depth = 0) => { const n = tree.get(p); return { name: base(p) || p, path: p, dir: n.dir, size: n.size, mtime: n.mtime, count: n.dir ? n.kids.size : null, depth }; };
function unique(dir, name) {
  const has = n => tree.has((dir.endsWith('\\') ? dir : dir + '\\') + n);
  if (!has(name)) return name;
  const m = /^(.*?)(\.[^.]+)?$/.exec(name), b = m[1], e = m[2] || '';
  for (let i = 2; ; i++) if (!has(`${b} (${i})${e}`)) return `${b} (${i})${e}`;
}
function moveTo(from, to) {
  const all = [...tree.keys()].filter(p => p === from || p.startsWith(from + '\\'));
  tree.get(parent(from))?.kids.delete(from);
  for (const p of all) { const n = tree.get(p); tree.delete(p); const np = to + p.slice(from.length); if (n.kids) n.kids = new Set([...n.kids].map(k => to + k.slice(from.length))); tree.set(np, n); }
  tree.get(parent(to)).kids.add(to);
}
const bin = [];
const wait = v => new Promise(r => setTimeout(() => r(v), 120)); // about as slow as a real disk read
export async function invoke(cmd, a = {}) {
  switch (cmd) {
    case 'places': return { home: H, desktop: H + '\\Desktop', documents: H + '\\Documents', downloads: H + '\\Downloads', pictures: H + '\\Pictures', music: H + '\\Music', videos: H + '\\Videos', windows: 'C:\\Windows' };
    case 'drives': return [{ path: 'C:\\', letter: 'C:', label: 'Local Disk', total: 512e9, free: 194e9 }, { path: 'D:\\', letter: 'D:', label: 'Backup', total: 1e12, free: 260e9 }];
    case 'list_dir': { const n = tree.get(a.path); if (!n) throw `${base(a.path)} isn't there any more`; return wait([...n.kids].map(p => entry(p))); }
    case 'index': { const out = []; const qd = a.roots.map(r => [r, 0]); while (qd.length) { const [d, depth] = qd.shift(); for (const k of tree.get(d)?.kids || []) { out.push(entry(k, depth)); if (tree.get(k).dir) qd.push([k, depth + 1]); } } return wait({ items: out, truncated: false }); }
    case 'move_items': return a.items.map(from => {
      if (parent(from) === a.dest) return { from, to: null, error: `${base(from)} is already here` };
      const to = (a.dest.endsWith('\\') ? a.dest : a.dest + '\\') + unique(a.dest, base(from)); moveTo(from, to); return { from, to, error: null };
    });
    case 'move_back': for (const [now, was] of a.pairs) moveTo(now, was); return;
    case 'rename_item': { const to = parent(a.path) + (parent(a.path).endsWith('\\') ? '' : '\\') + a.name; moveTo(a.path, to); return to; }
    case 'new_folder': { const to = a.dir + '\\' + unique(a.dir, 'New folder'); add(to, true, 0, 0); return to; }
    case 'trash_items': for (const p of a.paths) { bin.push(p); const keep = new Map([...tree].filter(([k]) => k === p || k.startsWith(p + '\\'))); bin[p] = keep; for (const k of keep.keys()) tree.delete(k); tree.get(parent(p))?.kids.delete(p); } return;
    case 'restore_items': for (const p of a.paths) { const keep = bin[p]; if (!keep) throw 'It isn’t in the Recycle Bin any more'; for (const [k, v] of keep) tree.set(k, v); tree.get(parent(p)).kids.add(p); } return;
    case 'open_item': return;
    case 'drag_out': return;
    case 'copy_files': return a.paths.length;
  }
  throw 'Unknown command ' + cmd;
}
