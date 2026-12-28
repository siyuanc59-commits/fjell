// 动作示范图：小人加器械，全部由坐标现画。移植自安卓版的 Pose.kt 和 Figures.kt，画法说明见那边。

const G = 1.7, PI = Math.PI, TAU = 2 * PI, f32 = Math.fround;
const JOINTS = ['hd', 'nk', 'hp', 'sl', 'el', 'hl', 'sr', 'er', 'hr', 'pl', 'kl', 'fl', 'pr', 'kr', 'fr'];
const { min, max, abs, sin, cos, sqrt, hypot, floor } = Math;
const clamp = (v, a, b) => min(b, max(a, v));

// ---------- 颜色：和 Compose 一样在 Oklab 里过渡 ----------

const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
const gam = v => { v = clamp(v, 0, 1); return Math.round(255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055)); };
function lab(hex) {
  let s = hex.trim().replace('#', '');
  if (s.length === 3) s = [...s].map(c => c + c).join('');
  const [r, g, b] = [0, 2, 4].map(i => lin(parseInt(s.slice(i, i + 2), 16)));
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b);
  const m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b);
  const n = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .793617785 * m - .0040720468 * n, 1.9779984951 * l - 2.428592205 * m + .4505937099 * n, .0259040371 * l + .7827717662 * m - .808675766 * n];
}
const blends = new Map();
function blend(from, to, t) {
  const key = from + to + t; let r = blends.get(key);
  if (!r) {
    const a = lab(from), b = lab(to), [L, A, B] = a.map((v, i) => v + (b[i] - v) * t);
    const l = (L + .3963377774 * A + .2158037573 * B) ** 3, m = (L - .1055613458 * A - .0638541728 * B) ** 3, n = (L - .0894841775 * A - 1.291485548 * B) ** 3;
    r = '#' + [4.0767416621 * l - 3.3077115913 * m + .2309699292 * n, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * n, -.0041960863 * l - .7034186147 * m + 1.707614701 * n]
      .map(v => gam(v).toString(16).padStart(2, '0')).join('');
    if (blends.size > 200) blends.clear();
    blends.set(key, r);
  }
  return r;
}

// ---------- 姿势过渡 ----------
// 关节存成 Float32Array；角度也收成单精度，正好差 180° 时转的方向才和安卓一致。

const mix = (a, b, t) => a + (b - a) * t;
const wrap = a => { const z = f32(a + f32(PI)), tau = f32(TAU); return f32(f32(z - f32(f32(floor(f32(z / tau))) * tau)) - f32(PI)); };
const X = (f, i) => f[i * 2], Y = (f, i) => f[i * 2 + 1];
const put = (f, i, x, y) => { f[i * 2] = x; f[i * 2 + 1] = y; };
const pt = (f, i) => [f[i * 2], f[i * 2 + 1]];
const ang = (f, a, b) => f32(Math.atan2(f32(Y(f, b) - Y(f, a)), f32(X(f, b) - X(f, a))));
const len = (f, a, b) => f32(hypot(X(f, b) - X(f, a), Y(f, b) - Y(f, a)));

/** 两段肢体够到某一点：中间关节写进 m，末端写进 m+1。 */
function reach(ax, ay, bx, by, l1, l2, s, out, m) {
  const d = max(hypot(bx - ax, by - ay), .01), ux = (bx - ax) / d, uy = (by - ay) / d;
  const e = max(d * min(1, (l1 + l2 - .01) / d), abs(l1 - l2) + .01);
  const x = (l1 * l1 - l2 * l2 + e * e) / (2 * e), h = sqrt(max(0, l1 * l1 - x * x));
  put(out, m, ax + ux * x + uy * h * s, ay + uy * x - ux * h * s); put(out, m + 1, ax + ux * e, ay + uy * e);
}

/** 关节 i 绕着已经算好的关节 o 转过去，长度也跟着过渡。 */
function turn(a, b, t, out, o, i) {
  const from = ang(a, o, i), th = from + wrap(ang(b, o, i) - from) * t, l = mix(len(a, o, i), len(b, o, i), t);
  put(out, i, X(out, o) + l * cos(th), Y(out, o) + l * sin(th));
}

