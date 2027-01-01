// 跑法：node --test tests/*.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { warmSteps, coolSteps, kindOf, lines } from '../web/prep.js'
import { TEMPLATE, dayPlan, suggest, swaps } from '../web/logic.js'
import { drill, minutes, ramps } from '../web/ways.js'

const json = f => JSON.parse(fs.readFileSync(new URL('../web/' + f, import.meta.url)))
const all = json('exercises.json'), lib = Object.fromEntries(all.map(e => [e.id, e])), combos = json('combos.json')
const NEW = ['hamstring_stand', 'glute_stand', 'lat_stretch', 'arm_stretch']
const days = [...Object.values(TEMPLATE), ...combos].map(d => d.items).filter(l => l.length)
const sum = l => l.reduce((a, s) => a + s.seconds, 0), of = (...ids) => ids.map(ex => ({ ex })), did = (...ids) => ids.map(ex => ({ ex, sets: 3, note: '' }))
const JOINTS = [[], ['shoulder'], ['knee'], ['back'], ['ankle'], ['hip'], ['knee', 'back', 'shoulder', 'wrist', 'elbow', 'ankle', 'neck', 'hip']]

test('热身按推、拉、蹲、髋、间歇区分', () => {
  for (const [ex, k] of Object.entries({ chest_press: 'push', lat_pulldown: 'pull', squat: 'squat', deadlift: 'hinge', rower_interval: 'interval', pallof: 'core' })) assert.equal(kindOf(of(ex), lib), k)
  assert.equal(new Set(['chest_press', 'lat_pulldown', 'squat', 'deadlift', 'rower_interval'].map(x => JSON.stringify(warmSteps(of(x), lib)))).size, 5)
})

test('间歇日全程同一台机器，最后三次十秒', () => {
  for (const [ex, on] of [['rower_interval', 'rower'], ['ski_interval', 'ski_erg'], ['assault_bike', 'assault_bike']]) {
    const w = warmSteps(of(ex, 'plank'), lib)
    assert.ok(w.every(s => s.ex === on)); assert.equal(w.filter(s => s.stage === 2 && s.seconds === 10).length, 3); assert.ok(w.at(-1).seconds >= 40)
  }
})

test('每天的热身：热起来 3–5 分钟，活动开 2–3 分钟，单侧拆成左右', () => {
  for (const l of days) { const w = warmSteps(l, lib), t = i => sum(w.filter(s => s.stage === i))
    if (kindOf(l, lib) !== 'interval') { assert.ok(t(0) >= 180 && t(0) <= 300); assert.ok(t(1) >= 70 && t(1) <= 180, String(t(1))) }
    w.forEach((s, i) => { if (s.side === 0) assert.deepEqual([w[i + 1].ex, w[i + 1].side, w[i + 1].seconds], [s.ex, 1, s.seconds]); if (s.stage === 1 && lib[s.ex].perSide) assert.notEqual(s.side, undefined) }) }
})

test('放松 3–6 分钟，只看做过的，避开不舒服的地方', () => {
  for (const l of days) for (const sore of JOINTS) {
    const c = coolSteps(l, lib, sore); if (c[0]?.ex === 'belly_breath') { assert.equal(c.length, 1); continue }; if (l.every(i => drill(lib[i.ex])) || l.some(i => lib[i.ex].equip === '拉伸')) { assert.equal(c.length, 0); continue }
    assert.ok(sum(c) > 0 && sum(c) <= 360, l[0].ex + sum(c)); if (!sore.length) assert.ok(sum(c) >= 180, l[0].ex + sum(c))
    assert.ok(!c.some(s => (lib[s.ex].load || []).some(j => sore.includes(j)))); assert.ok(!c.some(s => lib[s.ex].gear === '瑜伽垫'))
    for (const s of warmSteps(l, lib, sore)) if (s.stage === 1 && kindOf(l, lib) !== 'interval') assert.ok(!(lib[s.ex].load || []).some(j => sore.includes(j)))
  }
  const ex = l => coolSteps(l, lib).map(s => s.ex)
  assert.ok(ex(did('chest_press', 'pushdown')).includes('doorway')); assert.ok(ex(did('chest_press', 'pushdown')).includes('arm_stretch'))
  assert.ok(ex(did('lat_pulldown')).includes('lat_stretch')); assert.ok(ex(did('squat')).includes('quad_stretch')); assert.ok(ex(did('deadlift')).includes('glute_stand'))
  assert.equal(ex(did('rower_interval'))[0], 'rower')
  assert.ok(!ex([...did('rower_interval'), { ex: 'bike', sets: 1, note: '慢慢来，让心跳落下来' }]).includes('bike'))
  assert.deepEqual(coolSteps([{ ex: 'squat', sets: 0 }], lib), [])
})

test('新拉伸不算训练：不影响计划、加重和替换', () => {
  const log = (ids, w, easy) => ({ done: true, items: ids.map(ex => ({ ex, target: 10, sets: [1, 2, 3].map(() => ({ w, r: 10, done: true })) })) })
  const base = { start: '2026-11-02', logs: { '2026-11-03': log(['chest_press'], 20.3), '2026-11-10': log(['chest_press'], 25) } }
  const plus = structuredClone(base); for (const d of ['2026-11-20', '2026-11-27', '2026-12-04']) plus.logs[d] = log(NEW, null)
  for (const d of ['2026-12-08', '2026-12-22']) { assert.deepEqual(dayPlan(d, plus, lib, d), dayPlan(d, base, lib, d)); assert.deepEqual(suggest('chest_press', plus, { date: d, now: d }), suggest('chest_press', base, { date: d, now: d })) }
  const old = Object.fromEntries(all.filter(e => !NEW.includes(e.id)).map(e => [e.id, e]))
  for (const id in old) if (!drill(old[id])) assert.deepEqual(swaps(id, [], lib), swaps(id, [], old), id)
  for (const id of NEW) { assert.ok(drill(lib[id])); assert.equal(lib[id].pose.a.length, 31); assert.equal(lib[id].pose.b.length, 31) }
})

test('第三步的轻重量热身组还在', () => assert.ok(ramps(of('squat', 'db_rdl'), 0, 60, lib).length >= 2))

test('离线清单里的文件都在', () => {
  const sw = fs.readFileSync(new URL('../web/sw.js', import.meta.url), 'utf8'), list = sw.match(/F=\[(.*?)\]/)[1].match(/'([^']+)'/g).map(s => s.slice(1, -1))
  for (const f of list) if (f !== './') assert.ok(fs.existsSync(new URL('../web/' + f, import.meta.url)), f)
  for (const f of fs.readdirSync(new URL('../web/', import.meta.url))) if (f !== 'sw.js') assert.ok(list.includes(f), f)
})

test('清单：两侧并成一行，一快一慢的几趟并成一行，步数不多不少', () => {
  for (const l of days) for (const w of [warmSteps(l, lib), coolSteps(l, lib)]) { const x = lines(w)
    assert.equal(x.reduce((n, y) => n + y.n, 0), w.length); x.forEach((y, i) => assert.equal(y.from, i ? x[i - 1].from + x[i - 1].n : 0))
    for (const y of x) assert.equal(y.time.startsWith('每侧'), !!lib[y.ex].perSide) }
  const fast = lines(warmSteps(of('rower_interval'), lib)).at(-1); assert.equal(fast.say, '快 10 秒，慢 40 秒，来 3 次'); assert.equal(fast.time, '2 分 50 秒')
  assert.ok(lines(coolSteps(did('squat'), lib)).some(y => y.time === '每侧 30 秒'))
})
