import '@fontsource/instrument-sans/400.css';
import '@fontsource/instrument-sans/500.css';
import '@fontsource/instrument-sans/600.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/ibm-plex-mono/600.css';
import './style.css';

/* ---------- backend: real files in the app, sample files in a plain browser ---------- */
const inTauri = '__TAURI_INTERNALS__' in window;
const call = inTauri ? (await import('@tauri-apps/api/core')).invoke : (await import('./mock.js')).invoke;
let win = null;
if (inTauri) {
  const w = await import('@tauri-apps/api/window');
  win = w.getCurrentWindow();
  const tint = () => {
    const dark = matchMedia('(prefers-color-scheme: dark)').matches;
    win.setEffects({ effects: [w.Effect.Acrylic], color: dark ? [18, 18, 16, 110] : [242, 238, 227, 80] }).catch(() => {});
  };
  tint();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', tint);
}

const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAY = 864e5;
const view = $('#view'), dockEl = $('#dock');

/* ---------- state ---------- */
const ROOT = 'pc:';
const nodes = new Map();
let cwd = ROOT, fid = null, calm = false, busy = false;
let finding = false, q = '', fi = 0, fres = [];
let carry = [], lastPeek = null, navToken = 0;
const undo = [];
const dur = ms => calm ? 0 : ms;
let PLACEKEY = {}, PLACES = {};

/* ---------- the node cache: one node per path ---------- */
const N = id => nodes.get(id);
const lc = s => s.toLowerCase();
function parentPath(p) {
  if (p === ROOT) return null;
  if (/^[A-Za-z]:\\?$/.test(p)) return ROOT;
  const t = p.replace(/\\+$/, ''), i = t.lastIndexOf('\\');
  if (i < 0) return ROOT;
  const par = t.slice(0, i);
  return /^[A-Za-z]:$/.test(par) ? par + '\\' : par;
}
function lastSeg(p) { const t = p.replace(/\\+$/, ''); return t.slice(t.lastIndexOf('\\') + 1) || t; }
function ensure(id) {
  let n = N(id);
  if (n) return n;
  if (id === ROOT) n = { id, name: 'This PC', type: 'root', parent: null };
  else if (/^[A-Za-z]:\\$/.test(id)) n = { id, name: id.slice(0, 2), letter: id.slice(0, 2), type: 'drive', parent: ROOT };
  else n = { id, name: lastSeg(id), type: 'folder', parent: parentPath(id) };
  n.kids = null; nodes.set(id, n);
  if (n.parent) ensure(n.parent);
  return n;
}
function upsert(e) {
  const n = ensure(e.path);
  Object.assign(n, { name: e.name, type: e.dir ? (n.type === 'drive' ? 'drive' : 'folder') : 'file', size: e.size, mtime: e.mtime, count: e.count ?? n.count });
  if (!e.dir) n.kids = null;
  return n;
}
const loading = new Map();
function load(id) {
  if (loading.has(id)) return loading.get(id);
  const n = ensure(id);
  const p = (async () => {
    try {
      if (id === ROOT) {
        const ds = await call('drives');
        n.kids = ds.map(d => { const k = ensure(d.path); Object.assign(k, { type: 'drive', letter: d.letter, label: d.label, total: d.total, free: d.free }); return k.id; });
      } else {
        const es = await call('list_dir', { path: id });
        n.kids = es.map(e => upsert(e).id); n.count = n.kids.length;
      }
      n.err = null;
    } catch (err) { n.kids = []; n.err = String(err); }
    finally { loading.delete(id); }
  })();
  loading.set(id, p);
  return p;
}
function forget(...ids) { for (const id of ids) { const n = id && N(id); if (n && n.type !== 'file') n.kids = null; } idx.clear(); }

const isDir = n => !!n && n.type !== 'file';
function chain(n) { const a = []; while (n) { a.unshift(n); n = n.parent ? N(n.parent) : null; } return a; }
function within(a, b) { if (!a || !b) return false; if (b.id === ROOT || a.id === b.id) return true; const x = lc(a.id), y = lc(b.id).replace(/\\+$/, '') + '\\'; return x.startsWith(y); }
const placeOf = n => PLACEKEY[lc(n.id)];
const title = n => n.type === 'root' ? 'This PC' : n.type === 'drive' ? `${n.label || 'Local Disk'} (${n.letter})` : n.name;
const crumbName = n => n.type === 'root' ? 'PC' : n.type === 'drive' ? n.letter : n.name;
const nm = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
const list = n => (n?.kids || []).map(N).filter(Boolean).sort((a, b) => (isDir(b) - isDir(a)) || nm(a, b));
const ext = n => { const m = /\.([^.]+)$/.exec(n.name); return m ? m[1].toLowerCase() : ''; };
const KIND = { png: 'img', jpg: 'img', jpeg: 'img', gif: 'img', webp: 'img', heic: 'img', bmp: 'img', svg: 'img', mp3: 'audio', m4a: 'audio', wav: 'audio', flac: 'audio', ogg: 'audio', mp4: 'video', mov: 'video', mkv: 'video', avi: 'video', webm: 'video', zip: 'zip', rar: 'zip', '7z': 'zip', tar: 'zip', gz: 'zip', pak: 'zip', iso: 'zip', exe: 'app', msi: 'app', dll: 'app', ttf: 'app', otf: 'app', lnk: 'app', html: 'code', css: 'code', js: 'code', ts: 'code', py: 'code', json: 'code', rs: 'code', c: 'code', cpp: 'code', cs: 'code', java: 'code', sh: 'code', ps1: 'code', xml: 'code', yml: 'code', yaml: 'code', xlsx: 'sheet', xls: 'sheet', csv: 'sheet', pptx: 'sheet', ppt: 'sheet', docx: 'doc', doc: 'doc', txt: 'doc', md: 'doc', pdf: 'doc', rtf: 'doc', odt: 'doc' };
const kind = n => n.type === 'file' ? (KIND[ext(n)] || 'file') : n.type;
function fmtSize(b) { b = b || 0; if (b < 1024) return b + ' B'; const u = ['KB', 'MB', 'GB', 'TB']; let i = -1; do { b /= 1024; i++; } while (b >= 1024 && i < 3); return (b < 10 ? b.toFixed(1) : Math.round(b)) + ' ' + u[i]; }
function fmtDate(t) {
  if (!t) return '';
  const d = new Date(t), n = new Date(), day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), diff = Math.round((day(n) - day(d)) / DAY);
  if (diff === 0) return 'Today ' + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); if (diff === 1) return 'Yesterday';
  return d.toLocaleDateString(undefined, d.getFullYear() === n.getFullYear() ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' });
}
const pad = n => n >= 999 ? '999+' : String(n).padStart(2, '0');
function meta(n) {
  if (n.type === 'file') return fmtSize(n.size);
  if (n.type === 'drive') return n.free != null ? `${fmtSize(n.free)} free` : '';
  if (n.kids) return pad(n.kids.length);
  return n.count != null ? pad(n.count) : '';
}