function limb(a, b, t, out, r) {
  const m = r + 1, e = r + 2;
  const l1 = mix(len(a, r, m), len(b, r, m), t), l2 = mix(len(a, m, e), len(b, m, e), t);
  const a1 = ang(a, r, m), b1 = ang(b, r, m), d1 = wrap(b1 - a1), fa = wrap(ang(a, m, e) - a1), fb = wrap(ang(b, m, e) - b1);
  if (hypot(X(a, e) - X(b, e), Y(a, e) - Y(b, e)) < 1.5 || (abs(d1) > .349 && abs(fb - fa) > .611)) {
    // 手脚撑住不动，或推拉类动作：末端走直线，关节跟着弯。
    const side = f => (X(f, e) - X(f, r)) * (Y(f, m) - Y(f, r)) - (Y(f, e) - Y(f, r)) * (X(f, m) - X(f, r));
    const x = side(a), y = side(b);
    reach(X(out, r), Y(out, r), mix(X(a, e), X(b, e), t), mix(Y(a, e), Y(b, e), t), l1, l2, (abs(x) > abs(y) ? x : y) > 0 ? -1 : 1, out, m);
  } else {
    // 摆动类动作：绕关节转。
    const th = a1 + d1 * t; put(out, m, X(out, r) + l1 * cos(th), Y(out, r) + l1 * sin(th));
    const f = th + fa + (fb - fa) * t; put(out, e, X(out, m) + l2 * cos(f), Y(out, m) + l2 * sin(f));
  }
}

/** 两个姿势之间的某一刻：髋走直线，躯干和四肢绕关节转，所以手走的是弧线。 */
function tween(a, b, t, out) {
  if (t <= 0) { out.set(a); return; }
  if (t >= 1) { out.set(b); return; }
  put(out, 2, mix(X(a, 2), X(b, 2), t), mix(Y(a, 2), Y(b, 2), t));
  turn(a, b, t, out, 2, 1); turn(a, b, t, out, 1, 0); turn(a, b, t, out, 1, 3); turn(a, b, t, out, 1, 6);
  for (const i of [9, 12]) put(out, i, X(out, 2) + mix(X(a, i) - X(a, 2), X(b, i) - X(b, 2), t), Y(out, 2) + mix(Y(a, i) - Y(a, 2), Y(b, i) - Y(b, 2), t));
  for (const i of [3, 6, 9, 12]) limb(a, b, t, out, i);
  out[30] = mix(a[30], b[30], t);
}

// ---------- 器械 ----------

/** 从第一个 c 处切开；没有 c 时后半是 none。 */
const cut = (s, c, none) => { const i = s.indexOf(c); return i < 0 ? [s, none] : [s.slice(0, i), s.slice(i + 1)]; };

/** 器械上的一个点。 */
function spot(s) {
  const [w, rest] = cut(s, '>', null), to = rest === null ? null : spot(rest);
  const [name, off] = cut(w, '+', '0,0'), joint = /^[a-z]/i.test(w) ? JOINTS.indexOf(name) : -1;
  const [x, y] = (joint < 0 ? w : off).split(',').map(Number);
  return {
    still: [...(joint < 0 ? [[x, y]] : []), ...(to ? to.still : [])],
    at(j, t) {
      const ax = joint < 0 ? x : X(j, joint) + x, ay = joint < 0 ? y : Y(j, joint) + y;
      if (!to) return [ax, ay];
      const b = to.at(j, t); return [mix(ax, b[0], t), mix(ay, b[1], t)];
    },
  };
}

function part(line) {
  const [layer, kind, role, ...x] = line.split(' '), held = kind === 'd' || kind === 'k', poly = kind === 'l' || kind === 'p';
  return {
    layer: +layer, kind, role, dir: held ? x[0] : '', hand: held && x[1].startsWith('hl') ? 5 : 8,
    spots: (poly ? x.slice(1) : [x[kind === 'q' ? 2 : 1]]).map(spot),
    n: (poly || kind === 'o' || kind === 'w' ? [x[0]] : kind === 'r' ? [x[0], x[2], x[3]] : kind === 'q' ? [x[0], x[1]] : [x[2] ?? '1']).map(Number),
  };
}
const angle = (p, j) => p.dir === 'arm' ? ang(j, p.hand - 1, p.hand) : p.dir === 'perp' ? ang(j, p.hand - 1, p.hand) + PI / 2 : +p.dir * PI / 180;

