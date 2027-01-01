// 训练逻辑，照安卓版 Model.kt、Ways.kt、Coach.kt、Plans.kt 搬过来。只算，不碰界面和存储。
//
// state = { start:'YYYY-MM-DD', plan?:{1..7:{title,items}}, logs:{ date:{ items:[{ex, sets:[{w,r,done}], target?, need?, easy?, ask?}], feel?, done, easy? } } }
// 日期都是本地的 'YYYY-MM-DD'。sets 里要留着没做的组（done:false），才看得出原定几组；或者另外写 need。
// ask 是开练时建议的重量，看得出是不是自己调回去了。
// target 是那天计划的次数，easy 是那天是不是减量周，写在动作上就是那天特意练得轻；不写也行，会自己推。

// ---------- 日期 ----------

/** 日期串 -> 第几天。只拿年月日做整数运算，和时区、夏令时无关。 */
const num = s => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5) }
const str = n => { const d = new Date(n * 864e5), p = x => String(x).padStart(2, '0'); return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}` }
/** 周一是 1，周日是 7。 */
const dowOf = n => ((n + 3) % 7 + 7) % 7 + 1
const mon = n => n - dowOf(n) + 1

export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const addDays = (date, n) => str(num(date) + n)

// ---------- 计划 ----------

const DELOAD_EVERY = 7, EASY_ROUNDS = 5, GAP = 14, BAR = 20
export const EASE_WEEKS = 2
const SLOPES = ['坡度 4–6%，约 5 km/h', '坡度 6–8%，约 5 km/h', '坡度 8–10%，约 5 km/h']
const TALK = '还能正常聊天的强度', CALM = '慢慢来，让心跳落下来'
const it = (ex, sets, target, rest, note = '') => ({ ex, sets, target, rest, note })
const day = (title, ...items) => ({ title, items })

export const TEMPLATE = {
  1: day('背（厚度）+ 核心', it('deadlift', 4, 6, 150), it('seated_row', 3, 10, 90), it('db_row', 3, 10, 75), it('cable_crunch', 3, 12, 60), it('plank', 3, 30, 45), it('bike', 1, 15, 0, TALK)),
  2: day('胸肩 + 有氧', it('chest_press', 4, 10, 90), it('shoulder_press', 3, 10, 90), it('lateral_raise', 3, 15, 60), it('pushdown', 3, 12, 60), it('incline_walk', 1, 20, 0, SLOPES[2])),
  3: day('间歇 + 核心', it('rower_interval', 8, 30, 90, '快划 30 秒，慢划 90 秒'), it('sled_push', 6, 20, 60), it('plank', 3, 30, 45), it('bike', 1, 10, 0, CALM)),
  4: day('背（宽度）+ 腹', it('lat_pulldown', 4, 10, 90), it('straight_arm', 3, 12, 60), it('face_pull', 3, 15, 60), it('leg_raise', 3, 10, 60), it('pallof', 3, 12, 45), it('incline_walk', 1, 15, 0, SLOPES[0])),
  5: day('腿 + 臀', it('squat', 4, 8, 150), it('db_rdl', 3, 10, 90), it('glute_drive', 3, 12, 90), it('farmers_walk', 4, 30, 75), it('bike', 1, 10, 0, CALM)),
  6: day('低强度有氧 + 核心', it('elliptical', 1, 35, 0, TALK), it('dead_bug', 3, 8, 45), it('side_plank', 3, 20, 45)),
  7: day('休息'),
}

/** 刚开始的替换：原动作 -> 替代动作、组数、次数。先用轻的学会同一个动作，再上杠铃。 */
const EASE = { deadlift: ['pull_through', 4, 10], squat: ['goblet_squat', 4, 10] }

export const ALTERNATIVES = {
  deadlift: ['pull_through', 'db_rdl', 'glute_drive'],
  pull_through: ['db_rdl', 'glute_drive', 'hip_thrust'],
  db_rdl: ['pull_through', 'glute_drive', 'hip_thrust'],
  glute_drive: ['hip_thrust', 'pull_through', 'glute_kickback'],
  hip_thrust: ['glute_drive', 'pull_through', 'db_rdl'],
  lateral_raise: ['rear_fly', 'db_shoulder'],
  straight_arm: ['kneeling_pulldown', 'lat_pulldown'],
  cable_crunch: ['leg_raise', 'dead_bug'],
  face_pull: ['rear_fly', 'incline_row'],
  farmers_walk: ['sled_push', 'kb_swing'],
  ski_interval: ['rower_interval', 'assault_bike', 'battle_rope'],
  seated_row: ['cable_row_standing', 'incline_row', 'db_row'],
  lat_pulldown: ['kneeling_pulldown', 'straight_arm'],
  db_row: ['incline_row', 'cable_row_standing'],
  squat: ['goblet_squat', 'leg_press', 'smith_squat'],
  goblet_squat: ['leg_press', 'smith_squat', 'lunge'],
  leg_press: ['goblet_squat', 'smith_squat', 'leg_extension'],
  elliptical: ['bike', 'incline_walk', 'stair_climb'],
  incline_walk: ['stair_climb', 'elliptical', 'bike'],
  rower_interval: ['ski_interval', 'assault_bike', 'battle_rope'],
  chest_press: ['db_bench', 'incline_press', 'pushup'],
  shoulder_press: ['db_shoulder', 'incline_press'],
  db_shoulder: ['shoulder_press', 'incline_press'],
  sled_push: ['farmers_walk', 'battle_rope', 'kb_swing'],
  leg_raise: ['dead_bug', 'cable_crunch'],
  pallof: ['woodchop', 'side_plank'],
  interval_walk: ['walk', 'incline_walk', 'bike'],
  walk_4x4: ['interval_walk', 'rower_interval', 'incline_walk'],
  walk: ['incline_walk', 'bike', 'elliptical'],
  kb_swing_two: ['pull_through', 'db_rdl', 'glute_drive'],
  incline_curl: ['hammer_curl', 'cable_curl'],
  pull_up: ['lat_pulldown', 'kneeling_pulldown', 'straight_arm'],
  bench: ['db_bench', 'chest_press', 'incline_press'],
  leg_curl: ['db_rdl', 'pull_through', 'glute_bridge'],
  dip: ['pushdown', 'chest_press', 'chair_dip'],
  run: ['incline_walk', 'elliptical', 'bike'],
}

// ---------- 重量 ----------

/** 没有历史记录时的保守起始重量（kg），都落在店里器械真有的档位上。 */
const START = {
  deadlift: 40, pull_through: 14, seated_row: 25, cable_row_standing: 18, db_row: 14, incline_row: 10, lat_pulldown: 32, kneeling_pulldown: 23,
  straight_arm: 14, face_pull: 9, cable_crunch: 18, pallof: 9, woodchop: 9, chest_press: 20.3, shoulder_press: 14, lateral_raise: 6, pushdown: 14,
  db_bench: 14, incline_press: 10, cable_fly: 4.5, db_shoulder: 8, rear_fly: 4, hammer_curl: 8, cable_curl: 9, overhead_ext: 9, kb_swing: 12,
  kb_swing_two: 12, incline_curl: 6, squat: 30, leg_press: 40, goblet_squat: 12, smith_squat: 10, db_rdl: 12, hip_thrust: 40, glute_drive: 20,
  farmers_walk: 16, leg_extension: 25, calf_raise: 10, lunge: 8, glute_kickback: 4.5, sled_push: 20, bench: 20, leg_curl: 18,
}
const HEAVY = [4.5, 11, 18, 25, 32, 39, 45, 52, 59, 66, 73, 79, 86, 93, 100, 107, 113, 120, 127, 134].flatMap(x => [x, (x * 10 + 23) / 10, (x * 10 + 46) / 10])
const LIGHT = [4.5, 9, 14, 18, 23, 27, 32, 36, 41, 45, 50, 54, 59, 64, 68, 73, 77, 82, 86, 91]
const BELLS = [...Array.from({ length: 10 }, (_, i) => i + 1), ...Array.from({ length: 20 }, (_, i) => 12 + i * 2)]
const KETTLES = [4, 6, 8, 10, 12, 14, 16, 20, 24]
const ON_HEAVY = new Set(['lat_pulldown', 'seated_row', 'chest_press', 'leg_extension'])
/** 只记加上去的片重，不含杆、踏板或橇。 */
const PLATED = new Set(['smith_squat', 'leg_press', 'sled_push', 'glute_drive'])
const SWING = new Set(['kb_swing', 'kb_swing_two'])
const INTERVAL = new Set(['rower_interval', 'ski_interval', 'assault_bike'])
/** 热身、拉伸、体态和平衡的动作。 */
const SOFT = new Set(('jumping_jack high_knees march heel_digs shadow_box shoulder_rolls arm_circles leg_swing hip_circles inchworm greatest chin_tuck wall_angel prone_y open_book ' +
  'pelvic_tilt hip_flexor doorway neck_side hamstring glute_stretch quad_stretch calf_stretch butterfly child_pose cat_cow supine_twist down_dog cobra warrior tree one_leg heel_toe ' +
  'belly_breath short_foot chair_ext heel_raise hamstring_stand glute_stand lat_stretch arm_stretch').split(' '))

/**
 * 只给编号时查这张小表：大类|器械|单位|记不记重量|单侧|一档 -> 编号:组数:次数。从 exercises.json 摘出来的，那边改了这里也要跟着改。
 */
const META = {}
for (const [k, ids] of Object.entries({
  '杠铃||reps|1|0|2.5': 'deadlift:3:6 squat:3:8 hip_thrust:3:10 bench:3:8',
  '绳索||reps|1|0|2.5': 'pull_through:3:12 seated_row:3:10 cable_row_standing:3:12 lat_pulldown:3:10 kneeling_pulldown:3:12 straight_arm:3:12 face_pull:3:15 cable_crunch:3:12 pushdown:3:12 cable_fly:3:12 cable_curl:3:12 overhead_ext:3:12',
  '哑铃|哑铃|reps|1|1|2': 'db_row:3:10 lunge:3:8',
  '哑铃|哑铃|reps|1|0|2': 'incline_row:3:10 lateral_raise:3:12 db_bench:3:10 incline_press:3:10 db_shoulder:3:10 rear_fly:3:12 hammer_curl:3:12 db_rdl:3:10 calf_raise:3:15',
  '徒手||seconds|0|0|0': 'plank:3:30 mountain_climber:3:30 wall_sit:3:30 hundred:2:40 swim:3:20',
  '徒手||reps|0|1|0': 'dead_bug:3:8 reverse_lunge:3:10 step_up:3:10 bird_dog:3:8 side_leg:3:12 clamshell:3:12 mirror_squat:2:8 leg_stretch:2:8',
  '徒手||seconds|0|1|0': 'side_plank:3:20',
  '徒手||reps|0|0|0': 'leg_raise:3:10 pushup:3:8 bw_squat:3:15 glute_bridge:3:15 crunch:3:15 chair_dip:3:10 incline_pushup:3:10 pushup_rotation:2:8 superman:3:12 burpee:3:8 mcgill_curl:3:4',
  '绳索||reps|1|1|2.5': 'pallof:3:10 woodchop:3:10 glute_kickback:3:12',
  '器械||reps|1|0|2.5': 'chest_press:3:10 shoulder_press:3:10 leg_extension:3:12 leg_curl:3:12',
  '壶铃|壶铃|reps|1|1|2': 'kb_swing:3:10',
  '功能区||seconds|0|0|0': 'battle_rope:6:20',
  '有氧||seconds|0|0|0': 'assault_bike:8:20 rower_interval:8:30 ski_interval:8:30',
  '器械||reps|1|0|5': 'leg_press:3:10 glute_drive:3:12',
  '壶铃|壶铃|reps|1|0|2': 'goblet_squat:3:10 kb_swing_two:8:10',
  '史密斯||reps|1|0|2.5': 'smith_squat:3:10',
  '哑铃|哑铃|meters|1|0|2': 'farmers_walk:3:30',
  '有氧||minutes|0|0|0': 'incline_walk:1:25 elliptical:1:20 bike:1:20 rower:1:15 ski_erg:5:2 stair_climb:1:12 interval_walk:5:3 walk:1:30 walk_4x4:4:4 run:1:15',
  '功能区||meters|1|0|5': 'sled_push:4:20',
  '热身||seconds|0|0|0': 'jumping_jack:1:30 high_knees:1:30 heel_digs:1:60 shadow_box:3:40',
  '热身||minutes|0|0|0': 'march:1:3',
  '热身||reps|0|0|0': 'shoulder_rolls:2:10 arm_circles:2:10 inchworm:1:6',
  '热身||reps|0|1|0': 'leg_swing:1:10 hip_circles:1:8 greatest:1:5',
  '体态||reps|0|0|0': 'chin_tuck:2:10 wall_angel:2:10 prone_y:2:10 pelvic_tilt:2:10 chair_ext:2:10 heel_raise:2:12',
  '体态||reps|0|1|0': 'open_book:1:8 short_foot:3:10',
  '体态||seconds|0|1|0': 'hip_flexor:2:20 doorway:2:20 neck_side:1:20',
  '拉伸||seconds|0|1|0': 'hamstring:1:20 glute_stretch:1:20 quad_stretch:1:20 calf_stretch:1:20 supine_twist:1:20 hamstring_stand:1:20 glute_stand:1:20 arm_stretch:1:20',
  '拉伸||seconds|0|0|0': 'butterfly:1:20 child_pose:1:30 down_dog:1:30 cobra:1:20 lat_stretch:1:30',
  '拉伸||reps|0|0|0': 'cat_cow:1:10',
  '平衡||seconds|0|1|0': 'warrior:1:30 tree:1:20 one_leg:3:10',
  '平衡||reps|0|0|0': 'heel_toe:2:10',
  '平衡||minutes|0|0|0': 'belly_breath:1:5',
  '哑铃|哑铃|reps|1|0|1': 'incline_curl:3:10',
  '器械||reps|0|0|0': 'pull_up:3:5 dip:3:6',
})) {
  const [equip, gear, metric, weighted, perSide, step] = k.split('|')
  for (const x of ids.split(' ')) { const [id, sets, target] = x.split(':'); META[id] = { id, equip, gear, metric, weighted: weighted === '1', perSide: perSide === '1', step: +step, sets: +sets, target: +target } }
}
/** 编号或者动作本身都行。 */
const exOf = x => typeof x === 'string' ? META[x] : x

const metricOf = e => e.metric || 'reps'
const gearOf = e => e.gear || e.equip
const isDrill = e => ['热身', '拉伸', '体态', '平衡'].includes(e.equip)
const isLight = e => e.equip === '徒手' || isDrill(e) || gearOf(e).startsWith('户外')
const isLift = e => !!e && !!e.weighted && metricOf(e) === 'reps' && !isLight(e)

function rack(e) {
  if (e.weighted && !PLATED.has(e.id) && (e.equip === '绳索' || e.equip === '器械')) return ON_HEAVY.has(e.id) ? HEAVY : LIGHT
  return gearOf(e).startsWith('壶铃') ? KETTLES : gearOf(e).startsWith('哑铃') ? BELLS : null
}
const below = (r, w) => { for (let i = r.length - 1; i >= 0; i--) if (r[i] <= w) return r[i] }

/** 往上或往下一档。店里没有更重的就停在原处；杠铃再轻也有空杆的 20 公斤。 */
export function notch(ex, w, up) {
  const e = exOf(ex); if (!e) return w
  const step = e.step > 0 ? e.step : 2.5, r = rack(e)
  if (up) return r ? r.find(x => x > w + .01) ?? w : Math.max(e.equip === '杠铃' ? BAR : 0, w + step)
  return r ? below(r, w - .0101) ?? 0 : Math.max(e.equip === '杠铃' ? BAR : 0, w - step)
}
const maxed = (e, w) => { const r = rack(e); return !!r && w > r[r.length - 1] - .01 }
/** 不超过 w 的最近一档。 */
function under(e, w) {
  const r = rack(e), step = PLATED.has(e.id) ? e.step : 2.5
  return Math.max(e.equip === '杠铃' ? BAR : 0, r ? below(r, w + .01) ?? r[0] : Math.floor(w / step + 1e-6) * step)
}
/** 离 w 最近的一档。 */
const near = (e, w) => { const a = under(e, w), b = notch(e, a, true); return b - w < w - a ? b : a }

// ---------- 练过的 ----------

/** 一周想练几天：星期几 -> 用自带计划的哪一天，没写的那天休息。每天都想练的、没答的照旧。 */
const SPREAD = { few: { 1: 1, 3: 2, 5: 5 }, most: { 1: 1, 2: 2, 4: 4, 5: 5 } }
const same = (a, b) => a.length === b.length && a.every((x, i) => x.ex === b[i].ex && x.sets === b[i].sets && x.target === b[i].target)
/** 自带计划的某一天。一周四五天、只喜欢有氧不选力量的，周四换成间歇，挪到周三，免得挨着练腿。 */
export function stockDay(state, dow) {
  const a = state.about, likes = a?.likes || []
  const week = a?.days === 'most' && likes.includes('cardio') && !likes.includes('strength') ? { 1: 1, 2: 2, 3: 3, 5: 5 } : SPREAD[a?.days]
  return week ? TEMPLATE[week[dow] || 7] : TEMPLATE[dow]
}
/** 自己改过、固定过的那天用自己的；没动过的跟着答案走。 */
export const planOf = (state, dow) => { const p = state.plan?.[dow]; return p && (p.fixed || !same(p.items || [], TEMPLATE[dow].items)) ? p : stockDay(state, dow) }

class Past {
  constructor(state) {
    this.start = num(state.start || today()); this.level = state.about?.level || ''
    this.logs = new Map(Object.entries(state.logs || {}).map(([k, l]) => [num(k), l]).sort((a, b) => a[0] - b[0]))
    this.days = []; this.lifted = []; const solid = []; const got = new Map()
    for (const [k, log] of this.logs) {
      const seen = new Map(), own = planOf(state, dowOf(k)).items || []
      for (const i of log.items || []) {
        const all = i.sets || [], done = all.filter(s => s.done).map(s => ({ w: META[i.ex]?.weighted === false || s.w == null || s.w === '' || !Number.isFinite(+s.w) ? null : +s.w, r: +s.r || 0 }))
        // 同一天同一个动作有两张卡的，只认头一张；多出来的不算进度。
        // 用重量的动作只留下一组的，多半是中途停了或换走了，不当作做满；计划里本来就只有一组的除外。
        const floor = META[i.ex]?.weighted && own.find(x => x.ex === i.ex)?.sets !== 1 ? 2 : 0
        if (done.length && !seen.has(i.ex)) seen.set(i.ex, { sets: done, need: Math.max(all.length, i.need || 0, floor), base: i.target, light: !!i.easy, ask: +i.ask || 0 })
      }
      if (!seen.size) continue
      this.days.push(k); got.set(k, seen)
      if ([...seen.values()].some(s => s.sets.some(x => x.w != null))) this.lifted.push(k)
      if ([...seen.keys()].some(ex => !SOFT.has(ex) || own.some(i => i.ex === ex))) solid.push(k)
    }
    this.solid = solid; this.weeks = new Set(solid.map(mon)); this.by = new Map()
    for (const [k, seen] of got) { const easy = this.easy(k, k)
      for (const [ex, s] of seen) { if (!this.by.has(ex)) this.by.set(ex, []); this.by.get(ex).push({ ...s, day: k, easy: easy || s.light, hard: this.logs.get(k).feel === 'hard', whole: s.sets.length >= s.need }) } }
  }
  /** 那天之前练这个动作的每一次，从早到晚。 */
  of(ex, before) { return (this.by.get(ex) || []).filter(s => s.day < before) }
  /** 连着练到第几周；中间有一整周没练，就从下一周重新数。now 以后的日子当作会照常练。 */
  block(k, now) {
    const m = mon(k), first = mon(this.start); if (m < first) return 0
    let w = Math.min(m, mon(now)) - 7; while (w >= first && this.weeks.has(w)) w -= 7
    return (m - Math.max(first, w + 7)) / 7 + 1
  }
  /** 减量周：连着练满六周后的那一周。那天记下过的，以当时的为准。 */
  easy(k, now) { const e = this.logs.get(k)?.easy; if (typeof e === 'boolean') return e; const b = this.block(k, now); return b > 0 && b % DELOAD_EVERY === 0 }
  /** 从 a 到 b，中间最长空了多少天。 */
  idle(list, a, b) { let p = a, m = 0; for (const x of list) if (x > a && x <= b) { m = Math.max(m, x - p); p = x } return Math.max(m, b - p) }
  /** 停了两周多以后回来的头一个礼拜。 */
  back(k, now) {
    if (k < now) return false
    const l = this.solid.filter(x => x <= now); if (!l.length) return false
    if (now - l[l.length - 1] > GAP) return k < now + 7
    let i = l.length - 1; while (i > 0 && l[i] - l[i - 1] <= GAP) i--
    return i > 0 && k < l[i] + 7
  }
  /** 照计划走的话，从现在到 k 之前还会碰到几次同一个星期几。 */
  ahead(k, now) {
    const last = this.days.filter(x => x < k).pop()
    return Math.max(0, Math.floor((k - Math.max(this.start, now, last == null ? this.start : last + 1)) / 7))
  }
  /** 间歇做几轮：从 5 轮起，同样的轮数做过两次就加一轮；停过两周多，就从回来那次的轮数重新往上走。 */
  rounds(k, now, plan) {
    if (plan <= EASY_ROUNDS) return plan
    let c = EASY_ROUNDS, n = 0, prev = 0, hard = false
    for (const s of [...INTERVAL].flatMap(x => this.of(x, k)).filter(s => !s.easy).sort((a, b) => a.day - b.day)) {
      if (prev > 0 && (s.day - prev > 28 || this.idle(this.days, prev, s.day) > GAP)) { c = Math.min(c, EASY_ROUNDS); n = 0 }
      prev = s.day; hard = s.hard; const z = s.sets.length
      if (z > c) { c = z; n = 1 } else if (z === c && !s.hard && ++n === 2) { c++; n = 0 }
    }
    const more = this.ahead(k, now)
    if (prev > 0 && (k - prev > 28 + 7 * more || this.idle(this.days, prev, Math.max(prev, Math.min(k, now))) > GAP)) { c = Math.min(c, EASY_ROUNDS); n = 0 }
    return Math.min(plan, c + (hard ? 0 : Math.floor((n + more) / 2)))
  }
  /** 杠铃动作还在用替代动作过渡：从真正开始练的那天数起两周，而且替代动作做过两次。 */
  easing(ex, k, now) {
    const sub = EASE[ex]?.[0]; if (!sub || this.level === 'steady') return false
    const first = this.days.find(x => x >= this.start) ?? Math.max(this.start, now)
    if (k < first + (this.level === 'new' ? 4 : EASE_WEEKS) * 7) return true
    return this.of(ex, k).length + this.of(sub, k).length + this.ahead(k, now) < 2
  }
}

// ---------- 某一天 ----------

/** 从开始那周的周一数起，date 是第几周；开始之前是 0 或负数。 */
export const week = (startDate, date) => Math.floor((num(date) - mon(num(startDate))) / 7) + 1

const halve = n => n <= 1 ? n : Math.floor((n + 1) / 2)

/**
 * 某天的安排。easy 是减量周，back 是停了两周多回来的头一个礼拜（组数同样减半）。
 * now 是今天，之后的日子当作会照常练；一般不用传。
 */
export function dayPlan(date, state, lib, now = today()) {
  const k = num(date), n = num(now), p = new Past(state)
  if (k < p.start) return { title: '未开始', items: [], easy: false, back: false, rest: true }
  const base = planOf(state, dowOf(k)), easy = p.easy(k, n), back = p.back(k, n), low = easy || back
  // 头一回开始练的前七天：每个力量动作少一组，让身体先认认路。说自己刚开始的延到两周，一直在练的不用。
  const green = !low && p.level !== 'steady' && k < (p.days[0] ?? Math.max(p.start, n)) + (p.level === 'new' ? 14 : 7)
  const items = (base.items || []).map(t => {
    const dose = green && isLift(lib[t.ex]) ? Math.max(-1, Math.min(0, 2 - t.sets)) : 0
    let r = { ex: t.ex, sets: t.sets + dose, target: t.target, rest: t.rest ?? 0, note: t.note || '' }
    if (p.easing(t.ex, k, n)) { const [ex, sets, target] = EASE[t.ex]; r = { ex, sets: sets + dose, target, rest: lib[ex]?.rest ?? r.rest, note: '' } }
    if (INTERVAL.has(r.ex)) r.sets = p.rounds(k, n, r.sets)
    if (r.ex === 'incline_walk' && r.note === SLOPES[2]) {
      // 先走满时长，再每走满四次抬高一点；隔了四个礼拜没走，从最缓的重新来。减量、刚回来，退一档。
      const l = p.of(r.ex, k), end = Math.min(k, n); let i = l.length
      while (i > 0 && (i === l.length ? end : l[i].day) - l[i - 1].day <= 28) i--
      const step = Math.trunc((l.length - i + p.ahead(k, n) - 2) / 4) - (low ? 1 : 0)
      r.note = SLOPES[Math.max(0, Math.min(2, step))]
    }
    if (low) {
      if (back && INTERVAL.has(r.ex)) r.sets = Math.min(r.sets, EASY_ROUNDS)
      else if (!back && r.ex === 'interval_walk') r.sets = Math.max(r.sets - 1, Math.min(r.sets, 2))
      else if (!(lib[r.ex] && isDrill(lib[r.ex]))) r.sets = halve(r.sets)
    }
    return r
  })
  return { title: base.title, items, easy, back, green, rest: !items.length }
}

// ---------- 下次用多重 ----------

/** 照 Epley 公式折成只能做一次的重量；次数很多时不准，封顶按 20 次算。 */
const max1 = (w, reps) => w * (1 + Math.min(reps, 20) / 30)
/** w 做 reps 次的本事，换成 to 大约能做几次。 */
const fit = (w, reps, to) => Math.floor(30 * (w * (1 + reps / 30) / to - 1) + 1e-6)
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
/** 建议加重时加多少：腿举和雪橇底子重，一次加两档；已经是店里最重的，就还是它。 */
const climb = (e, w) => { if (maxed(e, w)) return w; const u = notch(e, w, true); return e.id === 'leg_press' || e.id === 'sled_push' ? notch(e, u, true) : u }
const gentle = (e, w, up) => e.equip === '杠铃' || PLATED.has(e.id) || up <= w * 1.12
/** 停得越久退得越多。 */
const ease = (idle, since) => idle > 56 ? .65 : idle > 28 ? .8 : idle > GAP ? .9 : since > 28 ? .9 : 1
/** 练同一块、器材也一样的几组动作；没练过的参考练过的起步。杠铃深蹲、硬拉和只记片重的不参考。从 exercises.json 摘出来的。 */
export const PEERS = ['pull_through glute_kickback', 'seated_row cable_row_standing lat_pulldown kneeling_pulldown straight_arm', 'db_row incline_row',
  'pallof woodchop', 'pushdown overhead_ext', 'db_bench incline_press', 'hammer_curl incline_curl', 'kb_swing kb_swing_two'].map(x => x.split(' '))
/** 那次真正站住的重量：做够次数的里面最重的；都没做够就看最轻的。 */
const worked = s => { const l = s.sets.filter(z => z.w > 0), ok = l.filter(z => z.r >= (s.base || 0)); return ok.length ? Math.max(...ok.map(z => z.w)) : Math.min(...l.map(z => z.w)) }
/**
 * 没练过的动作从多重开始：看同类动作近两个月用的重量是起步的几倍，停过的照样往下退，取最小的那个。没有可参考的给 null。
 * 比起步强的再往轻里放；flat 是正歇着、刚回来、那儿不舒服过，只从起步重量开始。
 */
function guess(e, p, k, now, flat) {
  const start = START[e.id] ?? 0, near = []
  for (const x of start > 0 ? PEERS.find(g => g.includes(e.id)) || [] : []) {
    const s = x === e.id ? null : p.of(x, k).filter(s => !s.easy && s.sets.some(z => z.w > 0)).pop()
    if (s && now - s.day <= 60) near.push(Math.min(2, worked(s) / START[x]) * ease(p.idle(p.lifted, s.day, now), now - s.day))
  }
  if (!near.length) return null
  const q = Math.min(...near)
  return q < .999 ? Math.min(start, under(e, start * q)) : flat ? start : Math.max(start, under(e, start * q * .8))
}
/** 组数最多的那个重量，一样多就取先出现的。 */
function bulkOf(sets) { const m = new Map(); for (const s of sets) m.set(s.w, (m.get(s.w) || 0) + 1); let b = null; for (const [w, n] of m) if (!b || n > b.n) b = { w, n }; return b }
const least = sets => Math.min(...sets.map(s => s.r))

/**
 * 下次该用多重、做几次，全从做过的记录里推出来。id 是动作编号，或者 lib 里的那个对象。
 * 每组都做满才往上走；一档太大就先多做几下；同一个重量两次都没长进，就退一步再来。
 * when 可以是日期，或 {date, now, target, sets, hold, easy}：hold 是这次先不加；easy 是那天特意放轻；target、sets 是当天卡片上写的，不给就照每周安排、再照动作自己的。
 * date 当天的记录不算在内，练到一半数字不会变。weight 是 null 就是不用记重量。
 * why：first 头一回、keep 照旧、up 加重、more 多做几下、trade 换重一档先少做几下、drop 退一步、again 回到原来的重量、back 停练回来、easy 减量周、hard 上次觉得吃力所以不加。
 */
export function suggest(id, state, when = {}) {
  const ex = exOf(id); if (!ex) return { weight: null, target: 10, why: 'first' }
  const o = typeof when === 'string' ? { date: when } : when || {}, date = o.date || today(), k = num(date), n = Math.min(k, num(o.now || today()))
  const p = new Past(state), goal = o.target || goalOf(ex, state, dowOf(k)), sets = o.sets || ex.sets || 3
  // 减量周的成绩不参考，除非这个动作只在减量周练过。
  const ever = p.of(ex.id, k), hard = ever.filter(s => !s.easy), all = hard.length ? hard : ever, easy = p.easy(k, num(o.now || today()))
  const kg = all.filter(s => s.sets.some(x => x.w != null)).map(s => ({ ...s, sets: s.sets.filter(x => x.w != null) }))
  const r = SWING.has(ex.id) ? swing(ex, goal, sets, n, p, kg, easy)
    : ex.weighted ? lift(ex, goal, n, p, kg, easy, ever.map(s => s.day))
    : grows(ex, goal) ? hold(ex, goal, n, p, all, easy)
    : { weight: null, target: goal, why: 'keep' }
  // 头一回：有同类动作可参考的照着来；没有的，刚开始练的、或者会压到要小心的地方的，从八折起步。之后照常加。
  if (r.why === 'first' && r.weight > 0) {
    const load = ex.load || [], sore = (state.aches || []).some(a => num(a.date) <= k && num(a.date) >= k - 14 && a.at?.some(j => load.includes(j)))
    const like = guess(ex, p, k, n, easy || o.easy || o.hold || sore || p.back(k, num(o.now || today())))
    if (like != null) r.weight = like
    else if (p.level === 'new' || load.some(j => state.about?.care?.includes(j))) r.weight = Math.min(r.weight, under(ex, r.weight * .8))
  }
  // 上次练完说吃力（减量周里说的也算）：这次先不加，照上次真正做到的来，不会比平常练的更重。
  const last = ex.weighted ? kg[kg.length - 1] : all[all.length - 1]
  if (last && (o.hold || last.hard || ever[ever.length - 1].hard) && (['up', 'more', 'trade', 'again'].includes(r.why) || r.weight > r.now + .01)) {
    const did = r.did > 0 ? r.did : least(last.sets)
    return { weight: r.why === 'again' ? Math.min(r.soft, r.weight) : r.now ?? r.weight, target: r.why === 'again' ? goal : r.why === 'more' || r.why === 'trade' ? did : Math.min(goal, did), why: 'hard' }
  }
  return { weight: r.weight, target: r.target, why: r.why }
}

function goalOf(ex, state, dow) {
  for (const d of [dow, 1, 2, 3, 4, 5, 6, 7]) for (const i of planOf(state, d).items || []) {
    if (i.ex === ex.id) return i.target
    if (EASE[i.ex]?.[0] === ex.id) return EASE[i.ex][2]
  }
  return ex.target || 10
}

/** 不用重量、但可以一点点往上加的动作：徒手力量和匀速有氧。练完慢慢骑的那一刻钟不加。 */
const grows = (e, goal) => e.equip === '徒手' && e.id !== 'mcgill_curl' || e.equip === '有氧' && metricOf(e) === 'minutes' && goal >= 20

/** 壶铃摆动：次数一直是计划里写的，同一个重量做满六次训练才换一档，一档跨得大的要十二次。 */
function swing(e, goal, sets, k, p, all, easy) {
  let w = START[e.id] ?? 0; if (!all.length) return { weight: w, target: goal, why: 'first' }
  const down = x => notch(e, x, false) || x
  let r = goal, why = 'keep', good = 0, bad = 0, prev = 0, top = w
  for (const s of all) {
    const was = top; top = bulkOf(s.sets).w
    if (top !== was || prev > 0 && p.idle(p.lifted, prev, s.day) > GAP) { good = 0; bad = 0 }
    prev = s.day; w = top; why = 'keep'
    if (s.whole && s.sets.every(x => x.r >= Math.min(goal, s.base || goal))) { good++; bad = 0 }
    else { good = 0; if (++bad >= 2) { w = down(top); bad = 0; if (w < top) why = 'drop' } }
  }
  const last = all[all.length - 1], did = least(last.sets), f = ease(p.idle(p.lifted, prev, k), k - prev)
  if (f < 1) { w = Math.min(w, near(e, top * f)) || w; why = 'back'; if (w > top - .01) r = Math.min(r, did) }
  else if (easy) { w = Math.min(w, near(e, top * .85)); why = 'easy' }
  else if (why === 'keep' && sets <= last.need && !maxed(e, w)) { const up = notch(e, w, true); if (good >= (up > w * 1.2 ? 12 : 6)) { w = up; why = 'up' } }
  return { weight: w, target: r, why, now: top, did }
}

function lift(e, goal, k, p, all, easy, on) {
  const start = START[e.id] ?? 0
  if (!all.length) return { weight: start, target: goal, why: 'first' }
  const meters = metricOf(e) === 'meters', inc = meters ? 5 : goal >= 10 ? 2 : 1
  const cap = Math.floor((goal * 3 + 1) / 2), low = Math.ceil(goal * .6), half = Math.floor((goal + 1) / 2)
  /** 到 b 那天，这个动作隔了多久没碰；减量周里练的也算碰过。 */
  const since = b => { const l = on.filter(x => x < b); return l.length ? b - l[l.length - 1] : 0 }
  /** 走的路按五米算。 */
  const snap = x => meters ? Math.floor(x / 5) * 5 : Math.floor(x)
  /** 比 x 轻的 to 拿得到、也还算是在练。 */
  const real = (to, x) => to < x - .01 && (to > 0 || PLATED.has(e.id)) && !(e.equip === '杠铃' && to < BAR)
  // now、did 是上次真正练的重量和次数，peak、had 是停练以前的，回去时走得快一些。
  let w = start, r = goal, why = 'keep', now = 0, did = goal, peak = 0, had = goal
  let light = false, soft = 0, stuck = null, tries = 0, wall = 0, more = 0, prev = 0, cliff = 0
  // 建议加重，却自己调回原来的重量：no 是连着几次，held 是已经停着不提了几次。
  let no = 0, held = 0
  for (const s of all) {
    const old = now, done = s.sets, rest = prev === 0 ? 1 : ease(p.idle(p.lifted, prev, s.day), since(s.day)); prev = s.day
    // 次数差得远的练法（比如 5×5 和 4×8）折成这边的重量再看。
    const far = metricOf(e) === 'reps' && Math.abs((s.base || goal) - goal) > 2
    // 试重时一路往上加的轻组不算，看最后站住的那个重量。
    const ok = done.filter(x => x.r >= goal).map(x => x.w), met8 = ok.length ? Math.max(...ok) : null, bulk = bulkOf(done)
    const at0 = far ? Math.max(...done.map(x => x.w)) : met8 == null ? Math.min(...done.map(x => x.w))
      // 大多数组在更重的重量上，只是最后一组退轻了，还按重的那个看。
      : bulk.w > met8 && done.filter(x => x.w === met8).length < Math.min(2, bulk.n) ? bulk.w : met8
    const at = done.filter(x => x.w === at0), few = least(at)
    const top = far ? near(e, max1(at0, few) / (1 + goal / 30)) : at0
    const m = far ? goal : few, avg = far ? goal : at.reduce((a, x) => a + x.r, 0) / at.length
    if (now > 0 && rest < 1 && top < now - .01 && now > peak) { peak = now; had = did }
    if (far) {
      // 一次轻了不往下拉，连着两次都轻才当真；停过一阵就以这次为准。
      const low2 = top < w * .905 && top < now * .905
      if (now === 0 || rest < 1 || low2 && light) { w = top; r = goal; now = top; did = goal; peak = 0; stuck = null; light = false }
      else { if (s.whole && top > w) { w = top; r = goal } if (top > now) { now = top; did = goal } light = low2; soft = top }
      why = 'keep'; continue
    }
    // 哪天状态不好自己减了重，下次还按原来的走；连着两次都轻，才当真。
    if (!light && rest === 1 && m >= goal && top < w * .905 && top < now * .905) { light = true; soft = top; why = 'again'; continue }
    light = false
    // 时间不够少做了几组，不进也不退。
    if (!s.whole && rest === 1 && avg >= goal / 3 && (Math.abs(top - w) < .01 || Math.abs(top - now) < .01)) {
      if (top > now - .01) { now = top; did = m }
      why = w > top + .01 ? (r < goal ? 'trade' : 'up') : 'keep'; continue
    }
    const end = done[done.length - 1], tail = at[at.length - 1].r
    const met = Math.abs(top - w) < .01 && m >= r, full = s.whole && m >= goal && end.w === top && at.length >= Math.min(2, s.need); now = top; did = m
    if (rest < 1 || old > 0 && Math.abs(top - old) > .01) no = held = 0
    else if (full && s.ask > top + .01) no++
    if (full) {
      // 刚退下来的，先回到没做成的那个重量，别一步跨过去。
      stuck = null; const up = top < cliff - .01 && !maxed(e, top) ? notch(e, top, true) : climb(e, top)
      if (up <= top) { peak = 0; w = top; r = Math.min(Math.max(m, goal) + inc, goal * 2); why = r > m ? 'more' : 'keep' }
      else if (top < peak - .01) {
        w = Math.min(peak, Math.max(up, near(e, Math.min((top + peak) / 2, top * 1.15))))
        r = gentle(e, top, w) ? goal : clamp(snap(Math.min(fit(peak, had, w), fit(top * 1.15, tail, w))), snap(half), goal); why = r < goal ? 'trade' : 'up'
      } else {
        peak = 0
        if (gentle(e, top, up)) { const two = climb(e, up); w = tail >= goal + 4 && two <= top * 1.155 && top > cliff - .01 ? two : up; r = goal; why = 'up' }
        else if (meters) { if (m >= goal + 10) { w = up; r = goal; why = 'up' } else { w = top; r = snap(m) + 5; why = 'more' } }
        else {
          const can = fit(top, m, up), most = up === wall ? Math.min(goal * 2, cap + more) : cap
          if (can >= low || m >= most) { w = up; r = clamp(can, half, goal); why = r < goal ? 'trade' : 'up' } else { w = top; r = Math.min(m + inc, most); why = 'more' }
        }
      }
      // 连着两次都没往上走，就先停在这儿，隔三次再提。
      if (no >= 2 && w > top + .01) {
        if (held < 3) { held++; w = top; r = meters || gentle(e, top, up) ? goal : Math.min(m, cap); why = 'keep' } else { no = 1; held = 0 }
      }
    } else {
      // 做满了但不是一口气在这个重量上做完的：还用它，一次次加上来的次数留着。
      const was = stuck; r = s.whole && m >= goal && !meters && !gentle(e, top, climb(e, top)) ? Math.min(m, cap) : goal; why = 'keep'; w = top; stuck = null
      if (m < goal && (s.whole || avg < goal / 3)) {
        peak = 0
        const big = !gentle(e, notch(e, top, false), top)
        tries = !was || was[0] !== top || met || rest < 1 || avg > was[1] + .01 ? 1 : tries + 1
        // 只差一点的多试一回，换了大档的多给几次；连三分之一都做不到就是太重了，马上退。
        const chances = avg < goal / 3 ? 1 : big && avg >= low ? 4 : avg >= goal * .9 ? 3 : 2
        let down = top
        if (tries >= chances) { down = big ? notch(e, top, false) : near(e, top * .9); if (down > top - .01) down = notch(e, top, false) }
        if (real(down, top)) { w = down; why = 'drop'; cliff = top; if (big) { if (!meters) r = clamp(fit(top, avg, down), goal, cap); more = wall === top ? more + inc * 2 : inc * 2; wall = top } }
        else { r = Math.min(goal, met ? snap(m) + inc : snap(avg) + (meters ? 5 : 1)); stuck = [top, tries > 1 && was ? was[1] : avg] }
      } else if (!s.whole) r = Math.min(goal, Math.max(snap(m), meters ? 5 : 1))
    }
  }
  const idle = p.idle(p.lifted, prev, k), f = ease(idle, since(k))
  if (f < 1) {
    // 真停过，就从上次实际练的往下退；只是这个动作隔得久，还照着以前的本事算。
    const to = Math.min(w, near(e, (idle > GAP ? now : Math.max(now, peak)) * f), light && idle > GAP ? soft : w), same = to > now - .01
    if (to < w - .01 || r > did || r !== goal) { const d = notch(e, now, false), h = same && did < low && real(d, now); w = h ? d : to; r = h || !same ? goal : Math.min(goal, did); why = 'back' }
  }
  // 刚换上去、次数还没做满的，八五折又落在同一档，就用再轻一档的。
  if (easy) {
    let to = near(e, now * .85); if (to >= now - .01 && did < goal) { const d = notch(e, now, false); if (real(d, now)) to = d }
    if (to < Math.min(w, now) - .01) { w = to; r = goal } else if (w < now - .01) r = Math.min(r, goal); else { w = now; r = Math.min(goal, did) }
    why = 'easy'
  }
  return { weight: w, target: r, why, now, did, soft }
}

/** 平板、举腿这类动作：每组都做到了，下次多几秒或多一下，到了头就稳在那儿。匀速有氧是同样的时长做过两次才加五分钟。 */
function hold(e, goal, k, p, past, easy) {
  const metric = metricOf(e), step = metric === 'reps' ? 1 : 5, long = metric === 'minutes'
  const all = past.filter(s => Math.abs((s.base || goal) - goal) <= (long ? 5 : step === 1 ? 3 : 10))
  if (!all.length) return { weight: null, target: goal, why: 'first' }
  const cap = metric === 'seconds' ? Math.max(goal, e.perSide ? 45 : 60) : long ? (e.id === 'stair_climb' ? Math.max(goal, 20) : goal + 10) : goal + (e.perSide ? 4 : 5)
  let r = goal, why = 'keep', n = 0, prev = 0
  for (const s of all) {
    prev = s.day; const m = least(s.sets), snap = Math.floor(m / step) * step
    if (!s.whole) { r = Math.min(r, Math.max(goal, snap)); why = 'keep' }
    else if (m < goal) { r = long ? goal : Math.min(goal, Math.floor(Math.floor(s.sets.reduce((a, x) => a + x.r, 0) / s.sets.length) / step) * step + step); n = 0; why = 'keep' }
    else if (long) { n = snap >= r ? n + 1 : 1; r = n >= 2 && snap < cap ? snap + step : snap; if (r > snap) n = 0; why = r > snap ? 'more' : 'keep' }
    else { r = snap >= cap ? snap : snap + step; why = r > m ? 'more' : 'keep' }
  }
  const f = ease(p.idle(p.days, prev, k), 0)
  if (f < 1) { r = Math.max(step, Math.floor(r * f / step) * step); why = 'back' }
  if (easy) { r = Math.min(r, goal); why = 'easy' }
  return { weight: null, target: r, why }
}

// ---------- 换动作 ----------

/**
 * 可以替换的动作，最合适的在前，最多六个，给的是编号。items 里已经有的不给。
 * 杠铃硬拉、深蹲过了头两周的过渡才给：传 state（和 date）才判断得了，不传就不给。
 */
export function swaps(exId, items, lib, state, date = today()) {
  const e = lib[exId]; if (!e) return []
  const have = new Set((items || []).map(i => i.ex)); have.add(exId)
  const p = state && new Past(state), k = num(date)
  const ids = [...(ALTERNATIVES[exId] || []), ...Object.keys(ALTERNATIVES).filter(a => ALTERNATIVES[a].includes(exId)),
    ...Object.values(lib).filter(x => x.primary?.[0] === e.primary?.[0] && isLight(x) === isLight(e) && (isDrill(e) || !isDrill(x)) && isLift(x) === isLift(e)).map(x => x.id)]
  return [...new Set(ids)].filter(id => lib[id] && !have.has(id) && !(EASE[id] && (!p || p.easing(id, k, k)))).slice(0, 6)
}

// ---------- 热身 ----------

const LEGS = new Set(['quads', 'glutes', 'hamstrings', 'calves'])
const UPPER = new Set(['lats', 'traps', 'rear_delt', 'biceps', 'forearm', 'chest', 'front_delt', 'side_delt', 'triceps'])

/** 先走一会儿让身体热起来，再活动今天要用的关节。day 是 dayPlan 的结果；休息日没有热身。 */
export function warmup(day, lib) {
  const items = day?.items || []; if (!items.length) return []
  const home = items.every(i => lib[i.ex] && isLight(lib[i.ex])), first = items.find(i => INTERVAL.has(i.ex) || isLift(lib[i.ex]))?.ex
  const go = home ? ['march', 120, '手臂摆起来，膝盖慢慢抬高'] : first === 'rower_interval' ? ['rower', 240, '轻松划，最后一分钟快一点'] : first === 'ski_interval' ? ['ski_erg', 240, '轻松拉，最后一分钟快一点']
    : first === 'assault_bike' ? ['bike', 240, '轻松骑，最后一分钟快一点'] : ['incline_walk', 240, '时速 5 公里，坡度 2%，走到身体发热']
  const main = items.map(i => lib[i.ex]).filter(e => e && !isDrill(e) && metricOf(e) !== 'minutes').slice(0, 3)
  const low = main.some(e => LEGS.has(e.primary[0]) || EASE[e.id]), up = main.some(e => UPPER.has(e.primary[0]))
  const more = []
  if (low) more.push(['leg_swing', 40, '扶稳，一条腿 20 秒'], ['hip_circles', 30, '慢慢画大圈，两个方向都来'], ['bw_squat', 30, '蹲到舒服的深度就好'])
  if (up || !low) more.push(['arm_circles', 30, '从小圈画到大圈'], ['cat_cow', 40, '跟着呼吸，把背拱起来再放下去'], ['incline_pushup', 30, '手撑在凳子上，轻轻推'])
  const pick = more.filter(w => lib[w[0]] && !(low && up && (w[0] === 'incline_pushup' || w[0] === 'cat_cow'))).slice(0, 4)
  return [go, ...pick].map(([ex, s, say]) => ({ ex, name: lib[ex]?.name || ex, dose: `${s >= 60 ? s / 60 + ' 分钟' : s + ' 秒'}，${say}`, seconds: s }))
}