/* ---------- colour: every folder keeps one block colour; files take their kind's ---------- */
const PLACEHUE = { home: 'olive', desktop: 'sage', documents: 'lilac', downloads: 'butter', pictures: 'sky', music: 'tan', videos: 'lilac', windows: 'stone' };
const HUES = ['sage', 'lilac', 'butter', 'sky', 'tan', 'olive'];
const KHUE = { img: 'sky', doc: 'stone', sheet: 'sage', audio: 'butter', video: 'lilac', zip: 'tan', code: 'olive', app: 'stone', file: 'stone' };
function colorOf(n) {
  if (n.type === 'file') return KHUE[kind(n)] || 'stone';
  if (n.type !== 'folder') return 'stone';
  const p = placeOf(n); if (p && PLACEHUE[p]) return PLACEHUE[p];
  let h = 7; for (const ch of n.name) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return HUES[h % HUES.length];
}
function tile(n) {
  const st = `style="--c:var(--${colorOf(n)})"`;
  if (n.type === 'folder') return `<span class="tile fold" ${st}></span>`;
  if (n.type === 'drive') return `<span class="tile" ${st}>${esc(n.letter)}</span>`;
  if (n.type === 'root') return `<span class="tile" ${st}>PC</span>`;
  return `<span class="tile" ${st}>${esc((ext(n) || '·').slice(0, 4))}</span>`;
}
const cardLabel = n => isDir(n) ? 'dir' : (ext(n) || 'file').slice(0, 4);
/* the hand: cards fan out from one pivot below the tray; the spread grows with the count */
function handHTML(ids) {
  const show = ids.slice(-4), k = show.length, spread = Math.min(54, 18 * (k - 1));
  const cards = show.map((id, i) => {
    const n = ensure(id), a = k > 1 ? -spread / 2 + i * spread / (k - 1) : 0;
    return `<span class="cd mini" title="${esc(n.name)}" style="--c:var(--${colorOf(n)});rotate:${a.toFixed(1)}deg">${esc(cardLabel(n))}</span>`;
  }).join('');
  return `<span class="handw" title="Drag into another app to share a copy">${ids.length > 4 ? `<span class="moreN">+${ids.length - 4}</span>` : ''}<span class="hand">${cards}</span></span>`;
}
function cardBig(n) {
  const sibs = list(N(n.parent)).filter(x => x.type === 'file'), max = Math.max(1, n.size || 0, ...sibs.map(x => x.size || 0)), pct = Math.max(4, Math.round((n.size || 0) / max * 100));
  return `<div class="cd big" style="--c:var(--${colorOf(n)})"><span class="chip">${esc(ext(n) || 'file')}</span><div><div class="num">${fmtSize(n.size)}</div><div class="cnm">${esc(n.name)}</div></div><div style="display:grid;gap:6px"><div class="bar" title="Size next to the biggest file here"><i style="width:${pct}%"></i></div><div class="bl"><span>Changed ${esc(fmtDate(n.mtime))}</span><span>${esc(title(N(n.parent)))}</span></div></div></div>`;
}
/* a little pebble of mono glyph tiles, for empty places */
function pebbleArt(s = 7, W = 15, H = 7) {
  s = Math.max(1, Math.floor(s) % 2147483646);
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647, ch = '·:+x%Z'; let h = '';
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = (x - (W - 1) / 2) / (W / 2), dy = (y - (H - 1) / 2) / (H / 2), d = dx * dx + dy * dy + (r() - .5) * .3;
    if (d < 1) { const t = 1 - d, c = ch[Math.min(ch.length - 1, Math.floor(t * ch.length + r() * .8))], tone = r() < .06 ? 'a' : t > .6 ? 'd' : t > .28 ? 'm' : 'l'; h += `<i class="${tone}" style="grid-area:${y + 1}/${x + 1}">${c}</i>`; }
  }
  return `<div class="ascii" style="grid-template-columns:repeat(${W},14px)" aria-hidden="true">${h}</div>`;
}
const seedOf = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h || 7; };

/* ---------- pieces ---------- */
function eyebrow(n) { return `<nav class="eyebrow" aria-label="Path">${chain(n).map(c => `<button class="crumb" data-go="${esc(c.id)}">${esc(crumbName(c))}</button>`).join('')}</nav>`; }
function hlName(name, pos) { if (!pos || !pos.length) return esc(name); const s = new Set(pos); return [...name].map((ch, i) => s.has(i) ? `<mark>${esc(ch)}</mark>` : esc(ch)).join(''); }
function rowHTML(n, i, o = {}) {
  const c = carry.includes(n.id);
  return `<div class="row${isDir(n) ? ' dir' : ''}${o.on ? ' on' : ''}${o.here ? ' here' : ''}${c ? ' carried' : ''}" data-id="${esc(n.id)}" style="--i:${i};--c:var(--${colorOf(n)})">${tile(n)}<span class="nmw"><span class="nm">${hlName(n.name, o.pos)}</span>${o.sub ? `<span class="sub">${esc(o.sub)}</span>` : ''}</span>${c ? '<span class="tag">In hand</span>' : '<span></span>'}<span class="meta">${meta(n)}</span></div>`;
}
const rowEl = id => $$('.tc.cur .row', view).find(e => e.dataset.id === id);
const focused = () => finding ? fres[fi]?.n : N(fid);
function peekHTML(f) {
  if (!f) return '';
  if (isDir(f)) {
    if (!f.kids) return `<div class="label loading">Looking inside…</div>`;
    if (f.err) return `<div class="label">Inside</div><div class="emptyb" style="padding:20px 0">${pebbleArt(seedOf(f.id))}${esc(f.err)}</div>`;
    const k = list(f);
    if (!k.length) return `<div class="label">Inside · 00</div><div class="emptyb" style="padding:20px 0">${pebbleArt(seedOf(f.id))}Nothing inside yet</div>`;
    return `<div class="label">Inside · ${pad(k.length)}</div><div class="deck">${k.slice(0, 10).map((n, i) => `<div class="dk" data-id="${esc(n.id)}" style="--c:var(--${colorOf(n)});--i:${i}"><span class="k">${isDir(n) ? (n.type === 'drive' ? 'Drive' : 'Folder' + (meta(n) ? ' · ' + meta(n) : '')) : (ext(n) || 'file').toUpperCase()}</span><span class="n">${esc(title(n))}</span><span class="m">${n.type === 'file' ? fmtSize(n.size) : ''}</span></div>`).join('')}</div>${k.length > 10 ? `<p class="sub more">and ${k.length - 10} more</p>` : ''}`;
  }
  return `<div class="peekfile">${cardBig(f)}<dl class="facts"><dt>Where</dt><dd>${esc(chain(N(f.parent)).slice(-3).map(title).join(' / '))}</dd></dl></div>`;
}
let peekTimer = 0;
function setPeek(pk = $('.tc.peek', view)) {
  if (!pk) return;
  const f = focused(); pk.innerHTML = peekHTML(f);
  const id = f?.id ?? null;
  if (id !== lastPeek && lastPeek !== null) { pk.classList.remove('deal'); void pk.offsetWidth; pk.classList.add('deal'); }
  lastPeek = id;
  if (f && isDir(f) && !f.kids) {
    clearTimeout(peekTimer);
    peekTimer = setTimeout(() => load(f.id).then(() => { if (focused() === f) { lastPeek = null; setPeek(); lastPeek = f.id; } }), 60);
  }
}