function figure(p) {
  const { mid = [], gear = [], arrows: raw = [], view = [], prop: full = '' } = p;
  const keys = [p.a, ...mid, p.b].map(k => Float32Array.from(k)), parts = gear.map(part);
  const [prop, num] = cut(full, ':', '0'), at = parseFloat(num) || 0;
  const arrows = []; for (let i = 0; i < raw.length; i += 6) arrows.push(raw.slice(i, i + 6));
  let l, u, r;
  if (view.length === 3) [l, u, r] = view;
  else {
    // 取各个姿势的共同范围，动起来时画面不会忽大忽小。
    l = Infinity; r = -Infinity; u = Infinity;
    for (const f of keys) for (let i = 0; i < 15; i++) { l = min(l, X(f, i) - 9); r = max(r, X(f, i) + 9); u = min(u, Y(f, i) - 9); }
    const see = (x, y) => { l = min(l, x - 3); r = max(r, x + 3); u = min(u, y - 3); };
    for (const q of parts) for (const s of q.spots) for (const o of s.still) see(o[0], o[1]);
    if (prop === 'wall' || prop === 'chair') { l = min(l, at - 10); r = max(r, at + 10); }
    else if (prop === 'box') r = max(r, at + 34);
    else if (prop === 'top') { l = min(l, 26); r = max(r, 106); }
    for (const q of arrows) for (let i = 0; i < 6; i += 2) see(q[i], q[i + 1]);
  }
  return { keys, parts, arrows, prop, at, l, u, r, front: len(keys[0], 3, 6) > 9, j: new Float32Array(31) };
}

const figures = new WeakMap();

// ---------- 画 ----------

/**
 * 画出某一刻。t 从 0 到 1 是 a 到 b；1 到 2 是左右手脚互换再走一遍，走路、蹬车就能一直往前。
 * w、h 是 CSS 像素，ctx 事先按屏幕密度缩放好；colors 是 {mist, fig, rig, pad, load}，写成 #rrggbb。
 */
