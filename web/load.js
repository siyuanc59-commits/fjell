// 看得见的重量：杠铃上套了几片、配重插销插在第几块、哑铃有多大。照 Load.kt 搬来。
import { notch } from './logic.js'

const BAR = 20, EXTRA = 2.3, ART = 78, SAY = 20, MOST = 400
const PLATED = new Set(['smith_squat', 'leg_press', 'sled_push', 'glute_drive'])
const ON_HEAVY = new Set(['lat_pulldown', 'seated_row', 'chest_press', 'leg_extension'])
const HEAVY = [4.5, 11, 18, 25, 32, 39, 45, 52, 59, 66, 73, 79, 86, 93, 100, 107, 113, 120, 127, 134]
const LIGHT = [4.5, 9, 14, 18, 23, 27, 32, 36, 41, 45, 50, 54, 59, 64, 68, 73, 77, 82, 86, 91]
const SIZES = [25, 20, 15, 10, 5, 2.5, 1.25]
const HIGH = { 25: 1, 20: 1, 15: .88, 10: .74, 5: .56, 2.5: .44, 1.25: .35 }
const THICK = { 25: 11, 20: 9, 15: 8, 10: 7, 5: 6, 2.5: 5, 1.25: 4 }

const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const good = w => Number.isFinite(+w) ? Math.max(0, +w) : 0
const fmt = w => String(+w.toFixed(2))

/** bar 杠铃、plates 只加片、stack 插销、bells 一对哑铃、bell 单只、kettle 壶铃；不记重量的是 null。 */
export function loadKind(e) {
  if (!e?.weighted) return null
  if (e.equip === '杠铃') return 'bar'
  if (PLATED.has(e.id)) return 'plates'
  if (e.equip === '绳索' || e.equip === '器械') return 'stack'
  if (e.gear?.startsWith('壶铃')) return 'kettle'
  return e.perSide && e.id !== 'lunge' ? 'bell' : 'bells'
}

/** 每一侧从里到外该套哪些片；凑不整的零头不管。 */
function side(total, bar) {
  let left = (total - bar) / 2; const out = []
  for (const p of SIZES) while (left >= p - 1e-6 && out.length < 8) { out.push(p); left -= p }
  return out
}

function caption(e, kind, w) {
  if (kind === 'bar' || kind === 'plates') {
    const s = side(w, kind === 'bar' ? BAR : 0)
    return s.length ? '每侧 ' + s.map(fmt).join(' + ') : kind === 'bar' ? '空杆' : '还没加片'
  }
  if (kind === 'bells') return `每只 ${fmt(w)}`
  if (kind !== 'stack' || !ON_HEAVY.has(e.id)) return null
  const at = HEAVY.findLast(x => x <= w + .01); if (at == null) return null
  const n = Math.round((w - at) / EXTRA)
  return n === 1 ? `插在 ${fmt(at)}，再拨下一个小块` : n === 2 ? `插在 ${fmt(at)}，两个小块都拨下来` : null
}

/** 安卓上的高度。给了重量就是那一刻的高度；不给就留够这个动作可能出现的那行字。 */
export function loadHeight(e, weight) {
  const kind = loadKind(e); if (!kind) return 0
  const say = weight == null ? kind === 'bar' || kind === 'plates' || kind === 'bells' || kind === 'stack' && ON_HEAVY.has(e.id) : caption(e, kind, good(weight))
  return ART + (say ? SAY : 0)
}

/** 配重片是竖着摞的，插销往下拖更重；横着的杠铃和哑铃左右拖。 */
export const dragsDown = e => loadKind(e) === 'stack'

/** 从 fromWeight 起顺着方向拖了 far（总距离，不是这一下的增量）后的重量：竖着每 14px 一档，横着每 22px 一档。 */
export function dragWeight(e, fromWeight, far) {
  const from = good(fromWeight), kind = loadKind(e); if (!kind) return fromWeight
  let w = from
  for (let n = Math.min(80, Math.floor(Math.abs(far) / (kind === 'stack' ? 14 : 22)) || 0); n > 0; n--) w = notch(e, w, far > 0)
  return clamp(w, Math.min(kind === 'bar' ? BAR : 0, from), MOST)
}

// ---------- 颜色：和 Compose 的 lerp 一样在 Oklab 里混 ----------

function rgb(hex) {
  let h = hex.trim().slice(1); if (h.length < 6) h = [...h].map(x => x + x).join('')
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
}
function lab(hex) {
  const [r, g, b] = rgb(hex).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4)
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b)
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]
}
function hexOf([L, a, b]) {
  const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3
  return '#' + [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s]
    .map(x => Math.round(clamp(x <= .0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - .055, 0, 1) * 255).toString(16).padStart(2, '0')).join('')
}
function mix(a, b, t) {
  if (t <= 0) return a; if (t >= 1) return b
  const x = lab(a), y = lab(b); return hexOf(x.map((v, i) => v + (y[i] - v) * t))
}

// ---------- 画 ----------

function box(g, col, x, y, w, h, r) { g.fillStyle = col; g.beginPath(); g.roundRect(x, y, Math.max(0, w), Math.max(0, h), r); g.fill() }
function line(g, col, x1, y1, x2, y2, w, cap) { g.strokeStyle = col; g.lineWidth = w; g.lineCap = cap; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke() }
function dot(g, col, x, y, r) { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill() }