/* ---------- find: everything inside this folder, indexed once, matched as you type ---------- */
const idx = new Map(); // root id -> {items, truncated, ready, promise}
function indexFor(id) {
  let x = idx.get(id);
  if (x) return x;
  x = { items: [], truncated: false, ready: false };
  const roots = id === ROOT ? list(N(ROOT)).map(d => d.id) : [id];
  x.promise = call('index', { roots, cap: 30000 }).then(r => { x.items = r.items; x.truncated = r.truncated; }).catch(() => {}).finally(() => { x.ready = true; if (finding && cwd === id) findRefresh(); });
  idx.set(id, x);
  return x;
}
function fuzzy(qq, s) {
  const t = s.toLowerCase(); let i = 0, score = 0, last = -2; const pos = [];
  for (let j = 0; j < t.length && i < qq.length; j++) if (t[j] === qq[i]) { pos.push(j); score += (j === last + 1 ? 6 : 1) + (j === 0 || /[\s\-_.(]/.test(t[j - 1]) ? 5 : 0); last = j; i++; }
  return i < qq.length ? null : { score: score - t.length * .04, pos };
}
function relSub(n, c) {
  const p = N(n.parent); if (!p) return '';
  const segs = chain(p), base = chain(c).length;
  return segs.slice(base).map(title).join(' / ') || 'Right here';
}
function findGroups() {
  const c = N(cwd), x = indexFor(cwd), qq = q.toLowerCase().replace(/\s+/g, '');
  if (!x.ready) return [{ label: `Looking through ${title(c)}…`, items: [] }];
  const winDir = lc(PLACES.windows || '\u0000');
  if (!qq) {
    const rec = x.items.filter(e => !e.dir && !lc(e.path).startsWith(winDir)).sort((a, b) => b.mtime - a.mtime).slice(0, 8).map(upsert);
    return [{ label: `Recent in ${title(c)}`, items: rec.map(n => ({ n, sub: relSub(n, c) })) }];
  }
  const hits = [];
  for (const e of x.items) { const m = fuzzy(qq, e.name); if (m) hits.push({ e, pos: m.pos, score: m.score - e.depth * .6 + (e.dir ? .5 : 0) }); }
  hits.sort((a, b) => b.score - a.score);
  const more = x.truncated ? ' (first 30,000 things)' : '';
  return [{ label: hits.length ? `${pad(hits.length)} found in ${title(c)}${more}` : `Nothing like “${q}” in ${title(c)}${more}`, items: hits.slice(0, 40).map(h => { const n = upsert(h.e); return { n, pos: h.pos, sub: relSub(n, c) }; }) }];
}
function findRowsHTML() {
  const groups = findGroups(); fres = groups.flatMap(g => g.items); fi = Math.max(0, Math.min(fi, fres.length - 1));
  let k = 0;
  const ready = indexFor(cwd).ready;
  return groups.map(g => `<div class="label grouplabel${ready ? '' : ' loading'}">${esc(g.label)}</div>${g.items.map(it => rowHTML(it.n, k, { on: k++ === fi, pos: it.pos, sub: it.sub })).join('')}`).join('')
    + (ready && q && !fres.length ? `<div class="emptyb">${pebbleArt(q.length * 13 + 5)}${N(cwd).parent ? 'Press esc to close this, then step out and try again from a folder higher up.' : 'Try fewer letters.'}</div>` : '');
}
function findRefresh(animate) {
  const cur = $('.tc.cur', view), pk = $('.tc.peek', view); if (!cur) return;
  const go = () => { cur.innerHTML = findRowsHTML(); setPeek(pk); const on = $('.row.on', cur); if (on) on.scrollIntoView({ block: 'nearest' }); };
  animate ? flipRows(go) : go();
}
function startFind(ch) { finding = true; q = ch || ''; fi = 0; indexFor(cwd); render(); const i = $('#q'); i.value = q; i.setSelectionRange(q.length, q.length); $('.find', view)?.classList.add('pop'); }
function stopFind() { finding = false; q = ''; fi = 0; render(); }
/* Enter on a result: a folder opens, a file lands you in its folder with it chosen */
function goTo(f) { if (isDir(f)) nav(f.id, 'in'); else nav(f.parent, 'in', f.id); }

/* ---------- render & navigation ---------- */
function render(dir) {
  if (tri) return renderTri();
  const c = ensure(cwd), items = list(c);
  if (!items.some(n => n.id === fid)) fid = items[0]?.id ?? null;
  const keep = {}; if (!dir) $$('[data-keep]', view).forEach(e => keep[e.dataset.keep] = e.scrollTop);
  const p = c.parent ? N(c.parent) : null;
  const par = p ? list(p).filter(isDir).map((n, i) => rowHTML(n, i, { here: n.id === cwd })).join('') : `<div class="emptyb">Top of the trail</div>`;
  const cur = finding ? findRowsHTML()
    : c.err ? `<div class="emptyb">${pebbleArt(seedOf(c.id))}<b>Can’t look inside</b>${esc(c.err)}. Press ← to go back.</div>`
    : items.length ? items.map((n, i) => rowHTML(n, i, { on: n.id === fid })).join('')
    : `<div class="emptyb">${pebbleArt(seedOf(c.id))}<b>Empty folder</b>${carry.length ? 'Shift+Space puts what you’re carrying here.' : 'Press ← to go back.'}</div>`;
  const head = finding ? `<div class="blobs" aria-hidden="true"><span class="b1"></span><span class="b2"></span><span class="b3"></span></div><label class="find"><input id="q" autocomplete="off" spellcheck="false" placeholder="Find in ${esc(title(c))}…" aria-label="Find in ${esc(title(c))}"><span class="hints"><span><kbd>esc</kbd>close</span><span><kbd>↵</kbd>go there</span><span><kbd>↑↓</kbd>choose</span><span><kbd>space</kbd>pick up</span></span></label>`
    : `<div class="titlecard"><h1>${esc(title(c))}</h1><span class="readout">${pad(items.length)} ITEMS</span></div>`;
  const prev = dir && !calm ? snapTrail(dir) : null;
  view.innerHTML = `<div class="col anim${dir ? ' enter' : ''}">${eyebrow(c)}<div class="titlerow">${head}</div><div class="trail"><div class="tc par" data-keep="par">${par}</div><div class="tc cur" data-keep="cur">${cur}</div><div class="tc peek"></div></div></div>`;
  if (dir) lastPeek = null;
  setPeek();
  if (!dir) $$('[data-keep]', view).forEach(e => e.scrollTop = keep[e.dataset.keep] || 0);
  const on = $('.tc.cur .row.on', view); if (on) dir ? centerIn(on) : on.scrollIntoView({ block: 'nearest' });
  const h = $('.tc.par .row.here', view); if (h && dir) centerIn(h);
  if (prev) trailMotion(dir, prev);
  if (finding) { const i = $('#q'); i.value = q; i.focus({ preventScroll: true }); }
  dock();
}
/* moving between folders: the three columns act like a conveyor.
   Going in, everything shifts one step left and the folder you opened flies into the left column;
   going back, it all shifts right and the folder you left lands back under your cursor. */
function centerIn(row) { const p = row.closest('.tc'); if (p) p.scrollTop = row.offsetTop - p.clientHeight / 2 + row.offsetHeight / 2; }
const inView = el => { const p = el.closest('.tc'); if (!p || !el.offsetParent) return false; const a = el.getBoundingClientRect(), b = p.getBoundingClientRect(); return a.width > 0 && a.bottom > b.top + 4 && a.top < b.bottom - 4; };
function snapTrail(dir) {
  $$('.ghostwrap').forEach(g => g.remove()); // a quick second key press: start clean
  const r = q => $(q, view)?.getBoundingClientRect();
  let h = dir === 'in' ? $('.tc.cur .row.on', view) : dir === 'out' ? $('.tc.par .row.here', view) : null;
  if (h && !inView(h)) h = null;
  const cs = h && getComputedStyle(h);
  return { par: r('.tc.par'), cur: r('.tc.cur'), peek: r('.tc.peek'),
    hero: h && { el: h.cloneNode(true), rect: h.getBoundingClientRect(), bg: cs.backgroundColor, ink: cs.color, from: h.closest('.tc.par') ? 'par' : 'cur', id: h.dataset.id } };
}
function trailMotion(dir, s) {
  const T = 540, E = 'cubic-bezier(.2,.85,.25,1)';
  const P = $('.tc.par', view), C = $('.tc.cur', view), K = $('.tc.peek', view), head = $('.titlecard, .find', view);
  const now = { P: P?.getBoundingClientRect(), C: C?.getBoundingClientRect(), K: K?.getBoundingClientRect() };
  // the folder you moved through
  const target = dir === 'in' ? $('.tc.par .row.here', view) : $('.tc.cur .row.on', view);
  if (s.hero && target && target.dataset.id === s.hero.id && inView(target)) {
    // the flyer already looks like the row it becomes, and it chases that row's live position every
    // frame, so it lands exactly on it however the columns settle and slide meanwhile
    const a = s.hero.rect, t = getComputedStyle(target), D = T + 60;
    const g = document.createElement('div'); g.className = `tc ${target.closest('.tc.par') ? 'par' : 'cur'} ghostwrap`;
    const fly = target.cloneNode(true); fly.style.removeProperty('--i'); g.append(fly); document.body.append(g);
    target.style.visibility = 'hidden';
    const ease = x => 1 - Math.pow(1 - x, 3), t0 = performance.now();
    const place = () => {
      if (!g.isConnected) return;
      const k = Math.min(1, (performance.now() - t0) / D), e = ease(k), b = target.getBoundingClientRect();
      const lift = Math.sin(Math.PI * Math.min(1, k * 1.15)) * 22;
      Object.assign(g.style, { left: a.left + (b.left - a.left) * e + 'px', top: a.top + (b.top - a.top) * e - lift + 'px', width: a.width + (b.width - a.width) * e + 'px', height: a.height + (b.height - a.height) * e + 'px' });
      if (k < 1) return requestAnimationFrame(place);
      g.remove(); target.style.visibility = '';
      target.animate([{ transform: 'scale(1.025)' }, { transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.34,1.56,.64,1)' });
    };
    place();
    fly.animate([{ background: s.hero.bg, color: s.hero.ink, transform: 'none' }, { transform: 'rotate(-1.5deg) scale(1.03)', offset: .4 }, { background: t.backgroundColor, color: t.color, transform: 'none' }], { duration: D, easing: 'ease-in-out', fill: 'forwards' });
  }
  // the columns shift along
  const slide = (el, old, nw, o = .5, delay = 0) => { if (!el || !old || !nw || !old.width || !nw.width) return false;
    el.animate([{ transform: `translateX(${old.left - nw.left}px)`, opacity: o }, { transform: 'none', opacity: 1 }], { duration: T, delay, easing: E, fill: 'backwards' }); return true; };
  const arrive = (el, dx, delay) => el?.animate([{ transform: `translateX(${dx}px) scale(.94)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: T, delay, easing: 'cubic-bezier(.34,1.3,.64,1)', fill: 'backwards' });
  if (dir === 'in') { slide(P, s.cur, now.P, .7) || arrive(P, 60, 0); slide(C, s.peek, now.C, .35) || arrive(C, 80, 40); arrive(K, 90, 140); }
  else if (dir === 'out') { slide(C, s.par, now.C, .7) || arrive(C, -80, 0); slide(K, s.cur, now.K, .35) || arrive(K, -60, 60); arrive(P, -90, 120); }
  else [P, C, K].forEach((el, i) => el?.animate([{ transform: 'translateY(14px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, delay: i * 50, easing: E, fill: 'backwards' }));
  // title and path follow
  head?.animate([{ transform: `translate(${dir === 'in' ? 24 : dir === 'out' ? -24 : 0}px, 6px) scale(.97)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.34,1.4,.64,1)' });
  const crumbs = $$('.eyebrow .crumb', view), last = crumbs[crumbs.length - 1];
  if (dir === 'in' && last) last.animate([{ transform: 'translateX(-12px) scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: 160, easing: 'cubic-bezier(.34,1.56,.64,1)', fill: 'backwards' });
}
/* moving the choice doesn't redraw the list: big folders stay quick */
function choose(id) {
  const old = $('.tc.cur .row.on', view); if (old) old.classList.remove('on');
  fid = id; const el = rowEl(id);
  if (el) { el.classList.add('on'); el.scrollIntoView({ block: 'nearest' }); }
  setPeek();
}
async function nav(id, dir, focus) {
  const n = ensure(id); if (!isDir(n)) return;
  const token = ++navToken;
  const slow = setTimeout(() => { if (token === navToken) document.body.style.cursor = 'progress'; }, 200);
  await Promise.all([load(id), n.parent ? load(n.parent) : null]);
  clearTimeout(slow); document.body.style.cursor = '';
  if (token !== navToken) return;
  cwd = id; fid = focus ?? null; finding = false; q = ''; fi = 0; render(dir);
}
function up() { const c = N(cwd); if (c.parent) nav(c.parent, 'out', c.id); else pulse($('h1', view)); }
function pulse(el) { if (!el || calm) return; el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], { duration: 240 }); }
function flipRows(mutate) {
  const before = new Map($$('[data-id]', view).map(e => [e.dataset.id, e.getBoundingClientRect()]));
  mutate();
  for (const e of $$('[data-id]', view)) {
    const b = before.get(e.dataset.id);
    if (!b) { if (!calm) e.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: 'ease-out' }); continue; }
    const a = e.getBoundingClientRect(), dx = b.left - a.left, dy = b.top - a.top;
    if ((dx || dy) && !calm) e.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 360, easing: 'cubic-bezier(.2,.9,.25,1.1)' });
  }
}
function fly(el, target, o = {}) {
  if (!el || calm) return;
  const r = el.getBoundingClientRect(), c = el.cloneNode(true); c.classList.add('fly'); c.classList.remove('on');
  Object.assign(c.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', margin: 0 });
  document.body.append(c);
  let end; if (target) { const t = target.getBoundingClientRect(); end = `translate(${t.left + t.width / 2 - (r.left + r.width / 2)}px,${t.top + t.height / 2 - (r.top + r.height / 2)}px) scale(${o.scale ?? .2}) rotate(-6deg)`; } else end = o.end;
  c.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-8px) scale(1.02)', opacity: 1, offset: .18 }, { transform: end, opacity: o.fade ?? .2 }], { duration: o.d || 560, easing: 'cubic-bezier(.5,0,.55,1)', fill: 'forwards' }).finished.then(() => c.remove());
}
function press(el, ms = 180) { if (!el) return; el.classList.add('down'); setTimeout(() => el.classList.remove('down'), ms); }
/* reload what changed, then redraw with rows gliding to their new places */
async function refresh(ids, after) {
  forget(...ids);
  await Promise.all([...new Set([cwd, N(cwd)?.parent, ...ids].filter(Boolean))].filter(id => id === cwd || id === N(cwd)?.parent).map(load));
  flipRows(() => { after?.(); finding ? findRefresh() : render(); });
}
async function guarded(fn) { if (busy) return; busy = true; try { await fn(); } catch (e) { toast(String(e), null, true); } finally { busy = false; } }

/* ---------- moving: Carry ---------- */
function why(id, pid) {
  const n = ensure(id), t = ensure(pid);
  if (!isDir(t) || t.type === 'root') return 'Things can’t go here. Open a drive or folder first.';
  if (within(t, n)) return `${n.name} can’t go inside itself`;
  if (n.parent === pid) return `${n.name} is already here`;
  return '';
}
function act(msg, undoFn) { undo.push(undoFn); toast(msg, () => { const i = undo.lastIndexOf(undoFn); if (i > -1) { undo.splice(i, 1); guarded(undoFn); } hideToast(); }); }
function toggleCarry() {
  const n = focused(); if (!n) return toast('Nothing here to pick up', null, true);
  if (n.type !== 'file' && n.type !== 'folder') return toast('Drives stay where they are', null, true);
  if (carry.includes(n.id)) { carry = carry.filter(x => x !== n.id); finding ? findRefresh() : render(); dock(); toast(`Put ${n.name} back`); return; }
  fly(rowEl(n.id), $('#tray'), { scale: .25 });
  carry.push(n.id);
  setTimeout(() => {
    finding ? findRefresh() : render(); dock(); press($('#tray'));
    const s = $$('#tray .cd.mini').pop(); if (s && !calm) s.animate([{ transform: 'translateY(-28px) scale(1.25)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.34,1.56,.64,1)' });
  }, dur(380));
}
/* drop everything: carrying never moved anything, so each card just flies home and the hand empties */
function dropAll() {
  if (!carry.length) return toast('You aren’t carrying anything', null, true);
  const was = [...carry], cards = $$('#tray .cd.mini');
  if (!calm) cards.forEach((c, i) => {
    const row = rowEl(was[was.length - cards.length + i]);
    const r = c.getBoundingClientRect(), t = row?.getBoundingClientRect();
    const end = t ? `translate(${t.left + 40 - r.left}px,${t.top + t.height / 2 - r.top - r.height / 2}px) scale(.6) rotate(0deg)` : 'translateY(-36px) scale(.7)';
    const f = c.cloneNode(true); Object.assign(f.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', bottom: 'auto', margin: 0, zIndex: 80, rotate: c.style.rotate });
    document.body.append(f);
    f.animate([{ transform: 'none', opacity: 1 }, { transform: end, opacity: 0 }], { duration: 460, delay: i * 40, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' }).finished.then(() => f.remove());
  });
  carry = [];
  setTimeout(() => { finding ? findRefresh() : render(); dock(); }, dur(120));
  const msg = was.length === 1 ? `Dropped ${ensure(was[0]).name}. It’s still where it was` : `Dropped ${was.length} things. They’re still where they were`;
  act(msg, async () => { carry = [...was, ...carry.filter(x => !was.includes(x))]; finding ? findRefresh() : render(); dock(); });
}
function putDown() {
  if (!carry.length) return toast('You aren’t carrying anything', null, true);
  guarded(async () => {
    if (finding) { finding = false; q = ''; }
    const dest = cwd, ok = carry.filter(id => !why(id, dest)), skip = carry.filter(id => why(id, dest));
    if (!ok.length) return toast(why(carry[0], dest), null, true);
    const chips = $$('#tray .cd.mini').map(t => t.getBoundingClientRect());
    const res = await call('move_items', { items: ok, dest });
    const moved = res.filter(r => r.to), failed = res.filter(r => r.error);
    const froms = moved.map(r => ensure(r.from).parent);
    moved.forEach(r => learn(lastSeg(r.to), dest));
    moved.forEach(r => nodes.delete(r.from));
    carry = [...skip, ...failed.map(r => r.from)];
    await refresh([dest, ...froms], () => { if (moved[0]) fid = moved[0].to; });
    if (!calm) moved.forEach((m, i) => {
      const el = rowEl(m.to), r = chips[Math.min(i, chips.length - 1)]; if (!el || !r) return; const a = el.getBoundingClientRect();
      el.animate([{ transform: `translate(${r.left - a.left}px,${r.top - a.top}px) scale(.4) rotate(-6deg)`, opacity: .3 }, { transform: 'none', opacity: 1 }], { duration: 480, delay: i * 50, easing: 'cubic-bezier(.2,.9,.25,1.15)', fill: 'backwards' });
    });
    dock();
    if (!moved.length) return toast(failed[0]?.error || 'Nothing moved', null, true);
    const msg = `Put down ${moved.length === 1 ? lastSeg(moved[0].to) : moved.length + ' things'} in ${title(N(dest))}` + (failed.length ? `. ${failed[0].error}` : '') + (skip.length ? `. Still carrying ${skip.length}.` : '');
    act(msg, async () => {
      await call('move_back', { pairs: moved.map(m => [m.to, m.from]) });
      moved.forEach(m => nodes.delete(m.to));
      await refresh([dest, ...froms]);
      toast('Undone');
    });
  });
}

/* ---------- rename, new folder, Recycle Bin (keys only) ---------- */
function trash() {
  const n = focused(); if (!n || (n.type !== 'file' && n.type !== 'folder')) return;
  guarded(async () => {
    fly(rowEl(n.id), null, { end: 'translateY(40px) scale(.6) rotate(-6deg)', fade: 0, d: 380 });
    await call('trash_items', { paths: [n.id] });
    const from = n.parent, path = n.id;
    carry = carry.filter(x => x !== path); nodes.delete(path);
    await new Promise(r => setTimeout(r, dur(160)));
    await refresh([from]);
    act(`Moved ${n.name} to the Recycle Bin`, async () => { await call('restore_items', { paths: [path] }); await refresh([from], () => { fid = path; }); toast('Undone'); });
  });
}
function newFolder() {
  const c = N(cwd); if (c.type === 'root') return toast('Folders go inside a drive', null, true);
  guarded(async () => {
    finding = false; q = '';
    const path = await call('new_folder', { dir: cwd });
    await refresh([cwd], () => { fid = path; });
    undo.push(async () => { await call('trash_items', { paths: [path] }); nodes.delete(path); await refresh([cwd]); });
    setTimeout(() => rename(), dur(200));
  });
}
function rename() {
  const n = focused(), el = n && rowEl(n.id); if (!el || (n.type !== 'file' && n.type !== 'folder')) return;
  const span = $('.nm', el), inp = document.createElement('input'); inp.className = 'ren'; inp.id = 'ren'; inp.value = n.name; inp.setAttribute('aria-label', 'New name');
  span.replaceWith(inp); inp.focus(); const dot = n.type === 'file' ? n.name.lastIndexOf('.') : -1; inp.setSelectionRange(0, dot > 0 ? dot : n.name.length);
  let done = false;
  const bad = v => !v ? 'Give it a name' : /[\\/:*?"<>|]/.test(v) ? 'Names can’t use \\ / : * ? " < > |' : /[. ]$/.test(v) ? 'Names can’t end with a dot or space' : list(N(n.parent)).some(x => x !== n && x.name.toLowerCase() === v.toLowerCase()) ? 'Something here already has that name' : '';
  const commit = () => {
    if (done) return true; const v = inp.value.trim(); if (v === n.name) { done = true; render(); return true; }
    const err = bad(v); if (err) { inp.classList.add('bad'); pulse(inp); toast(err, null, true); return false; }
    done = true;
    const old = n.name, oldPath = n.id, dirId = n.parent;
    guarded(async () => {
      const np = await call('rename_item', { path: oldPath, name: v });
      nodes.delete(oldPath); carry = carry.map(x => x === oldPath ? np : x);
      await refresh([dirId], () => { fid = np; });
      act(`Renamed to ${v}`, async () => { const back = await call('rename_item', { path: np, name: old }); nodes.delete(np); carry = carry.map(x => x === np ? back : x); await refresh([dirId], () => { fid = back; }); toast('Undone'); });
    }).then(() => { if (N(oldPath)) render(); });
    return true;
  };
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); commit(); } if (e.key === 'Escape') { done = true; render(); } });
  inp.addEventListener('input', () => inp.classList.remove('bad'));
  inp.addEventListener('blur', () => { if (!done && !commit()) { done = true; render(); } });
}
/* opening a file: the tile hops and sends out a ring in its own colour, the toast
   says so at once, and Windows is asked a beat later, so the motion is under way
   before the other app takes the screen */
function openItem(n) {
  const row = $$('.row[data-id]', view).find(e => e.dataset.id === n.id);
  toast(`Opening ${n.name}`);
  launch(row);
  const go = () => call('open_item', { path: n.id }).catch(e => toast(String(e), null, true));
  if (calm || !row) go(); else setTimeout(go, 140);
}
function launch(row) {
  if (!row || calm) return;
  const t = $('.tile', row); if (!t) return;
  const r = t.getBoundingClientRect(), ring = document.createElement('span');
  ring.className = 'launch';
  Object.assign(ring.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', borderColor: getComputedStyle(t).backgroundColor });
  document.body.append(ring);
  ring.animate([{ transform: 'scale(1)', opacity: .8 }, { transform: 'scale(2.4)', opacity: 0 }], { duration: 420, easing: 'cubic-bezier(.2,.7,.2,1)' }).onfinish = () => ring.remove();
  t.animate([{ transform: 'none' }, { transform: 'translateY(-3px) scale(1.2)', offset: .4 }, { transform: 'none' }], { duration: 360, easing: 'cubic-bezier(.34,1.56,.64,1)' });
  row.animate([{ transform: 'none' }, { transform: 'scale(.985)', offset: .35 }, { transform: 'none' }], { duration: 280, easing: 'ease-out' });
}
/* when another app takes focus, finish any motion in flight instead of leaving it
   frozen halfway to resume when you come back */
addEventListener('blur', () => {
  $$('.launch').forEach(e => e.remove());
  for (const a of document.getAnimations()) { const it = a.effect?.getTiming?.().iterations; if (it !== Infinity) try { a.finish(); } catch {} }
});

/* ctrl C: put the carried files (or the chosen one) on the clipboard as real files */
function copyOut() {
  const ids = carry.length ? [...carry] : [focused()].filter(f => f && f.type !== 'root' && f.type !== 'drive').map(f => f.id);
  if (!ids.length) return toast('Nothing to copy', null, true);
  call('copy_files', { paths: ids }).then(n => {
    toast(n === 1 ? `Copied ${ensure(ids[0]).name}. Paste it anywhere with ctrl V` : `Copied ${n} things. Paste them anywhere with ctrl V`);
    if (carry.length) press($('#tray'));
    else { const r = $$('.row[data-id]', view).find(e => e.dataset.id === ids[0]); if (r && !calm) r.animate([{ transform: 'none' }, { transform: 'scale(.98)' }, { transform: 'none' }], { duration: 200 }); }
  }).catch(e => toast(String(e), null, true));
}

/* ---------- triage: tidy a folder one file at a time ----------
   Each loose file comes up as a big card. 1–5 (or ↑↓ + enter) sends it to a place,
   space picks it up, del recycles it, → leaves it for later, ctrl Z undoes. */
let tri = null;
const LEARN_KEY = 'pebble-learn';
function learned() { try { return JSON.parse(localStorage.getItem(LEARN_KEY) || '{}'); } catch (e) { return {}; } }
/* remember where files of each extension get put, so suggestions get better with use */
function learn(name, dest) {
  const e = (/\.([^.]+)$/.exec(name) || [])[1]?.toLowerCase(); if (!e) return;
  const L = learned(); L[e] = L[e] || {}; L[e][dest] = (L[e][dest] || 0) + 1;
  try { localStorage.setItem(LEARN_KEY, JSON.stringify(L)); } catch (x) { }
}
const KPLACE = { img: 'pictures', audio: 'music', video: 'videos', doc: 'documents', sheet: 'documents' };
function suggest(n, from) {
  const L = learned()[ext(n)];
  if (L) { const best = Object.entries(L).filter(([d]) => lc(d) !== lc(from)).sort((a, b) => b[1] - a[1])[0]; if (best) return best[0]; }
  const k = kind(n);
  if (k === 'app' && Date.now() - (n.mtime || 0) > 14 * DAY) return 'bin'; // an installer you already ran
  const p = PLACES[KPLACE[k]]; return p && lc(p) !== lc(from) ? p : null;
}
async function triStart() {
  const dir = cwd, c = N(dir);
  if (!c || c.type === 'root') return toast('Open a folder first, then tidy it', null, true);
  forget(dir); await load(dir);
  const files = list(N(dir)).filter(n => n.type === 'file').sort((a, b) => (b.mtime || 0) - (a.mtime || 0));
  if (!files.length) return toast(`No loose files in ${title(c)} to tidy`);
  const sug = new Map(files.map(n => [n.id, suggest(n, dir)]));
  // the five places stay put for the whole session, so the number keys never move:
  // the places these files most want first, then the usual ones
  const want = {}; for (const s of sug.values()) if (s && s !== 'bin') want[s] = (want[s] || 0) + 1;
  const slots = Object.keys(want).sort((a, b) => want[b] - want[a]);
  for (const k of ['documents', 'pictures', 'music', 'videos', 'desktop']) { const p = PLACES[k]; if (p && lc(p) !== lc(dir) && !slots.some(s => lc(s) === lc(p))) slots.push(p); }
  slots.length = Math.min(5, slots.length);
  finding = false; q = '';
  tri = { dir, total: files.length, queue: files.map(n => n.id), sug, slots, sel: null, hist: [], log: [] };
  renderTri(true);
}
const triCur = () => tri?.queue.length ? N(tri.queue[0]) : null;
function triAt() {
  const n = triCur(); if (!n) return 0; if (tri.sel != null) return tri.sel;
  const s = tri.sug.get(n.id); if (s === 'bin') return tri.slots.length;
  const i = tri.slots.findIndex(p => lc(p) === lc(s || '')); return i < 0 ? 0 : i;
}
function renderTri(deal) {
  const c = ensure(tri.dir), n = triCur(), left = tri.queue.length, pct = Math.round((tri.total - left) / tri.total * 100);
  const head = `<div class="titlecard trihead"><div class="nmw"><span class="label">Tidy up, one at a time</span><h1>${esc(title(c))}</h1></div><div class="triprog"><span class="readout">${left ? `${pad(left)} LEFT OF ${pad(tri.total)}` : `ALL ${pad(tri.total)} SORTED`}</span><div class="tbar"><i style="width:${pct}%"></i></div></div></div>`;
  let stage;
  if (n) {
    const at = triAt(), sug = tri.sug.get(n.id), max = tri.slots.length;
    const behind = tri.queue.slice(1, 3).map(N).filter(Boolean).reverse();
    stage = `<div class="tristage"><div class="tricard"><div class="trideck">${behind.map((b, i, a) => `<div class="cd triback" style="--c:var(--${colorOf(b)});--k:${a.length - i}"></div>`).join('')}${cardBig(n)}</div><p class="triname">${esc(n.name)}</p></div>
      <div class="tridests"><span class="label">Send it to</span>${tri.slots.map((p, i) => { const d = ensure(p); return `<button class="row tdest${at === i ? ' on' : ''}" data-slot="${i}" style="--c:var(--${colorOf(d)})"><kbd>${i + 1}</kbd>${tile(d)}<span class="nmw"><span class="nm">${esc(d.name)}</span><span class="sub">${esc(chain(N(d.parent)).slice(-2).map(crumbName).join(' › '))}</span></span>${lc(sug || '') === lc(p) ? '<span class="tag sig">Suggested</span>' : '<span></span>'}</button>`; }).join('')}
      <div class="triacts"><button class="tact" data-t="carry"><kbd>space</kbd>Pick up</button><button class="tact${at === max ? ' on' : ''}${sug === 'bin' ? ' sug' : ''}" data-t="bin"><kbd>del</kbd>Recycle Bin</button><button class="tact" data-t="later"><kbd>→</kbd>Later</button></div></div></div>`;
  } else {
    const cnt = w => tri.log.filter(r => r.kind === w).length;
    stage = `<div class="tristage done"><div class="trisum"><span class="label">All done</span><p class="tribig">${esc(title(c))} is clear</p><p>${cnt('send')} sent to their places, ${cnt('bin')} in the Recycle Bin, ${cnt('carry')} in hand and ${cnt('later')} left for later. Ctrl Z still undoes.</p><button class="btn sig" data-t="exit">Back to ${esc(title(c))}</button></div>
      <div class="trilog"><span class="label">Where everything went</span>${tri.log.map(r => `<div class="row">${tile(r.n)}<span class="nmw"><span class="nm">${esc(r.n.name)}</span></span><span></span><span class="meta">${esc(r.where)}</span></div>`).join('')}</div></div>`;
  }
  view.innerHTML = `<div class="col tri${deal ? ' deal' : ''}">${eyebrow(c)}<div class="titlerow">${head}</div>${stage}</div>`;
  dock();
}
function triFly(card, target, mode) {
  if (!card || calm) return;
  const end = mode === 'bin' ? 'translate(-30px,260px) rotate(-16deg) scale(.4)' : mode === 'later' ? 'translate(-150px,20px) rotate(-10deg) scale(.8)' : null;
  fly(card, target, { end, scale: .18, fade: 0, d: 420 }); card.style.visibility = 'hidden';
}
function triAct(what, slot) {
  const n = triCur(); if (!n) return;
  guarded(async () => {
    const card = $('.tricard .cd.big', view), rec = { id: n.id, n: { ...n }, kind: what };
    let msg;
    if (what === 'send') {
      const dest = tri.slots[slot]; if (!dest) return;
      const r = (await call('move_items', { items: [n.id], dest }))[0];
      if (!r?.to) {
        toast(r?.error || 'Couldn’t move it', null, true);
        if (/isn.t there/.test(r?.error || '')) { tri.queue.shift(); renderTri(true); }
        return;
      }
      triFly(card, $(`.tdest[data-slot="${slot}"]`, view));
      Object.assign(rec, { to: r.to, dest, where: ensure(dest).name });
      nodes.delete(n.id); forget(dest); learn(n.name, dest);
      msg = `Sent ${n.name} to ${rec.where}`;
    } else if (what === 'bin') {
      await call('trash_items', { paths: [n.id] });
      triFly(card, null, 'bin'); nodes.delete(n.id); carry = carry.filter(x => x !== n.id);
      rec.where = 'Recycle Bin'; msg = `${n.name} is in the Recycle Bin`;
    } else if (what === 'later') {
      triFly(card, null, 'later'); rec.where = 'Left for later'; msg = `${n.name} can wait`;
    } else if (what === 'carry') {
      triFly(card, $('#tray')); if (!carry.includes(n.id)) carry.push(n.id);
      rec.where = 'In hand'; msg = `Picked up ${n.name}. Put it down anywhere after`;
    }
    tri.queue.shift(); tri.sel = null; tri.hist.push(rec); tri.log.push(rec);
    await new Promise(r => setTimeout(r, dur(260)));
    renderTri(true);
    toast(msg, () => { hideToast(); triUndo(); });
  });
}
function triUndo() {
  const r = tri?.hist.pop(); if (!r) return toast('Nothing to undo');
  guarded(async () => {
    if (r.kind === 'send') { await call('move_back', { pairs: [[r.to, r.id]] }); nodes.delete(r.to); forget(r.dest); }
    if (r.kind === 'bin') await call('restore_items', { paths: [r.id] });
    if (r.kind === 'carry') carry = carry.filter(x => x !== r.id);
    nodes.set(r.id, { ...r.n });
    tri.log = tri.log.filter(x => x !== r); tri.queue.unshift(r.id); tri.sel = null;
    renderTri(true); toast(`Put ${r.n.name} back`);
  });
}
function triExit(to) {
  const d = tri.dir; tri = null; forget(d);
  nav(to || d, 'side');
}
function triKey(e) {
  const k = e.key, ctl = e.ctrlKey || e.metaKey;
  if (k === '?') { e.preventDefault(); openHelp(); return; }
  if (ctl && lc(k) === 'z') { e.preventDefault(); triUndo(); return; }
  if (k === 'Escape') { e.preventDefault(); triExit(); return; }
  const n = triCur();
  if (!n) { if (k === 'Enter') { e.preventDefault(); triExit(); } return; }
  const max = tri.slots.length;
  if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); tri.sel = (triAt() + (k === 'ArrowDown' ? 1 : max)) % (max + 1); renderTri(); return; }
  if (k === 'Enter') { e.preventDefault(); if (e.repeat) return; const a = triAt(); a === max ? triAct('bin') : triAct('send', a); return; }
  if (/^[1-9]$/.test(k) && +k <= max) { e.preventDefault(); triAct('send', +k - 1); return; }
  if (k === ' ') { e.preventDefault(); triAct('carry'); return; }
  if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); triAct('bin'); return; }
  if (k === 'ArrowRight') { e.preventDefault(); triAct('later'); return; }
  if (ctl && lc(k) === 'o') { e.preventDefault(); openItem(n); return; }
  if (ctl && lc(k) === 'c') { e.preventDefault(); call('copy_files', { paths: [n.id] }).then(() => toast(`Copied ${n.name}. Paste it anywhere with ctrl V`)).catch(x => toast(String(x), null, true)); }
}
const tidyHere = () => { const p = placeOf(N(cwd) || {}); return p === 'downloads' || p === 'desktop' || /^screenshots$/i.test(N(cwd)?.name || ''); };

