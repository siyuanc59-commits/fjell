/*
 * 向北走：练一分钟，就沿真实的步道往北走一分钟。从安卓版 Journey.kt、Scene.kt、Sun.kt、Records.kt 移植。
 * 进度按路程排，不按日历排，漏练不会留下空格。
 */
const LAYERS = 5, PTS = 121, FIRST = 50, TOTAL = 8313, DAY = 86400000;
let route = null, ys = null, loading = null;

const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
const num = (v, d = 0) => { const n = typeof v === 'string' && v.trim() === '' ? NaN : v == null ? NaN : Number(v); return Number.isFinite(n) ? n : d; };
const last = a => a[a.length - 1];

export function loadJourney() {
  return loading ||= (async () => {
    const get = async n => { const r = await fetch(new URL(n, import.meta.url)); if (!r.ok) throw new Error(n); return r; };
    const [j, v] = await Promise.all([get('journey.json').then(r => r.json()), get('views.bin').then(r => r.arrayBuffer())]);
    ys = new DataView(v); route = j; return j;
  })().catch(e => { loading = null; throw e; });
}

// ---------- 路程 ----------

/** 走到最北边以后，再一路走回来。 */
const place = min => { const m = min % (2 * TOTAL); return m <= TOTAL ? m : 2 * TOTAL - m; };
const back = min => min % (2 * TOTAL) > TOTAL;
const viewAt = min => clamp(Math.floor(place(min) / 30), 0, 277);
const stopAt = min => { const m = place(min); return route.stops.findLast(s => s.min <= m) || route.stops[0]; };
const kmAt = min => route.pkm[clamp(Math.floor(place(min) / 5), 0, route.pkm.length - 1)];
const elAt = min => route.pel[clamp(Math.floor(min / 5), 0, route.pel.length - 1)];
function onward(min) {
  const m = place(min), s = back(min) ? route.stops.findLast(x => x.min < m) : route.stops.find(x => x.min > m);
  return s ? `到${s.zh}还有 ${Math.max(1, Math.round(Math.abs(s.km - kmAt(min))))} 公里` : '到海边了';
}

const pad = n => String(n).padStart(2, '0');
const localDay = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
function dayMs(k) {
  if (!/^\d{4}-\d\d-\d\d$/.test(k)) return NaN;
  const t = Date.parse(k + 'T00:00:00Z');
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === k ? t : NaN;
}
/** 没有收工时刻的，当作英国当地晚上七点。 */
function seven(t) {
  const y = new Date(t).getUTCFullYear();
  const sunday = m => { const d = new Date(Date.UTC(y, m + 1, 0)); return d.getTime() - d.getUTCDay() * DAY; };
  return t + (t >= sunday(2) && t < sunday(9) ? 18 : 19) * 3600000;
}

/**
 * 每个练完的日子走到哪。每条记录除了 done、at、min，还可以带：
 * gym 去健身房练的，多算 21 分钟热身和路程；rare 有重量跨过整十公斤，夜里会有极光；view 练完时定格的风景编号。
 */
export function steps(logs, today = localDay()) {
  if (!route) return [];
  let pos = 0; const out = [];
  for (const k of Object.keys(logs || {}).sort()) {
    const log = logs[k], t = dayMs(k);
    if (!log || log.done !== true || !Number.isFinite(t) || k > today) continue;
    // 只记了“去过了”、没有时长的，按来回的路算 16 分钟。
    const own = num(log.min); let m = own > 0 ? Math.min(Math.ceil(own) + (log.gym ? 21 : 0), 150) : 16;
    if (pos === 0) m = Math.max(m, FIRST);
    const from = pos; pos += m;
    const at = num(log.at), v = num(log.view, -1), view = Number.isInteger(v) && v >= 0 && v < route.views.length ? v : viewAt(pos), stop = stopAt(pos);
    out.push({
      date: k, stop, pos, km: kmAt(pos), from, to: pos, min: m, view, at: at > 0 && at < 8.64e15 ? at : seven(t), rare: !!log.rare,
      see: (route.views[view].p || []).map(p => route.peaks[p[0]]?.zh).filter(z => z && z !== stop.zh), onward: onward(pos),
    });
  }
  return out;
}