function bar(g, w, h, plates, c) {
  const cx = w / 2, y = h / 2, grip = Math.min(w * .24, 86), end = Math.min(w / 2 - 8, grip + 92), steel = mix(c.rig, c.sf, .35)
  // birch 不在约定的颜色里，没给就用默认配色的那一支。
  const birch = c.birch || (lab(c.bg)[0] < .5 ? '#3b352b' : '#efe3cf')
  const tint = { 25: c.clay, 20: c.load, 15: mix(birch, c.load, .35), 10: c.moss, 5: c.fig }
  box(g, steel, cx - end, y - 2.6, end * 2, 5.2, 2.6)
  box(g, mix(steel, '#ffffff', .35), cx - end, y - 1.6, end * 2, 1.3, 1)
  for (const s of [-1, 1]) {
    box(g, c.rig, cx + s * grip - 3, y - 8, 6, 16, 2)
    let x = grip + 4.5
    for (const p of plates) {
      const t = THICK[p], ph = h * HIGH[p], left = s > 0 ? cx + x : cx - x - t
      box(g, tint[p] || steel, left, y - ph / 2, t, ph, Math.min(t / 2, 3))
      box(g, 'rgba(255,255,255,.22)', left + t * .18, y - ph / 2 + 3, t * .22, ph - 6, 1)
      x += t + 1.4
    }
  }
}

/** 配重片：选中的几块亮起来、微微抬起，插销停在店里那台机器真有的刻度上。 */
function stack(g, w, h, e, kg, c) {
  const s = ON_HEAVY.has(e.id) ? HEAVY : LIGHT, i = s.findLastIndex(x => x <= kg + .01), n = i < 0 ? kg / s[0] : i + 1
  const rows = 16, gap = 1.2, bh = (h - 8) / rows - gap, bw = 116, x = w / 2 - bw / 2, off = mix(c.sunk, c.rig, .28)
  line(g, c.rig, w / 2, 0, w / 2, 7, 2, 'butt')
  for (let r = 0; r < rows; r++) { const on = clamp(n - r, 0, 1); box(g, mix(off, c.load, on), x, 6 + r * (bh + gap) + (1 - on) * 2.4, bw, bh, 1.6) }
  const y = 6 + Math.max(0, clamp(n, 0, rows) - .5) * (bh + gap) + bh * .1
  line(g, c.fig, x + bw * .5, y, x + bw + 15, y, 2.4, 'round'); dot(g, c.fig, x + bw + 17, y, 4.4)
}

function bell(g, ox, oy, kg, c) {
  const k = .42 + .58 * clamp(kg / 40, 0, 1), h = 66 * k, t = 17 * (.55 + .45 * k), r = 17, end = mix(c.load, c.rig, .55)
  box(g, mix(c.rig, c.sf, .35), ox - r, oy - 3.6, r * 2, 7.2, 3)
  for (const s of [-1, 1]) {
    const x = s > 0 ? ox + r : ox - r - t
    box(g, c.load, x, oy - h / 2, t, h, 4.5)
    box(g, 'rgba(255,255,255,.2)', x + t * .2, oy - h / 2 + 5, t * .16, h - 10, 1)
    box(g, end, s > 0 ? x + t : x - 5, oy - h * .3, 5, h * .6, 2.4)
  }
}

function kettle(g, w, h, kg, c) {
  const r = 24 * (.62 + .38 * clamp(kg / 32, 0, 1)), x = w / 2, y = h - r - 2
  g.lineCap = 'round'; g.strokeStyle = c.load; g.lineWidth = r * .34
  g.beginPath(); g.moveTo(x - r * .52, y - r * .55); g.bezierCurveTo(x - r * .95, y - r * 1.9, x + r * .95, y - r * 1.9, x + r * .52, y - r * .55); g.stroke()
  dot(g, c.load, x, y, r)
  g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = r * .12
  g.beginPath(); g.arc(x, y, r * .74, 200 * Math.PI / 180, 260 * Math.PI / 180); g.stroke()
}

/** 画在 (0,0,w,h) 里，不清画布。画占上面 78px，有话说时下面再跟一行小字。 */
export function drawLoad(g, w, h, e, weight, c) {
  const kind = loadKind(e); if (!kind) return
  const kg = good(weight), say = caption(e, kind, kg), art = Math.min(ART, h - (say ? SAY : 0))
  g.save()
  if (kind === 'bar' || kind === 'plates') bar(g, w, art, side(kg, kind === 'bar' ? BAR : 0), c)
  else if (kind === 'stack') stack(g, w, art, e, kg, c)
  else if (kind === 'kettle') kettle(g, w, art, kg, c)
  else for (const d of kind === 'bell' ? [0] : [-74, 74]) bell(g, w / 2 + d, art / 2, kg, c)
  if (say) {
    g.fillStyle = c.soft; g.font = '400 12px -apple-system,"PingFang SC","MiSans","Microsoft YaHei",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
    g.fillText(say, w / 2, art + 12, w)
  }
  g.restore()
}