/* ---------- dock ---------- */
function dock() {
  let k;
  if (tri) k = triCur() ? [['↑↓', 'choose'], ['↵', 'send'], [`1–${tri.slots.length}`, 'send to'], ['space', 'pick up', 1], ['del', 'bin', 1], ['→', 'later', 1], ['ctrl O', 'open'], ['ctrl Z', 'undo'], ['esc', 'done']] : [['↵', 'back to folder'], ['ctrl Z', 'undo']];
  else {
    k = finding ? [['↵', 'go there'], ['ctrl O', 'open file'], ['space', 'pick up']] : [['↑↓', 'choose'], ['→', 'open'], ['←', 'back'], ['type', 'to find'], ['space', 'pick up']];
    k.push(['⇧ space', 'put down']); if (carry.length) k.push(['ctrl C', 'copy']); if (carry.length) k.push([finding ? 'esc esc' : 'esc', 'drop all']); if (!finding && tidyHere()) k.push(['ctrl T', 'tidy up']); k.push(['?', 'all keys']);
  }
  dockEl.innerHTML = `<div class="dockbar"><div class="keys">${k.map(([a, b, x]) => `<span${x ? ' class="onbtn"' : ''}><kbd>${a}</kbd>${b}</span>`).join('')}</div>
    <div id="tray"><span class="label">Carrying</span><span class="readout">${pad(carry.length)}</span>${carry.length && tri ? handHTML(carry) : ''}${carry.length && !tri ? `${handHTML(carry)}<button class="btn sm quiet" id="drop" title="Drop everything (esc)">Drop all</button><button class="btn sm sig" id="put">Put down here</button>` : ''}</div></div>`;
  fitDock();
}
// the dock stays one line: in a small window the least needed key hints step aside (arrows first, then from the end; ? stays)
function fitDock() {
  const keys = dockEl.querySelector('.keys'); if (!keys) return;
  const sp = [...keys.children]; sp.forEach(x => x.style.display = '');
  const low = /^(choose|open|back|send)$/;
  const order = [...sp.filter(x => low.test(x.lastChild.textContent)), ...sp.filter(x => !low.test(x.lastChild.textContent)).reverse()].filter(x => x.lastChild.textContent !== 'all keys');
  for (const x of order) { if (keys.scrollWidth <= keys.clientWidth + 1) break; x.style.display = 'none'; }
  document.documentElement.style.setProperty('--dockh', dockEl.offsetHeight + 'px');
}

