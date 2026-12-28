/*
 * 活的山景，从安卓版 Vista.kt 逐项搬来。几何在 scene.txt（画布 1080×1150），这里只管上色和光。
 * 从远到近：天空、星、极光、日月、远山、主峰、丘陵、亚瑟王座、树、雪地、木屋。
 */
export const VW = 1080, VH = 1150;
const WINDOW = [854.5, 981.4];
const { PI, sin, cos, exp, abs, min, max, floor } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---------- 几何 ----------

let shapes = null, loading = null;

export function loadVista(url = 'scene.txt') {
  return loading ??= fetch(url).then(r => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.text(); }).then(parse)
    .catch(e => { loading = null; throw e; });
}

function parse(text) {
  const out = {};
  for (const line of text.split('\n')) {
    const f = line.trim().split(' '); if (f.length < 8) continue;
    const n = (f.length - 2) >> 1, x = [], y = [];
    for (let i = 0; i < n; i++) { x.push(f[2 + i * 2] / 4); y.push(f[3 + i * 2] / 4); }
    const g = out[f[0] === 'cabin' ? f[1] : f[0]] ??= { sil: new Path2D(), litL: new Path2D(), litR: new Path2D(), top: Infinity };
    const lit = f[1].startsWith('lit'), p = lit ? g[f[1]] : g.sil;
    if (lit) {
      // 顶点当控制点、边的中点当端点，折线就变成刀刻一样的圆角。
      p.moveTo((x[n - 1] + x[0]) / 2, (y[n - 1] + y[0]) / 2);
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; p.quadraticCurveTo(x[i], y[i], (x[i] + x[j]) / 2, (y[i] + y[j]) / 2); }
    } else { p.moveTo(x[0], y[0]); for (let i = 1; i < n; i++) p.lineTo(x[i], y[i]); }
    p.closePath();
    g.top = min(g.top, ...y);
  }
  shapes = out;
}

// ---------- 颜色 ----------