export function drawPose(ctx, w, h, pose, colors, t) {
  let F = figures.get(pose);
  if (!F) figures.set(pose, F = figure(pose));
  const { keys, parts, arrows, prop, at: spotX, l, u, r, front, j } = F, c = colors, swap = t > 1;
  if (swap) t -= 1;
  const n = keys.length - 1, i = clamp(floor(t * n), 0, n - 1);
  tween(keys[i], keys[i + 1], t * n - i, j);
  if (swap) for (const q of [3, 4, 5, 9, 10, 11]) for (let a = q * 2; a < q * 2 + 2; a++) { const v = j[a]; j[a] = j[a + 6]; j[a + 6] = v; }

  const k = min(w * .86 / (r - l), h * .84 / (94 - u), h / 100 * 1.5);
  const ox = w / 2 - (l + r) / 2 * k, oy = h * ((94 - u) * k > h * .6 ? .9 : .78) - 91 * k;
  const bg = c.mist, main = c.fig, far = blend(bg, main, .48), ground = blend(bg, main, .24), mat = blend(bg, c.rig, .75), halo = prop === 'top' ? mat : bg;

  const px = x => ox + x * k, py = y => oy + y * k;
  const disc = (x, y, rad, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.fill(); };
  const shape = (ps, col) => { ctx.fillStyle = col; ctx.beginPath(); ps.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath(); ctx.fill(); };
  const round = (x, y, w, h, rad, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(x, y, w, h, rad); ctx.fill(); };

  /** 两头粗细不同的圆头肢体：两个圆加外公切线围成的四边形。 */
  function cap(a, b, ra, rb, col, g = 0) {
    const x = px(a[0]), y = py(a[1]), X2 = px(b[0]), Y2 = py(b[1]); ra = (ra + g) * k; rb = (rb + g) * k;
    const dx = X2 - x, dy = Y2 - y, d = hypot(dx, dy);
    if (d > abs(ra - rb) + .01) {
      const an = Math.atan2(dy, dx), al = Math.acos((ra - rb) / d), c1 = cos(an + al), s1 = sin(an + al), c2 = cos(an - al), s2 = sin(an - al);
      shape([[x + ra * c1, y + ra * s1], [X2 + rb * c1, Y2 + rb * s1], [X2 + rb * c2, Y2 + rb * s2], [x + ra * c2, y + ra * s2]], col);
    }
    disc(x, y, ra, col); if (d > .01) disc(X2, Y2, rb, col);
  }
  const dot = (o, rad, col) => disc(px(o[0]), py(o[1]), rad * k, col);
  const ring = (o, rad, sw, col) => { ctx.strokeStyle = col; ctx.lineWidth = sw * k; ctx.beginPath(); ctx.arc(px(o[0]), py(o[1]), rad * k, 0, TAU); ctx.stroke(); };
  const rect = (x, y, w, h, col, rad = 1.2) => round(px(x), py(y), w * k, h * k, min(rad, w / 2, h / 2) * k, col);
  const poly = (ps, rad, col) => { shape(ps.map(q => [px(q[0]), py(q[1])]), col); ps.forEach((q, i) => cap(q, ps[(i + 1) % ps.length], rad, rad, col)); };

  function draw(p) {
    const col = { frame: c.rig, pad: c.pad, load: c.load, line: blend(bg, main, .42), far, floor: ground, body: main }[p.role] ?? bg;
    const edge = p.layer > 0, ps = p.spots.map(s => s.at(j, t)), o = ps[0], m = p.n[0];
    /** 先画一圈底色，再画本体。 */
    const twice = (f, on = edge) => { if (on) f(G, bg); f(0, col); };
    switch (p.kind) {
      case 'l': twice((g, q) => { for (let i = 0; i < ps.length - 1; i++) cap(ps[i], ps[i + 1], m / 2, m / 2, q, g); }, edge && m / 2 >= 1); break;
      case 'r': twice((g, q) => rect(o[0] - g, o[1] - g, p.n[1] + 2 * g, p.n[2] + 2 * g, q, m + g)); break;
      case 'o': twice((g, q) => dot(o, m + g, q)); break;
      case 'q': ring(o, m, p.n[1], col); break;
      case 'p': twice((g, q) => poly(ps, m + g, q)); break;
      case 'w': { twice((g, q) => dot(o, m + g, q)); const pale = blend(col, bg, .5); ring(o, m * .66 - .45, .9, pale); dot(o, 1.9, pale); break; }
      case 'd': case 'k': {
        const th = angle(p, j), ux = cos(th), uy = sin(th), e = (n, w) => [o[0] + (ux * n - uy * w) * m, o[1] + (uy * n + ux * w) * m];
        if (p.kind === 'd') twice((g, q) => { cap(e(-6, 0), e(6, 0), 1.1 * m, 1.1 * m, q, g); for (const s of [-5.6, 5.6]) cap(e(s, -2.6), e(s, 2.6), 1.9 * m, 1.9 * m, q, g); });
        else twice((g, q) => { const b = 1.15 * m; dot(e(9.2, 0), 5.4 * m + g, q); cap(e(0, -2.6), e(0, 2.6), b, b, q, g); cap(e(0, -2.6), e(6, -3.9), b, b, q, g); cap(e(0, 2.6), e(6, 3.9), b, b, q, g); });
      }
    }
  }
  const layer = n => { for (const p of parts) if (p.layer === n) draw(p); };

  function leg(i, col, g = 0, side = 1) {
    const kn = pt(j, i + 1), f = pt(j, i + 2), vx = f[0] - kn[0], vy = f[1] - kn[1], d = max(hypot(vx, vy), .1);
    cap(pt(j, i), kn, 5.1, 3.9, col, g); cap(kn, f, 3.9, 2.7, col, g);
    // 踩在地上就露出脚掌，悬空就绷直脚尖。
    cap(f, f[1] >= 77 && abs(vy) > .7 * abs(vx) ? [f[0] + (front ? 3.5 : 5.5) * side, f[1] + .6] : [f[0] + vx / d * 5, f[1] + vy / d * 5], 2.7, 2.1, col, g);
  }
  const arm = (i, col, g = 0) => { cap(pt(j, i), pt(j, i + 1), 3.7, 3.1, col, g); cap(pt(j, i + 1), pt(j, i + 2), 3.1, 2.5, col, g); };
  function torso(col, g = 0) {
    const neck = pt(j, 1), hip = pt(j, 2);
    if (front) {
      const a = [X(j, 3) + 1, Y(j, 3) + 1.2], b = [X(j, 6) - 1, Y(j, 6) + 1.2], p = [hip[0] - 3.2, hip[1] - 1], q = [hip[0] + 3.2, hip[1] - 1];
      poly([a, b, q, p], .1, col); cap(a, b, 4.3, 4.3, col, g); cap(a, p, 4.3, 4, col, g); cap(b, q, 4.3, 4, col, g); cap(p, q, 4, 4, col, g);
    } else {
      const s = [neck[0] * .86 + hip[0] * .14, neck[1] * .86 + hip[1] * .14], vx = hip[0] - s[0], vy = hip[1] - s[1], n = max(hypot(vx, vy), .1);
      let nx = vy / n, ny = -vx / n; if (ny > 0) { nx = -nx; ny = -ny; }
      const m = [(s[0] + hip[0]) / 2 + nx * j[30] * 2, (s[1] + hip[1]) / 2 + ny * j[30] * 2];
      let last = s, lr = 6.1;
      for (let i = 1; i <= 16; i++) {
        const z = i / 16, A = (1 - z) * (1 - z), B = 2 * z * (1 - z), C = z * z, q = [s[0] * A + m[0] * B + hip[0] * C, s[1] * A + m[1] * B + hip[1] * C];
        const rr = 6.1 - 1.08 * sin(PI * min(1, z * 1.15)) ** 2 - .7 * z;
        cap(last, q, lr, rr, col, g); last = q; lr = rr;
      }
    }
  }
  function head() {
    const [x, y] = pt(j, 0), vx = x - X(j, 1), vy = y - Y(j, 1), d = max(hypot(vx, vy), .1), o = [x + vx / d * 1.6, y + vy / d * 1.6];
    dot(o, 6.8 + G, halo); dot(o, 6.8, main);
  }

  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
  ctx.lineCap = 'butt';

  if (prop === 'top') { const y = max(u - 1, 2); rect(26, y, 80, 97 - y, mat, 4); }
  else if (prop === 'mat') rect(l, 90.6, r - l, 3.6, c.rig, 1.8);
  else if (prop !== 'none') round(w * .08, py(90.6), w * .84, 1.8 * k, .9 * k, ground);
  if (prop === 'wall') { const y = -oy / k + 4; rect(spotX - 4, y, 4, 90.6 - y, c.rig); }
  else if (prop === 'chair') { rect(spotX - 10, 65, 20, 4.5, c.rig); rect(spotX - 8.5, 66, 3.4, 24.6, c.rig); rect(spotX + 5.1, 66, 3.4, 24.6, c.rig); }
  else if (prop === 'box') rect(spotX, 81.5, 34, 9.2, c.rig);

  layer(0);
  if (front) {
    leg(9, main, 0, -1); leg(12, halo, G); leg(12, main); layer(1); torso(main); head(); layer(2);
    for (const i of [3, 6]) { arm(i, halo, G); arm(i, main); }
  } else {
    arm(3, far); leg(9, far); layer(1); torso(bg, G); leg(12, bg, G); leg(12, main); torso(main); head(); layer(2); arm(6, bg, G); arm(6, main);
  }
  layer(3);

  for (const [x0, y0, x1, y1, x2, y2] of arrows) {
    const d = max(hypot(x2 - x1, y2 - y1), .1), fx = (x2 - x1) / d, fy = (y2 - y1) / d;
    ctx.strokeStyle = c.load; ctx.lineWidth = 2.4 * k; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px(x0), py(y0)); ctx.quadraticCurveTo(px(x1), py(y1), px(x2 - fx * 3), py(y2 - fy * 3)); ctx.stroke();
    shape([[x2 + fx * 1.5, y2 + fy * 1.5], [x2 - fx * 4 - fy * 3.6, y2 - fy * 4 + fx * 3.6], [x2 - fx * 4 + fy * 3.6, y2 - fy * 4 - fx * 3.6]].map(q => [px(q[0]), py(q[1])]), c.load);
  }
  ctx.restore();
}