/* ---------- slips ---------- */
let scrim = null;
function openSlip(html) {
  closeSlip(); scrim = document.createElement('div'); scrim.className = 'scrim'; scrim.innerHTML = `<div class="slip" role="dialog" aria-modal="true">${html}</div>`; document.body.append(scrim);
  const s = $('.slip', scrim); if (!calm) { scrim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 }); s.animate([{ opacity: 0, transform: 'translateY(14px) scale(.98)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.34,1.4,.64,1)' }); }
  scrim.addEventListener('mousedown', e => { if (e.target === scrim) closeSlip(); }); return s;
}
function closeSlip() { if (!scrim) return; scrim.remove(); scrim = null; if (finding) $('#q')?.focus({ preventScroll: true }); }
function openHelp() {
  const rows = [['↑ ↓', 'Choose'], ['→ or enter', 'Open a folder (enter on a file opens it in its usual app)'], ['← or ⌫', 'Step back out'], ['type', 'Find anything inside this folder'], ['esc', 'Close find, back to the trail'],
    ['ctrl O', 'Open the chosen file in its usual app (works from find results too)'], ['ctrl Home', 'Back to the top: This PC'], ['ctrl T', 'Tidy this folder one file at a time (great for Downloads and Desktop)'], ['ctrl C', 'Copy what you’re carrying (or the chosen file), then paste it into any app with ctrl V'], ['space', 'Pick up, or put back'], ['⇧ space', 'Put down everything you’re carrying here'], ['esc', 'Drop everything you’re carrying (it stays where it was)'], ['F2', 'Rename'], ['ctrl ⇧ N', 'New folder'], ['del', 'Move to Recycle Bin'], ['ctrl Z', 'Undo'], ['F5', 'Refresh'], ['?', 'This sheet']];
  const s = openSlip(`<div class="label">All keys</div><div class="helpgrid">${rows.map(([k, t]) => `<kbd>${k}</kbd><span>${t}</span>`).join('')}</div><div class="acts"><button class="toggle" id="mot" aria-pressed="${!calm}"><span class="sw"></span>Motion</button><button class="toggle" id="gls" aria-pressed="${!document.documentElement.classList.contains('solid')}" style="margin-right:auto"><span class="sw"></span>Glass</button><button class="btn ink" data-x="done">Close</button></div>`);
  $('[data-x=done]', s).focus();
  s.addEventListener('click', e => {
    if (e.target.dataset.x === 'done') closeSlip();
    const m = e.target.closest('#mot'); if (m) { calm = !calm; m.setAttribute('aria-pressed', !calm); applyCalm(); save(); }
    const g = e.target.closest('#gls'); if (g) { const solid = document.documentElement.classList.toggle('solid'); g.setAttribute('aria-pressed', !solid); localStorage.setItem('pebble-solid', solid ? '1' : ''); }
  });
}