const hex = v => [v >> 16 & 255, v >> 8 & 255, v & 255];
const rgba = (c, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${clamp(a).toFixed(4)})`;
const lin = c => (c /= 255) <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
const gam = c => 255 * clamp((c = clamp(c)) <= .0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - .055);
function lab(c) {
  const [r, g, b] = c.map(lin);
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .7936177850 * m - .0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .8086757660 * s];
}
/** Compose 的 lerp 是在 Oklab 里混色，这里照做。 */
function lerp(p, q, t) {
  if (t <= 0) return p; if (t >= 1) return q;
  const a = lab(p), b = lab(q), [L, A, B] = a.map((v, i) => v + (b[i] - v) * t);
  const x = (L + .3963377774 * A + .2158037573 * B) ** 3, y = (L - .1055613458 * A - .0638541728 * B) ** 3, z = (L - .0894841775 * A - 1.2914855480 * B) ** 3;
  return [gam(4.0767416621 * x - 3.3077115913 * y + .2309699292 * z), gam(-1.2684380046 * x + 2.6097574011 * y - .3413193965 * z), gam(-.0041960863 * x - .7034186147 * y + 1.7076147010 * z)];
}
const luminance = c => .2126 * lin(c[0]) + .7152 * lin(c[1]) + .0722 * lin(c[2]);
let probe = null;
/** 页面底色可以是任何 CSS 写法，借画布换成三个数。 */
const cssColor = (() => { const seen = new Map(); return s => {
  if (seen.has(s)) return seen.get(s);
  probe ??= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
  probe.fillStyle = '#f2f0eb'; probe.fillStyle = s;
  let c; const m = /^#(\w{6})$/.exec(probe.fillStyle);
  if (m) c = hex(parseInt(m[1], 16)); else { probe.fillRect(0, 0, 1, 1); c = [...probe.getImageData(0, 0, 1, 1).data].slice(0, 3); }
  seen.set(s, c); return c;
}; })();

// ---------- 调色板 ----------

/** 一种天色。stops 是天空四个颜色的位置；ridge 由远到近五层。 */
const pal = (sky, stops, orb, glow, halo, haloA, ridge, face, lit, mist, snow, snowD, wall, lamp) =>
  ({ sky: sky.map(hex), stops, orb: hex(orb), glow: hex(glow), halo, haloA, ridge: ridge.map(hex), face: hex(face), lit: hex(lit), mist: hex(mist), snow: hex(snow), snowD: hex(snowD), wall: hex(wall), lamp });
const P = {
  dawn: pal([0x2C4064, 0x4E6089, 0xAE95AB, 0xF5CFB8], [0, .33, .475, .585], 0xFFE9D0, 0xFFC7A6, .16, .55, [0x8D94B4, 0x5F7095, 0x54678C, 0x3A4D70, 0x26364F], 0x7C8AAE, 0xF6C2B1, 0xDDC2C3, 0xD9CBD3, 0x33425E, 0x8A3F38, 1),
  day: pal([0x8FB2C2, 0xB4CDD5, 0xDBE3DE, 0xF4ECDC], [0, .30, .47, .60], 0xFFFBF0, 0xFFF3D8, .16, .60, [0xAEC4CC, 0x86A6B6, 0x7593A2, 0x4A6D7D, 0x2C4956], 0xC6D5DA, 0xFCF8EE, 0xECEDE6, 0xE4EAEA, 0x3A5462, 0xA34A3C, 0),
  dusk: pal([0x2A3454, 0x4C4970, 0xB27173, 0xF2B884], [0, .34, .485, .60], 0xFFE0AE, 0xFFAF73, .17, .60, [0x836E93, 0x4F4A73, 0x474367, 0x33324F, 0x212337], 0x6E638B, 0xEFA47C, 0xC98F88, 0xC9AEB6, 0x302E48, 0x6E2F34, 1),
  night: pal([0x0B1621, 0x13283A, 0x214257, 0x36596B], [0, .30, .47, .62], 0xF4ECD8, 0x8FB4C2, .085, .40, [0x20394A, 0x1B3445, 0x172E3D, 0x10222E, 0x0A161F], 0x2A4658, 0x8FAAB7, 0x3D5F70, 0x7F99A6, 0x1E3240, 0x4A2A2C, 1),
  aurora: pal([0x0A151F, 0x11273A, 0x1C3F4F, 0x2E5C66], [0, .30, .47, .62], 0xF4ECD8, 0x8FB4C2, .085, .42, [0x1C3844, 0x1A3340, 0x162D39, 0x0F212B, 0x0A161E], 0x294A55, 0x93BDB6, 0x3A626C, 0x7FA39F, 0x1C393F, 0x4A2A2C, 1),
  // 深色模式的白天：同一个色相整体压暗，不是盖一层黑。
  dayD: pal([0x1C3442, 0x2B4958, 0x47656F, 0x7C908F], [0, .30, .47, .60], 0xEFE7D2, 0xC9C7AE, .14, .42, [0x48626D, 0x38535F, 0x304954, 0x233A45, 0x142530], 0x5F7A84, 0xB9C6C5, 0x6C8386, 0xE4EAEA, 0x2A414C, 0x7A3A32, 1),
};
const SCALARS = new Set(['halo', 'haloA', 'lamp']);
function mix(a, b, t) {
  if (t <= 0) return a; if (t >= 1) return b;
  const f = (x, y) => x + (y - x) * t, o = {};
  for (const k in a) o[k] = SCALARS.has(k) ? f(a[k], b[k]) : k === 'stops' ? a[k].map((x, i) => f(x, b[k][i])) : k === 'sky' || k === 'ridge' ? a[k].map((c, i) => lerp(c, b[k][i], t)) : lerp(a[k], b[k], t);
  return o;
}

// ---------- 太阳和月亮（爱丁堡） ----------

const LAT = 55.95, LON = -3.19, rad = d => d * PI / 180, deg = r => r * 180 / PI;
let london = null;
/** 和安卓版一样：手表上几点，就当爱丁堡几点，人在哪儿都看得到对应时辰的天。 */
function edinburgh(now) {
  const wall = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), now.getMinutes(), now.getSeconds());
  try {
    london ??= new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', hourCycle: 'h23' });
    const off = (Number(london.format(wall)) - new Date(wall).getUTCHours() + 24) % 24;
    return wall - off * 3600000;
  } catch { return wall; }
}
function sunAt(ms) {
  const n = ms / 86400000 - 10957.5;
  const g = rad((357.529 + .98560028 * n) % 360), q = (280.459 + .98564736 * n) % 360;
  const l = rad(q + 1.915 * sin(g) + .020 * sin(2 * g)), e = rad(23.439 - .00000036 * n);
  const ra = deg(Math.atan2(cos(e) * sin(l), cos(l))), dec = Math.asin(sin(e) * sin(l));
  const sid = (280.46061837 + 360.98564736629 * n) % 360;
  const h = ((sid + LON - ra) % 360 + 540) % 360 - 180, la = rad(LAT);
  const alt = deg(Math.asin(sin(la) * sin(dec) + cos(la) * cos(dec) * cos(rad(h))));
  // -0.83 度是看上去刚碰到地平线的高度，算进了大气折射。
  const c = (sin(rad(-.83)) - sin(la) * sin(dec)) / (cos(la) * cos(dec)), half = deg(Math.acos(clamp(c, -1, 1)));
  return { alt, day: clamp((h + half) / (2 * half)), morning: h < 0 };
}
const moonAt = ms => { const d = (ms / 1000 - 947182440) / 86400 / 29.530588853; return d - floor(d); };

/** 每周换一座山。 */
export const MASSIFS = ['peak', 'ridge', 'twin', 'dome'];

/** 此刻的山景。done 是今天练完了，天黑以后会亮极光。text 是压在天上的字该用的颜色。 */
export function vista(now = new Date(), { done = false, week = 1, dark = false } = {}) {
  const s = sunAt(edinburgh(now)), alt = s.alt, d = s.day, night = 1 - step(-11, -5, alt), aurora = done && night > .5;
  let p = mix(s.morning ? P.dawn : P.dusk, dark ? P.dayD : P.day, step(2.4, 5.4, alt));
  p = mix(p, aurora ? P.aurora : P.night, night);
  // 上午从左边升起，正午藏到主峰后面，下午从右边出来，不会挡住字。
  const up = 1 - exp(-max(alt, -1) / 6);
  const orb = night > .6 || alt < -1.5 ? null : d < .45 ? [.15 + .55 * d, .565 - .13 * up] : d < .55 ? [.40 + (d - .45) * 4.4, .425] : [.84 + .10 * (d - .55) / .45, .565 - .15 * up];
  const light = luminance(p.sky[1]) > .36, massif = MASSIFS[((floor(week) - 1) % 4 + 4) % 4] ?? 'peak';
  return { pal: p, night, left: d < .5, orb, moon: night > .6 && !aurora ? moonAt(+now) : null, massif, aurora, dark, light, text: light ? '#1B2932' : '#F8F5EC', key: JSON.stringify([p, d < .5, massif, dark]) };
}

// ---------- 画 ----------

const LAYERS = [['far', 560, 840], ['main', 390, 900], ['hill', 730, 1010], ['crag', 820, 1090], ['near', 860, VH]];
const caches = new WeakMap();
const disc = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 2 * PI); c.fill(); };
function radial(c, x, y, r, stops) { const g = c.createRadialGradient(x, y, 0, x, y, r); for (const [o, col, a] of stops) g.addColorStop(o, rgba(col, a)); c.fillStyle = g; disc(c, x, y, r); }
const seven = i => i / 6, nine = i => i / 8;

/** Mo.enter：cubic-bezier(.05,.7,.1,1)。 */
function ease(x) {
  x = clamp(x); if (x === 0 || x === 1) return x;
  let a = 0, b = 1, t = x;
  for (let i = 0; i < 24; i++) { t = (a + b) / 2; const q = 1 - t; if (3 * q * q * t * .05 + 3 * q * t * t * .1 + t * t * t < x) a = t; else b = t; }
  const q = 1 - t; return 3 * q * q * t * .7 + 3 * q * t * t + t * t * t;
}

/** 四个颜色用单调三次曲线重新取 17 个点，天上就没有折痕。画面短时整段天空压进来。 */
function skyFill(ctx, p, top, off, s) {
  const x = p.stops, g = ctx.createLinearGradient(0, off + top * s, 0, off + x[3] * VH * s);
  const h = [0, 1, 2].map(i => x[i + 1] - x[i]);
  const ch = [0, 1, 2].map(k => {
    const y = p.sky.map(c => c[k]), d = h.map((v, i) => (y[i + 1] - y[i]) / v), m = [d[0], 0, 0, d[2]];
    for (const i of [1, 2]) if (d[i - 1] * d[i] > 0) { const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1]; m[i] = (a + b) / (a / d[i - 1] + b / d[i]); }
    return j => { const q = x[3] * j / 16, i = q < x[1] ? 0 : q < x[2] ? 1 : 2, t = (q - x[i]) / h[i], t2 = t * t, t3 = t2 * t;
      return clamp((2 * t3 - 3 * t2 + 1) * y[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * y[i + 1] + (t3 - t2) * h[i] * m[i + 1], 0, 255); };
  });
  for (let j = 0; j <= 16; j++) g.addColorStop(j / 16, rgba(ch.map(f => f(j))));
  return g;
}

/** 每一层山先在离屏画布里画好，之后滚动、入场只是平移它们。 */
function layer(c, i, px, W) {
  const [, y0, y1] = LAYERS[i], cv = c.layers[i] ??= document.createElement('canvas');
  cv.width = W; cv.height = max(1, Math.ceil((y1 - y0) * px));
  const g = cv.getContext('2d'); g.setTransform(px, 0, 0, px, 0, -y0 * px); return g;
}
function haze(g, v, a, b, m) {
  const f = g.createLinearGradient(0, a * VH, 0, b * VH);
  for (let i = 0; i < 9; i++) f.addColorStop(nine(i), rgba(v.pal.mist, step(0, 1, nine(i)) * m));
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = f; g.fillRect(0, 0, VW, VH); g.globalCompositeOperation = 'source-over';
}
function ridge(g, v, shape, col, face) {
  g.fillStyle = rgba(col); g.fill(shape.sil, 'evenodd');
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = rgba(face); g.fill(v.left ? shape.litL : shape.litR, 'evenodd'); g.globalCompositeOperation = 'source-over';
}

function paintStill(c, v, px, W, page) {
  const r = v.pal.ridge; let g;
  g = layer(c, 0, px, W); ridge(g, v, shapes.far, r[0], lerp(r[0], v.pal.face, .36)); haze(g, v, .50, .64, .9);
  g = layer(c, 2, px, W); ridge(g, v, shapes.hill, r[2], lerp(r[2], v.pal.face, .2)); haze(g, v, .69, .815, .88);
  g = layer(c, 3, px, W); ridge(g, v, shapes.crag, r[3], lerp(r[3], v.pal.face, .26)); g.fillStyle = rgba(r[3]); g.fill(shapes.crag_trees.sil, 'evenodd'); haze(g, v, .79, .905, .62);
  // 最近的一层雪地就是页面本身：上沿带一点天色，往下化进页面底色。
  g = layer(c, 4, px, W); g.fillStyle = rgba(r[4]); g.fill(shapes.trees.sil, 'evenodd');
  const y = shapes.ground.top, f = g.createLinearGradient(0, y, 0, y + .092 * VH), top = v.dark ? v.pal.snowD : v.pal.snow;
  for (let i = 0; i < 7; i++) f.addColorStop(seven(i), rgba(lerp(top, page, step(0, 1, seven(i)))));
  g.fillStyle = f; g.fill(shapes.ground.sil, 'evenodd');
  // 屋里的灯照在雪上。
  if (v.pal.lamp > .02) {
    g.save(); g.translate(WINDOW[0], WINDOW[1] + 12); g.scale(1, .38); g.globalCompositeOperation = 'source-atop'; const w = hex(0xFFC673);
    radial(g, 0, 0, 96, [[0, w, (v.dark ? .36 : .52) * v.pal.lamp], [.4, w, .14 * v.pal.lamp], [1, w, 0]]); g.restore();
  }
  g.fillStyle = rgba(v.pal.wall); g.fill(shapes.wall.sil, 'evenodd');
  g.fillStyle = rgba(v.dark ? v.pal.snow : lerp(v.pal.snow, [255, 255, 255], .35)); g.fill(shapes.roof.sil, 'evenodd');
  g.fillStyle = rgba(lerp(hex(0xF1E6D0), hex(0xFFDF9E), v.pal.lamp)); g.fill(shapes.window.sil, 'evenodd');
}

/** 主峰单独重画：阳光从山顶往下照到哪儿。 */
function paintPeak(c, v, px, W, k) {
  const peak = shapes[v.massif], g = layer(c, 1, px, W); ridge(g, v, peak, v.pal.ridge[1], v.pal.face);
  const yt = peak.top / VH, edge = (yt + .045 + (.675 - yt) * k) * VH, nx = .104 * (v.left ? 1 : -1) * .055 * VH, ny = .9945 * .055 * VH;
  const f = g.createLinearGradient(VW / 2 - nx, edge - ny, VW / 2 + nx, edge + ny);
  for (let i = 0; i < 7; i++) f.addColorStop(seven(i), rgba(v.pal.lit, 1 - step(0, 1, seven(i))));
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = f; g.fill(v.left ? peak.litL : peak.litR, 'evenodd'); g.globalCompositeOperation = 'source-over';
  haze(g, v, .50, .715, .96);
}

/**
 * 画山景。画面底边对齐设计稿底边，宽度铺满。
 * k 是阳光照下来多少，scroll 是页面滚了多少（CSS 像素），bg 是页面底色，time 是毫秒，不传就静止。
 * enter 可选：入场进度 0..1（安卓上是 1300 毫秒匀速），山一层层升上来。glow 可选：极光亮起的程度。
 */
export function drawVista(ctx, w, h, v, { k = 1, scroll = 0, bg = v.dark ? '#181e22' : '#f2f1ed', time, enter = 1, glow = 1 } = {}) {
  if (!(w > 0 && h > 0)) return;
  const s = w / VW, off = h - VH * s, top = -off / s, dpr = ctx.getTransform().a || 1, still = time == null, now = still ? 0 : time / 1000, e = clamp(enter);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
  ctx.fillStyle = skyFill(ctx, v.pal, max(0, top), off, s); ctx.fillRect(0, 0, w, h);
  const at = (y, f) => { ctx.save(); ctx.translate(0, y); ctx.scale(s, s); f(); ctx.restore(); };
  // 雪地先在，山再从它后面一层层升起来，底边就不会露出一道硬线。
  const turn = i => i === 4 ? 0 : i, up = i => e >= 1 ? 0 : (1 - ease((e - turn(i) * .09) / .62)) * (i === 4 ? 30 : 26 + i * 34);

  at(off + scroll * .62, () => {
    if (v.night > .3) {
      const up0 = min(top, 0);
      stars().forEach((x, i) => {
        ctx.fillStyle = rgba([242, 240, 230], x.a * v.night * (still ? 1 : .8 + .2 * sin(now * (1.1 + i % 5 * .37) + i * 1.7)));
        disc(ctx, x.x, up0 < 0 ? up0 + x.y * (.42 * VH - up0) / (.5 * VH) : x.y, x.r);
      });
    }
    if (v.aurora && glow > 0) {
      // 往上多铺一点，画面比设计稿高、帘子上下飘的时候顶上都不会露边。
      const y0 = min(top, 0) - 8;
      ctx.save(); ctx.globalCompositeOperation = 'screen';
      curtains().forEach((b, i) => {
        ctx.globalAlpha = clamp(glow * (.82 + .18 * sin(now * .5 + i * 2.4)));
        ctx.drawImage(b, -VW * .03 + sin(now * (.22 + i * .07) + i * 2) * 16, y0 + cos(now * .17 + i) * 6, VW * 1.06, VH * .6 - y0);
      });
      ctx.restore();
    }
    if (v.orb) {
      const x = v.orb[0] * VW, y = v.orb[1] * VH;
      radial(ctx, x, y, v.pal.halo * VW * 2.6, Array.from({ length: 9 }, (_, i) => { const q = nine(i); return [q, v.pal.glow, v.pal.haloA * exp(-((q * 2.6) ** 1.25)) * (1 - step(.75, 1, q))]; }));
      ctx.fillStyle = rgba(v.pal.orb); disc(ctx, x, y, .033 * VW);
    }
    if (v.moon != null) moon(ctx, v.moon, v);
  });

  if (shapes) {
    const c = caches.get(ctx) ?? { layers: [] }; caches.set(ctx, c);
    const W = max(1, Math.round(w * dpr)), px = W / VW, kk = clamp(k), page = `${v.key}|${W}|${bg}`;
    if (c.page !== page) { c.page = page; c.k = null; paintStill(c, v, px, W, cssColor(bg)); }
    if (c.k == null || abs(kk - c.k) > .0008) { c.k = kk; paintPeak(c, v, px, W, kk); }
    const put = (i, depth) => {
      const cv = c.layers[i], a = clamp((e - turn(i) * .07) / (i === 4 ? .1 : .25)); if (a <= 0) return;
      ctx.globalAlpha = a;
      // 落在整数像素上，边缘才不会糊。
      ctx.drawImage(cv, 0, Math.round((off + LAYERS[i][1] * s + scroll * depth + up(i)) * dpr) / dpr, cv.width / dpr, cv.height / dpr);
      ctx.globalAlpha = 1;
    };
    put(0, .46); put(1, .36); put(2, .22);
    // 两层山之间慢慢飘的雾。
    at(off + scroll * .16, () => { for (let i = 0; i < 3; i++) {
      const x = (i * 470 + now * (7 + i * 3)) % (VW + 900) - 450, a = .34 * e;
      ctx.save(); ctx.translate(x, (.800 + .016 * i) * VH); ctx.scale(1, 46 / 430); radial(ctx, 0, 0, 430, [[0, v.pal.mist, a], [.5, v.pal.mist, a * .45], [1, v.pal.mist, 0]]); ctx.restore();
    } });
    put(3, .10); put(4, 0);
    if (v.pal.lamp > .02) at(off + up(4), () => {
      const f = still ? 1 : 1 + .04 * sin(now * 2.3) + .03 * sin(now * 5.1), col = hex(0xFFC26B), a = v.pal.lamp * e;
      radial(ctx, WINDOW[0], WINDOW[1], 62 * f, [[0, col, .5 * a], [.35, col, .16 * a], [1, col, 0]]);
    });
  }
  ctx.restore();
}

function moon(ctx, p, v) {
  const r = .029 * VW, x = .845 * VW, y = .25 * VH, lit = (1 - cos(2 * PI * p)) / 2, g = v.pal.glow;
  radial(ctx, x, y, r * 5.2, [[0, g, .42 * (.35 + .65 * lit)], [.3, g, .16 * lit], [1, g, 0]]);
  ctx.fillStyle = rgba(v.pal.orb, .10); disc(ctx, x, y, r);
  ctx.fillStyle = rgba(v.pal.orb);
  if (lit > .97) return disc(ctx, x, y, r);
  // 亮的那一半是半圆，另一条边是压扁的椭圆弧。
  const wax = p < .5, fat = p >= .25 && p <= .75;
  ctx.beginPath(); ctx.arc(x, y, r, -PI / 2, PI / 2, !wax);
  ctx.ellipse(x, y, abs(cos(2 * PI * p)) * r, r, 0, PI / 2, wax === fat ? PI * 1.5 : -PI / 2, wax !== fat);
  ctx.closePath(); ctx.fill();
}

// ---------- 星 ----------

/** Kotlin 的 Random(seed)，同一个种子撒出同一片星。 */
function kotlinRandom(seed) {
  let x = seed | 0, y = seed >> 31, z = 0, w = 0, v = ~seed, add = (seed << 10) ^ (y >>> 4);
  const next = () => { let t = x; t ^= t >>> 2; x = y; y = z; z = w; w = v; t = t ^ (t << 1) ^ v ^ (v << 4); v = t; add = add + 362437 | 0; return t + add | 0; };
  for (let i = 0; i < 64; i++) next();
  return () => (next() >>> 8) / 16777216;
}
// 猎户座按 12 月 25 日 19 点爱丁堡的方位和高度摆，正从东南边斜着升起。
const ORION = [100.3, 15.8, 1, 107.5, 19, .8, 109.6, 12.4, .74, 109.2, 11.1, .82, 108.6, 9.9, .74, 117.6, 7.9, 1.05, 111.3, 2.4, .66];
let starList = null;
function stars() {
  if (starList) return starList;
  const r = kotlinRandom(20261225), out = [];
  while (out.length < 64) { const x = r(), y = r() ** 1.15 * .5, q = r(), e = r(); if (x >= .03 && x <= .74 && y >= .15 && y <= .39) continue; out.push({ x: x * VW, y: y * VH, r: (.4 + .55 * q * q * q) * 2.6, a: (.3 + .6 * e) * (1 - y / .56) }); }
  for (let i = 0; i < ORION.length; i += 3) out.push({ x: (.575 + (ORION[i] - 109) * .0088) * VW, y: .392 * VH - (ORION[i + 1] - 2.4) * .0088 * VW, r: (.55 + .62 * ORION[i + 2]) * 2.6, a: min(1, .55 + .4 * ORION[i + 2]) });
  return starList = out;
}

// ---------- 极光 ----------

/** 帘子是一条折来折去的线，每个点往上拖一道光。先在小图上累加，再放大，边缘自然是软的。 */
const hash = (x, s) => { let h = Math.imul(x, 374761393) + Math.imul(s, 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) & 0xFFFF) / 65535 * 2 - 1; };
const noise = (x, s) => { const i = floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash(i, s) * (1 - u) + hash(i + 1, s) * u; };
const CURTAINS = [
  { pts: [-.06, .505, .14, .48, .34, .415, .56, .345, .74, .325, .9, .245, 1.06, .15], fold: .046, turns: 2.6, seed: 818, h: .105, gain: .95 },
  { pts: [.26, .49, .46, .44, .64, .405, .8, .375, .96, .35, 1.08, .3], fold: .026, turns: 2.1, seed: 823, h: .07, gain: .6 },
];
const COLS = [[168, 240, 204], [70, 188, 152], [126, 118, 200]];
let curtainList = null;
function curtains() {
  return curtainList ??= CURTAINS.map(c => {
    const w = 360, hh = 230, buf = COLS.map(() => new Float32Array(w * hh)), total = 2600, n = c.pts.length / 2;
    const spline = (q, o) => { const f = q * (n - 1), i = clamp(f | 0, 0, n - 2), t = f - i, p = j => c.pts[clamp(j, 0, n - 1) * 2 + o];
      return p(i) + .5 * t * (p(i + 1) - p(i - 1) + t * (2 * p(i - 1) - 5 * p(i) + 4 * p(i + 1) - p(i + 2) + t * (3 * (p(i) - p(i + 1)) + p(i + 2) - p(i - 1)))); };
    for (let i = 0; i < total; i++) {
      const t = (i + .5) / total, a = 2 * PI * c.turns * t + 1.1;
      const x = spline(t, 0) + c.fold * sin(a) * (.6 + .5 * noise(t * 5, c.seed)) + .012 * noise(t * 13, c.seed + 1), y = spline(t, 1) + c.fold * .28 * cos(a) + .007 * noise(t * 9, c.seed + 2);
      const col = Math.trunc(x * w); if (col < 0 || col >= w) continue;
      const ray = (.3 + .7 * step(-.5, .8, noise(t * 70, c.seed + 3))) * (.55 + .75 * step(-.6, .9, noise(t * 12, c.seed + 4))), env = step(0, .1, t) * (1 - step(.86, 1, t)), tall = c.h * (.75 + .55 * abs(noise(t * 21, c.seed + 5)));
      for (let j = 0; j < hh; j++) {
        const d = (y - (j + .5) / hh * .6) / tall; if (d < -.16 || d > 6) continue;
        const g = c.gain * ray * env * step(-.16, .02, d) * exp(-max(d, 0) * 1.05) * w / total, m1 = step(.35, 1.5, d), m2 = step(1.3, 2.8, d), at = j * w + col;
        buf[0][at] += g * (1 - m1); buf[1][at] += g * m1 * (1 - m2); buf[2][at] += g * m2;
      }
    }
    const cv = document.createElement('canvas'); cv.width = w; cv.height = hh; const g = cv.getContext('2d'), im = g.createImageData(w, hh);
    for (let j = 0; j < hh; j++) for (let x = 0; x < w; x++) {
      // 字后面压暗，不和标题抢。
      const fy = j / hh * .6, guard = .22 + .78 * step(.36, .74, x / w + .3 * step(.36, .46, fy)), o = (j * w + x) * 4; let R = 0, G = 0, B = 0;
      for (let b = 0; b < 3; b++) {
        let s = 0, m = 0; for (let dx = -2; dx <= 2; dx++) { const q = x + dx; if (q >= 0 && q < w) { const e = 3 - abs(dx); s += buf[b][j * w + q] * e; m += e; } }
        const v = (1 - exp(-1.15 * s / m)) * .92 * guard; R += COLS[b][0] * v; G += COLS[b][1] * v; B += COLS[b][2] * v;
      }
      im.data[o] = min(255, R) | 0; im.data[o + 1] = min(255, G) | 0; im.data[o + 2] = min(255, B) | 0; im.data[o + 3] = 255;
    }
    g.putImageData(im, 0, 0); return cv;
  });
}