// ---------- 循环示范的节奏 ----------

const ease = x => (1 - cos(PI * x)) / 2;
/** 去、顶端停、回、底端停，单位毫秒。发力快、放下慢；静力动作停得久，有氧动作一去一回一样快。 */
const BEATS = { hold: [1100, 2800, 1100, 700], fast: [420, 40, 420, 40] }, REP = [850, 340, 1300, 400];
/** 从头走到尾的动作（推雪橇、波比跳）走一遍要多久；别的动作是 0。 */
const run = e => e.tempo === 'slide' ? 1500 : e.tempo === 'steps' ? 330 * ((e.pose?.mid?.length ?? 0) + 1) : 0;

/** 播到第 ms 毫秒时，该画哪一刻；结果直接交给 drawPose。 */
export function loopTime(e, ms) {
  if (e.tempo === 'cycle') return ms / 820 % 2;
  const one = run(e); if (one) return min(ms % (one + 600) / one, 1);
  const [go, top, back, low] = BEATS[e.tempo] ?? REP; let x = ms % (go + top + back + low);
  if (x < go) return ease(x / go);
  if ((x -= go) < top) return 1;
  return (x -= top) < back ? 1 - ease(x / back) : 0;
}

/** 同一时刻的不透明度：从头走到尾的动作在重来之前淡出，别的一直是 1。 */
export function loopAlpha(e, ms) {
  const one = run(e); if (!one) return 1;
  const x = ms % (one + 600); return clamp(min(x / 260, (one + 520 - x) / 320), 0, 1);
}