/* ---------- toast ---------- */
let tT = 0;
function toast(msg, fn, isBad) {
  const t = $('#toast'); $('#tmsg').textContent = msg; const b = $('#tundo'); b.textContent = fn ? 'Undo' : ''; b.onclick = fn || null; t.classList.toggle('bad', !!isBad);
  t.classList.remove('show'); void t.offsetWidth; t.classList.add('show'); clearTimeout(tT); tT = setTimeout(hideToast, fn ? 6000 : 2600);
}
function hideToast() { $('#toast').classList.remove('show'); }

/* ---------- keyboard ---------- */
document.addEventListener('keydown', e => {
  if (e.target.id === 'ren') return;
  if (scrim) { if (e.key === 'Escape') { e.preventDefault(); closeSlip(); } return; }
  if (tri) { triKey(e); return; }
  const k = e.key, ctl = e.ctrlKey || e.metaKey;
  if (ctl && lc(k) === 't') { e.preventDefault(); triStart(); return; }
  if (k === '?') { e.preventDefault(); openHelp(); return; }
  if (k === 'F5' || (ctl && k.toLowerCase() === 'r')) { e.preventDefault(); refresh([cwd, N(cwd)?.parent]); return; }
  if (ctl && k.toLowerCase() === 'z') { e.preventDefault(); const f = undo.pop(); if (f) guarded(f); else toast('Nothing to undo'); return; }
  if (ctl && e.shiftKey && k.toLowerCase() === 'n') { e.preventDefault(); newFolder(); return; }
  if (k === 'F2') { e.preventDefault(); rename(); return; }
  if (ctl && k.toLowerCase() === 'o') { e.preventDefault(); const f = focused(); if (!f) return toast('Nothing chosen to open', null, true); if (f.type === 'root') return; openItem(f); return; }
  if (ctl && k.toLowerCase() === 'c' && !getSelection().toString()) { e.preventDefault(); copyOut(); return; }
  if (ctl && k === 'Home') { e.preventDefault(); if (cwd === ROOT) pulse($('h1', view)); else nav(ROOT, 'out', chain(N(cwd))[1]?.id); return; }
  if (k === ' ') { e.preventDefault(); e.shiftKey ? putDown() : toggleCarry(); return; }
  if (finding) {
    if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); if (fres.length) { fi = Math.max(0, Math.min(fres.length - 1, fi + (k === 'ArrowDown' ? 1 : -1))); findRefresh(); } return; }
    if (k === 'Enter') { e.preventDefault(); const f = fres[fi]?.n; if (f) goTo(f); return; }
    if (k === 'Escape' || (k === 'Backspace' && !q)) { e.preventDefault(); stopFind(); return; }
    if (k === 'Delete' && !q) { e.preventDefault(); trash(); return; }
    return;
  }
  const items = list(N(cwd)), i = items.findIndex(n => n.id === fid);
  if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); if (items.length) choose(items[Math.max(0, Math.min(items.length - 1, i + (k === 'ArrowDown' ? 1 : -1)))].id); return; }
  if (k === 'PageDown' || k === 'PageUp') { e.preventDefault(); if (items.length) choose(items[Math.max(0, Math.min(items.length - 1, i + (k === 'PageDown' ? 10 : -10)))].id); return; }
  if (k === 'Home' || k === 'End') { e.preventDefault(); if (items.length) choose(items[k === 'Home' ? 0 : items.length - 1].id); return; }
  if (k === 'ArrowRight' || k === 'Enter') { e.preventDefault(); const f = N(fid); if (!f) return; if (isDir(f)) nav(f.id, 'in'); else if (!e.repeat) openItem(f); return; }
  if (k === 'ArrowLeft' || k === 'Backspace') { e.preventDefault(); up(); return; }
  if (k === 'Delete') { e.preventDefault(); trash(); return; }
  if (k === 'Escape') { e.preventDefault(); if (carry.length) dropAll(); return; }
  if (k.length === 1 && /\S/.test(k) && !ctl && !e.altKey) { e.preventDefault(); startFind(k); }
});
view.addEventListener('input', e => { if (e.target.id === 'q') { q = e.target.value; fi = 0; findRefresh(true); } });