export function headline(list) {
  const s = last(list || []);
  return s && route ? { title: stopAt(s.pos).zh, line: `向北走了 ${Math.floor(kmAt(s.pos))} 公里，${onward(s.pos)}` }
    : { title: '从这里出发', line: '练多久，就向北走多久。第一站是亚瑟王座' };
}

/** 首页那张小卡片。go 是上一站到下一站走了多少，0 到 1。 */
export function todayCard(list) {
  const s = last(list || []);
  if (!s || !route) return { title: '向北走', line: '练多久，就沿苏格兰的步道往北走多久。第一次练完，站上亚瑟王座', go: 0 };
  const h = place(s.pos), a = stopAt(s.pos).min, b = route.stops.find(x => x.min > h)?.min ?? TOTAL;
  return { title: `走到了${s.stop.zh}`, line: onward(s.pos), go: clamp((h - a) / Math.max(1, b - a), 0, 1) };
}

// ---------- 天色 ----------

const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
/** 爱丁堡的太阳：alt 高度（度），day 白天走到哪儿了。 */
function sunAt(ms) {
  const n = ms / DAY - 10957.5, g = rad((357.529 + .98560028 * n) % 360), q = (280.459 + .98564736 * n) % 360;
  const l = rad(q + 1.915 * Math.sin(g) + .020 * Math.sin(2 * g)), e = rad(23.439 - .00000036 * n);
  const ra = deg(Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l))), dec = Math.asin(Math.sin(e) * Math.sin(l));
  const sid = (280.46061837 + 360.98564736629 * n) % 360, h = ((sid - 3.19 - ra) % 360 + 540) % 360 - 180, la = rad(55.95);
  const alt = deg(Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(rad(h))));
  const c = (Math.sin(rad(-.83)) - Math.sin(la) * Math.sin(dec)) / (Math.cos(la) * Math.cos(dec)), half = deg(Math.acos(clamp(c, -1, 1)));
  return { alt, day: half ? clamp((h + half) / (2 * half), 0, 1) : 0, morning: h < 0 };
}
/** 月相：0 新月，0.5 满月。 */
const moonAt = ms => { const d = (Math.floor(ms / 1000) - 947182440) / 86400 / 29.530588853; return d - Math.floor(d); };

const hex = h => [h >> 16 & 255, h >> 8 & 255, h & 255, 1];
const air = (z, n, f, k, l, dark = false, aurora = false) => ({ zen: hex(z), low: hex(n), far: hex(f), near: hex(k), light: hex(l), dark, aurora });
const AIR = {
  dawn: air(0x5D748C, 0xECCDBA, 0xB2AAB0, 0x2C3A48, 0xFFECCD), day: air(0x688CA0, 0xD6E2E2, 0xA0B8C2, 0x2E4C5A, 0xFAF4E2),
  dusk: air(0x3E4E6C, 0xE2AA8C, 0x968696, 0x222C3C, 0xFFD6AA), night: air(0x142032, 0x547486, 0x567282, 0x0D1721, 0xF0F0E8, true),
  moon: air(0x1E2A46, 0x8092AC, 0x74849E, 0x161F31, 0xF6F3E6, true), aurora: air(0x0E1E2A, 0x3E7A70, 0x427070, 0x0A181E, 0xECF0E4, true, true),
};
function shot(view, at, rare) {
  const s = sunAt(at);
  if (s.alt < -8) return { air: rare ? AIR.aurora : Math.floor(at / DAY) % 2 === 0 ? AIR.night : AIR.moon, x: view % 3 === 0 ? .24 : .78, y: .2, phase: moonAt(at) };
  return { air: s.alt > 6 ? AIR.day : s.morning ? AIR.dawn : AIR.dusk, x: .16 + .68 * s.day, y: clamp(.56 - s.alt / 57 * .42, .12, .62), phase: null };
}

// ---------- 颜色 ----------