/* ---------- mouse (works, never required) ---------- */
view.addEventListener('click', e => {
  if (tri) {
    const g = e.target.closest('[data-go]'); if (g) return triExit(g.dataset.go);
    const sl = e.target.closest('[data-slot]'); if (sl) return triAct('send', +sl.dataset.slot);
    const t = e.target.closest('[data-t]'); if (t) return t.dataset.t === 'exit' ? triExit() : triAct(t.dataset.t);
    return;
  }
  if (e.target.closest('input')) return;
  const g = e.target.closest('[data-go]'); if (g) { const t = N(g.dataset.go); nav(t.id, within(N(cwd), t) ? 'out' : 'in'); return; }
  const r = e.target.closest('.row,.dk'); if (!r) return; const id = r.dataset.id;
  if (r.closest('.par')) { nav(id, 'side'); return; }
  if (r.closest('.peek')) { const f = focused(); nav(f.id, 'in', id); return; }
  if (finding) { fi = fres.findIndex(x => x.n.id === id); findRefresh(); $('#q').focus(); } else choose(id);
});
view.addEventListener('dblclick', e => {
  if (tri) return;
  const r = e.target.closest('.tc.cur .row'); if (!r) return; const n = N(r.dataset.id);
  if (finding) goTo(n); else if (isDir(n)) nav(n.id, 'in'); else openItem(n);
});
dockEl.addEventListener('click', e => { if (e.target.closest('#put')) putDown(); if (e.target.closest('#drop')) dropAll(); });
$('#helpBtn').onclick = openHelp;
$('#wMin').onclick = () => win?.minimize();
$('#wMax').onclick = () => win?.toggleMaximize();
$('#wClose').onclick = () => win ? win.close() : toast('Close the browser tab to leave');
addEventListener('resize', fitDock);
/* coming back to the window: pick up changes made elsewhere */
addEventListener('focus', () => { if (!tri && !finding && !busy && !$('#ren') && !scrim) refresh([cwd, N(cwd)?.parent]); });

/* ---------- boot ---------- */
function applyCalm() { document.documentElement.classList.toggle('calm', calm); }
function save() { try { localStorage.setItem('pebble-v1', JSON.stringify({ calm })); } catch (e) { } }
async function start() {
  if (localStorage.getItem('pebble-solid')) document.documentElement.classList.add('solid');
  calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  try { const s = JSON.parse(localStorage.getItem('pebble-v1') || 'null'); if (s) calm = !!s.calm; } catch (e) { }
  applyCalm();
  PLACES = await call('places').catch(() => ({}));
  PLACEKEY = Object.fromEntries(Object.entries(PLACES).map(([k, v]) => [lc(v), k]));
  ensure(ROOT); await load(ROOT);
  const first = PLACES.downloads || PLACES.home || ROOT;
  await nav(first, 'side');
}
start();

/* drag the hand out of the window: a real Windows drag, so the carried files
   can be dropped into another app (an email, a chat, Explorer). Copies only. */
dockEl.addEventListener('pointerdown', e => {
  const hand = e.target.closest('.handw'); if (!hand || !carry.length || e.button !== 0) return;
  const x0 = e.clientX, y0 = e.clientY;
  const move = m => {
    if (Math.hypot(m.clientX - x0, m.clientY - y0) < 6) return;
    stop(); press(hand);
    guarded(async () => { await call('drag_out', { paths: [...carry] }); });
  };
  const stop = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', stop); };
  addEventListener('pointermove', move); addEventListener('pointerup', stop);
});