const css = (c, a = c[3]) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${+a.toFixed(4)})`;
const toLin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
const toByte = v => clamp((v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055) * 255, 0, 255);
function toLab(c) {
  const [r, g, b] = c.map(toLin);
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
}
/** 和 Compose 一样，在 Oklab 里调色。 */
function lerp(x, y, t) {
  if (t <= 0) return x; if (t >= 1) return y;
  const p = toLab(x), q = toLab(y), [L, a, b] = p.map((v, i) => v + (q[i] - v) * t);
  const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
  return [toByte(4.0767416621 * l - 3.3077115913 * m + .2309699292 * s), toByte(-1.2684380046 * l + 2.6097574011 * m - .3413193965 * s), toByte(-.0041960863 * l - .7034186147 * m + 1.707614701 * s), x[3] + (y[3] - x[3]) * t];
}
/** 主题给的颜色，借画布换成数字。 */
function parse(ctx, color) {
  const old = ctx.fillStyle; ctx.fillStyle = '#000'; ctx.fillStyle = String(color).trim(); const s = String(ctx.fillStyle); ctx.fillStyle = old;
  if (/^#[\da-f]{6}$/i.test(s)) return hex(parseInt(s.slice(1), 16));
  const n = (s.match(/[\d.]+/g) || []).map(Number); return n.length < 3 ? [0, 0, 0, 1] : [n[0], n[1], n[2], n[3] ?? 1];
}
function fade(ctx, y0, y1, ...stops) { const g = ctx.createLinearGradient(0, y0, 0, y1); for (const [o, c, a] of stops) g.addColorStop(o, css(c, a)); return g; }
function glow(ctx, x, y, r, ...stops) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); for (const [o, c, a] of stops) g.addColorStop(o, css(c, a)); ctx.fillStyle = g; dot(ctx, x, y, r); }
function dot(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }

/** 和 java.util.Random 同一串数，星星才会落在同样的地方。 */
function random(seed) {
  const M = (1n << 48n) - 1n; let s = (BigInt(seed) ^ 0x5DEECE66Dn) & M;
  return () => { s = (s * 0x5DEECE66Dn + 11n) & M; return Number(s >> 24n) / 16777216; };
}

// ---------- 风景 ----------

const CASTLE = [0, 1, 0, .62, .1, .62, .1, .45, .2, .45, .2, .2, .24, .1, .28, .2, .28, .38, .42, .38, .42, .5, .55, .5, .55, .28, .7, .28, .7, .55, .86, .55, .86, .72, 1, .72, 1, 1];
function skyline(view) {
  const out = new Float32Array(LAYERS * PTS), o = view * LAYERS * PTS * 2;
  for (let i = 0; i < out.length; i++) out[i] = ys.getUint16(o + i * 2) / 65535 * 1.25;
  return out;
}

/**
 * 只画画面，不画纸边。练完那一段路的过场用 opts：from 上次停下的风景编号，t 走到哪了（0 到 1）。
 * 画面比 tall 倍宽度还高时，山留在下面，多出来的都是天；邮票用 1.15。
 */
export function drawPostcard(ctx, w, h, step, { from, t = 1, tall = 1.02 } = {}) {
  if (!route || !step || !(w > 0 && h > 0)) return;
  const n = route.views.length, ok = v => Number.isInteger(v) && v >= 0 && v < n;
  const view = ok(step.view) ? step.view : viewAt(num(step.pos)), start = ok(from) ? from : view;
  t = clamp(num(t, 1), 0, 1);
  const a = skyline(start), b = skyline(view), s = shot(view, num(step.at), step.rare), c = s.air, va = route.views[start], vb = route.views[view];
  const hs = Math.min(h, w * tall), top = h - hs, y = v => top + v * hs, hor = y(.66);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip(); ctx.globalAlpha = 1;
  ctx.fillStyle = fade(ctx, 0, hor, [0, c.zen], [.5, lerp(c.zen, c.low, .42)], [1, c.low]); ctx.fillRect(0, 0, w, h);
  if (c.aurora) curtain(ctx, view, w, hor);
  const ox = s.x * w, oy = s.y * hor / .66, r = w * .042;
  if (c.dark) {
    const g = random(view + 31), count = Math.floor(34 * clamp(h / w, .6, 1.6));
    for (let i = 0; i < count; i++) {
      const x = g() * w, py = g() ** 1.2 * hor * .82, z = (.5 + g() * .7) * w / 420, al = .3 + g() * .55;
      if (Math.hypot(x - ox, py - oy) > r * 1.8) { ctx.fillStyle = `rgba(255,255,255,${al})`; dot(ctx, x, py, z); }
    }
  } else glow(ctx, ox, oy, w * .3, [0, c.light, .55], [.35, c.light, .2], [1, c.light, 0]);
  if (s.phase == null) { ctx.fillStyle = css(c.light); dot(ctx, ox, oy, r); } else moon(ctx, ox, oy, r, s.phase, c.light);

  for (let q = 0; q < LAYERS; q++) {
    water(ctx, va, q, 1 - t, c, w, h, y); water(ctx, vb, q, t, c, w, h, y);
    const col = lerp(c.far, c.near, (q / 4) ** .9), k = q * PTS; let lo = Infinity;
    ctx.beginPath(); ctx.moveTo(0, h);
    for (let i = 0; i < PTS; i++) { const v = y(a[k + i] + (b[k + i] - a[k + i]) * t); lo = Math.min(lo, v); ctx.lineTo(w * i / (PTS - 1), Math.min(v, h)); }
    ctx.lineTo(w, h); ctx.closePath();
    ctx.fillStyle = q <= 2 ? fade(ctx, lo, lo + hs * .42, [0, col], [1, lerp(col, c.low, .34)]) : css(col); ctx.fill();
    marks(ctx, va, q, 1 - t, col, c, w, a, y); marks(ctx, vb, q, t, col, c, w, b, y);
  }
  ctx.restore();
}

/** 极光：一条会打褶的光帘，由许多道竖直的光叠成。 */
function curtain(ctx, seed, w, h) {
  const g = random(seed * 7 + 3), green = hex(0x8FEBC0), violet = hex(0x8D7FD6), sin = Math.sin;
  for (let q = 0; q < 2; q++) {
    const a = g() * 6, b = g() * 6, n = 110, wide = w * (q ? .024 : .030), base = h * (q ? .5 : .74);
    for (let i = 0; i <= n; i++) {
      const s = i / n, x = w * (s * 1.3 - .15 + sin(s * 8 + a) * .085 + sin(s * 17 + b) * .02);
      const y = base + (sin(s * 4.6 + b) * .11 - s * .12) * h, up = h * (.34 + .16 * sin(s * 11 + a) + .07 * sin(s * 41));
      const al = (q ? .06 : .105) * (.62 + .38 * sin(s * 23 + b)) * Math.min(sin(Math.PI * clamp(s, .04, .96)), .7) / .7;
      // 安卓的渐变先乘透明度再过渡，紫到绿中间补几格，颜色才一样。
      const mid = [1, 2, 3].map(j => { const f = j / 4, p = .45 * (1 - f), o = p + f; return [.42 + .38 * f, violet.map((v, z) => (v * p + green[z] * f) / o), al * o]; });
      ctx.fillStyle = fade(ctx, y - up, y + h * .035, [0, violet, 0], [.42, violet, al * .45], ...mid, [.8, green, al], [.93, green, al * .8], [1, green, 0]);
      ctx.fillRect(x - wide / 2, y - up, wide, up + h * .035);
    }
  }
}

function water(ctx, v, q, al, c, w, h, y) {
  if (!v.w || Math.trunc(v.w[0]) !== q || al <= .01) return;
  const y1 = y(v.w[1]); if (y1 >= h) return;
  ctx.fillStyle = fade(ctx, y1, h, [0, lerp(c.low, c.far, .35), al], [1, lerp(c.low, c.near, .35), al]); ctx.fillRect(0, y1, w, h - y1);
}

function marks(ctx, v, q, al, col, c, w, line, y) {
  if (al <= .01) return;
  for (const m of v.m || []) {
    if (Math.trunc(+m[5]) !== q) continue;
    const x1 = m[1] * w, x2 = m[2] * w, yb = y(+m[3]), yt = y(+m[4]);
    ctx.beginPath();
    if (m[0] === 'forth_bridge') {
      // 三座塔加菱形桁架，塔心按真实比例。
      const bw = x2 - x1, bh = yb - yt, deck = yb - bh * .44;
      const l = (...p) => { ctx.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]); };
      for (const z of [.13, .5, .87]) {
        const x = x1 + bw * z, e = bw * .155, g = bw * .022;
        l(x - e, deck, x - g, yt, x + g, yt, x + e, deck, x + g * 1.6, yb); l(x - g * 1.6, yb, x - e, deck); l(x - g, yt, x - g * 1.6, yb); l(x + g, yt, x + g * 1.6, yb);
      }
      l(x1 - bw * .12, deck, x2 + bw * .12, deck);
      ctx.strokeStyle = css(lerp(col, c.near, .75), al); ctx.lineWidth = Math.max(bh * .045, w / 420); ctx.lineJoin = 'round'; ctx.lineCap = 'butt'; ctx.stroke();
    } else {
      const ch = Math.max(w * .024, (yb - yt) * 1.6), cw = Math.max(x2 - x1, ch * 2.4), left = (x1 + x2) / 2 - cw / 2;
      const g = y(line[q * PTS + clamp(Math.floor((+m[1] + +m[2]) / 2 * 120), 0, 120)]) + w * .008;
      for (let i = 0; i < CASTLE.length; i += 2) ctx.lineTo(left + cw * CASTLE[i], g - ch + ch * CASTLE[i + 1]);
      ctx.closePath(); ctx.fillStyle = css(lerp(col, c.near, .35), al); ctx.fill();
    }
  }
}

/** 真实月相：亮边半圆加一条椭圆的明暗界线。 */
function moon(ctx, x, y, r, phase, col) {
  glow(ctx, x, y, r * 4, [0, col, .22], [1, col, 0]); ctx.fillStyle = css(col, .1); dot(ctx, x, y, r);
  const wax = phase < .5, k = Math.cos(2 * Math.PI * phase), H = Math.PI / 2, side = wax ? 1 : -1, sweep = (k > 0 ? -1 : 1) * side;
  ctx.beginPath(); ctx.arc(x, y, r, -H, -H + Math.PI * side, !wax); ctx.ellipse(x, y, Math.abs(k) * r, r, 0, H, H + Math.PI * sweep, sweep < 0); ctx.closePath();
  ctx.fillStyle = css(col); ctx.fill();
}

// ---------- 路线剖面 ----------

const walkedAt = list => { const p = last(list || [])?.pos || 0; return p >= TOTAL ? TOTAL : place(p); };
const nearSpan = walked => clamp(walked * 1.5 + 420, 640, TOTAL);
/** whole 平时是真假；动画途中可以给 0 到 1 之间的数。 */
function zoom(list, whole) {
  const near = nearSpan(walkedAt(list)), f = clamp(Number(whole) || 0, 0, 1);
  const top = s => { let v = 170; for (let i = 0; i <= Math.floor(s) / 5; i++) v = Math.max(v, route.pel[Math.min(i, route.pel.length - 1)]); return v; };
  return { span: near + (TOTAL - near) * f, high: top(near) + (top(TOTAL) - top(near)) * f };
}
/** 近处已经是全程时，不用显示“全程”按钮。 */
export const canZoom = list => !!route && nearSpan(walkedAt(list)) < TOTAL;
/** 手指横着划到 x 时：min 交给 drawProfile 的 probe，title 和 line 换掉标题。 */
export function probeAt(list, x, w, { whole = false } = {}) {
  if (!route || !(w > 0)) return null;
  const min = clamp(Math.floor(num(x) / w * zoom(list, whole).span), 0, TOTAL), s = stopAt(min);
  return { min, id: s.id, title: s.zh, line: `${s.en === s.zh ? '' : s.en + ' · '}第 ${Math.floor(kmAt(min))} 公里 · 海拔 ${elAt(min)} 米` };
}

/** 一路的高低起伏。go 是进场动画走到哪（0 到 1），probe 是手指按着的位置。 */
export function drawProfile(ctx, w, h, list, colors, { whole = false, go = 1, probe = null } = {}) {
  if (!route || !(w > 0 && h > 64)) return;
  list = list || [];
  const c = Object.fromEntries(['fjord', 'mist', 'line', 'ink', 'soft', 'clay', 'bg'].map(k => [k, parse(ctx, colors[k])]));
  const walked = walkedAt(list), { span, high } = zoom(list, whole), foot = h - 24, head = 40, pel = route.pel;
  // 每三个屏幕像素取一个点。
  const dense = Math.max(2, num(ctx.getTransform?.()?.a, 2));
  const x = m => m / span * w;
  const el = m => { const f = clamp(m / 5, 0, pel.length - 1), i = Math.min(Math.floor(f), pel.length - 2); return pel[i] + (pel[i + 1] - pel[i]) * (f - i); };
  const y = m => foot - 6 - (Math.max(el(m), 0) / high) ** .8 * (foot - head);
  const hill = (a, b, close) => {
    const s = Math.max(span / w * 3 / dense, 2); ctx.beginPath(); ctx.moveTo(x(a), y(a));
    for (let m = a; m < b;) { m = Math.min(m + s, b); ctx.lineTo(x(m), y(m)); }
    if (close) { ctx.lineTo(x(b), foot); ctx.lineTo(x(a), foot); ctx.closePath(); }
  };
  const stroke = (x1, y1, x2, y2, col, lw, cap = 'butt') => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = cap; ctx.stroke(); };
  const end = Math.min(span, TOTAL), now = walked * clamp(num(go, 1), 0, 1);
  ctx.save(); ctx.globalAlpha = 1; ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
  hill(0, end, true); ctx.fillStyle = fade(ctx, head, foot, [0, c.mist], [1, c.mist, c.mist[3] * .35]); ctx.fill();
  hill(0, end, false); ctx.strokeStyle = css(c.fjord, .38); ctx.lineWidth = 1.2; ctx.lineJoin = 'round'; ctx.lineCap = 'butt'; ctx.stroke();
  // 走过的路按周深浅相间，一周一段。1970-01-01 是星期四，加 3 天就从星期一算起。
  const weeks = [];
  for (const s of list) { const k = Math.floor((dayMs(s.date) / DAY + 3) / 7), z = last(weeks); if (z && z.k === k) z.to = s.to; else weeks.push({ k, from: s.from, to: s.to }); }
  weeks.forEach((z, i) => { const b = Math.min(z.to, now); if (z.from < b) { hill(z.from, b, true); ctx.fillStyle = css(i % 2 ? lerp(c.fjord, c.mist, .2) : c.fjord); ctx.fill(); } });
  stroke(0, foot, w, foot, css(c.line), 1);
  // 地名挤不下就让一让，走到的和下一站优先。
  ctx.font = '400 11px system-ui, -apple-system, "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const taken = [];
  for (const s of [...route.stops].sort((p, q) => Math.abs(p.min - walked) - Math.abs(q.min - walked))) {
    if (s.min > end) continue;
    const tw = ctx.measureText(s.zh).width, o = x(s.min), l = clamp(o - tw / 2, 4, Math.max(4, w - tw - 4)), a = l - 7, b = l + tw + 7;
    if (taken.some(z => z[0] < b && a < z[1])) continue;
    taken.push([a, b]); const been = s.min <= walked;
    ctx.fillStyle = css(been ? c.ink : c.soft); ctx.fillText(s.zh, l, foot + 14.5); stroke(o, foot - 3, o, foot + 3, css(been ? c.fjord : c.line), 1.5);
  }
  const px = clamp(x(now), 7, Math.max(7, w - 22)), py = y(now);
  stroke(px, py, px, py - 30, css(c.ink), 1.8, 'round');
  ctx.beginPath(); ctx.moveTo(px, py - 30); ctx.lineTo(px + 17, py - 24.5); ctx.lineTo(px, py - 19); ctx.closePath(); ctx.fillStyle = css(c.clay); ctx.fill();
  ctx.fillStyle = css(c.ink); dot(ctx, px, py, 2.6);
  if (probe != null && Number.isFinite(+probe)) {
    const m = clamp(+probe, 0, TOTAL), qx = x(m), qy = y(m);
    stroke(qx, head * .4, qx, foot, css(c.ink, .5), 1); ctx.fillStyle = css(c.bg); dot(ctx, qx, qy, 6); ctx.fillStyle = css(c.ink); dot(ctx, qx, qy, 4);
  }
  ctx.restore();
}
