import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const W = new URL('../web/', import.meta.url)
const L = await import(new URL('logic.js', W).href)
const { TEMPLATE, week, dayPlan, suggest, notch, swaps, warmup, addDays, today } = L
const lib = Object.fromEntries(JSON.parse(readFileSync(new URL('exercises.json', W), 'utf8')).map(e => [e.id, e]))
const S = '2026-12-28', w = (n, d = 0) => addDays(S, n * 7 + d)
const eq = assert.deepEqual
class D { constructor(l = {}) { this.start = S; this.logs = l }
  did(date, ex, goal, sets, need = sets.length, extra = {}) { return new D({ ...this.logs, [date]: { items: [{ ex, target: goal, need, sets: sets.map(([w, r]) => ({ w, r, done: true })) }], done: true, easy: false, ...extra } }) }
  next(ex, target, date, now = date) { return suggest(lib[ex], { ...this, logs: { ...this.logs, [date]: { items: [], easy: false } } }, { date, now, target }) } }
const N = (n, x) => Array.from({ length: n }, () => x), three = (a, b) => N(3, [a, b]), four = (a, b) => N(4, [a, b])
const free = new D(), is = (a, b, n) => eq([n.weight, n.target], [a, b])

// ---- 与安卓 CoachTest 同样的期望值 ----
test('parity: big steps go through reps', () => { let d = free; const seen = []
  for (let i = 0; i < 12; i++) { const n = d.next('shoulder_press', 10, w(i)); seen.push([n.weight, n.target]); d = d.did(w(i), 'shoulder_press', 10, three(n.weight, n.target)) }
  eq(seen, [[14,10],[14,12],[14,14],[14,15],[18,5],[18,7],[18,9],[18,10],[18,12],[18,14],[18,15],[23,5]]) })
test('parity: barbell climbs, missed reps fall back', () => {
  let d = free.did(w(0),'squat',8,three(60,8)); is(62.5,8,d.next('squat',8,w(1)))
  d = d.did(w(1),'squat',8,[[62.5,8],[62.5,6],[62.5,5]]); is(62.5,7,d.next('squat',8,w(2)))
  is(62.5,8,d.did(w(2),'squat',8,three(62.5,7)).next('squat',8,w(3)))
  d = d.did(w(2),'squat',8,[[62.5,7],[62.5,6],[62.5,6]]); is(55,8,d.next('squat',8,w(3)))
  d = d.did(w(3),'squat',8,three(55,8)); is(57.5,8,d.next('squat',8,w(4)))
  is(65,8,free.did(w(0),'squat',8,[[60,8],[60,8],[60,12]]).next('squat',8,w(1)))
  is(20,6,free.did(w(0),'squat',8,three(20,5)).did(w(1),'squat',8,three(20,5)).next('squat',8,w(2)))
  is(60,8,free.did(w(0),'squat',8,[[60,8],[60,8]],4).next('squat',8,w(1))) })
test('parity: stuck on a big step', () => {
  let d = free.did(w(0),'face_pull',15,three(9,23)); is(14,8,d.next('face_pull',15,w(1)))
  const m = [[14,6],[14,5],[14,5]]; d = d.did(w(1),'face_pull',15,m); is(14,6,d.next('face_pull',15,w(2)))
  d = d.did(w(2),'face_pull',15,m); const n = d.next('face_pull',15,w(3)); eq(n.weight, 9); assert.ok(n.target >= 15 && n.target <= 23)
  eq(free.did(w(0),'face_pull',15,[[14,5],[14,4],[14,3]]).next('face_pull',15,w(1)).weight, 9)
  is(9,17,free.did(w(0),'face_pull',15,[[14,6],[9,15],[9,15]]).next('face_pull',15,w(1))) })
test('parity: long breaks', () => { const d = free.did(w(0),'deadlift',6,four(70,6))
  for (const [n, kg] of [[1,72.5],[2,72.5],[3,62.5],[6,55],[10,45]]) is(kg,6,d.next('deadlift',6,w(n)))
  let x = d; const seen = []; for (let i = 6; i < 12; i++) { const n = x.next('deadlift',6,w(i)); seen.push(n.weight); x = x.did(w(i),'deadlift',6,four(n.weight,6)) }
  eq(seen,[55,62.5,65,67.5,70,72.5])
  let y = d; for (let i = 1; i < 5; i++) y = y.did(w(i,1),'seated_row',10,three(25,10)); is(62.5,6,y.next('deadlift',6,w(5)))
  is(14,12,free.did(w(0),'pushdown',12,three(14,14)).next('pushdown',12,w(3)))
  is(50,6,d.did(w(5),'deadlift',6,four(55,6)).next('deadlift',6,w(8)))
  const s = free.did(w(0),'shoulder_press',10,three(14,15)).did(w(1),'shoulder_press',10,three(18,9)).next('shoulder_press',10,w(4)); is(18,9,s); eq(s.why,'back') })
test('parity: light day, rep ranges, leaving early', () => {
  let d = free.did(w(0),'squat',8,three(57.5,8)).did(w(1),'squat',8,three(60,8)).did(w(2),'squat',8,three(50,8)); is(62.5,8,d.next('squat',8,w(3)))
  is(52.5,8,d.did(w(3),'squat',8,three(50,8)).next('squat',8,w(4)))
  is(55,8,free.did(w(0),'squat',5,N(5,[60,5])).next('squat',8,w(0,4))); is(42.5,5,free.did(w(0),'squat',8,four(40,8)).next('squat',5,w(1)))
  is(62.5,8,free.did(w(0),'squat',8,four(60,8)).did(w(0,3),'squat',5,N(5,[60,5])).next('squat',8,w(1)))
  let e = free.did(w(0),'shoulder_press',10,three(14,15)).did(w(1),'shoulder_press',10,three(18,5)); is(18,7,e.next('shoulder_press',10,w(2)))
  is(18,7,e.did(w(2),'shoulder_press',10,[[18,7],[18,7]],3).next('shoulder_press',10,w(3)))
  let f = free; [15,17,19,21].forEach((n,i) => f = f.did(w(i),'face_pull',15,three(9,n))); is(9,23,f.did(w(4),'face_pull',15,[[9,23],[9,23]],3).next('face_pull',15,w(5)))
  let x = free; for (let i = 0; i < 9; i++) x = x.did(w(i),'squat',8,four(30+2.5*i,8)); eq(x.next('squat',8,w(11)).weight,45) })
test('parity: holds and cardio', () => { let d = free, seen = []
  for (let i = 0; i < 8; i++) { const n = d.next('plank',30,w(i)); eq(n.weight,null); seen.push(n.target); d = d.did(w(i),'plank',30,three(null,n.target)) }
  eq(seen,[30,35,40,45,50,55,60,60])
  const t = (ex, g, s, n = 1) => free.did(w(0),ex,g,s).next(ex,g,w(n)).target
  eq([t('plank',30,[[null,28],[null,22],[null,20]]),t('plank',30,three(null,75)),t('side_plank',20,three(null,30)),t('dead_bug',8,three(null,12)),t('side_plank',20,three(null,30),5)],[25,75,35,12,25])
  d = free; seen = []; for (let i = 0; i < 7; i++) { const n = d.next('elliptical',35,w(i)); seen.push(n.target); d = d.did(w(i),'elliptical',35,[[null,n.target]]) } eq(seen,[35,35,40,40,45,45,45])
  eq([t('elliptical',35,[[null,20]]),t('ski_erg',2,three(null,2)),t('rower_interval',30,N(5,[null,30])),t('hamstring',20,three(null,20)),t('bike',10,[[null,10]])],[35,2,30,20,10]) })
test('parity: looking ahead, and the easy week', () => { const d = free.did(w(0),'deadlift',6,four(70,6)); const go = n => suggest(lib.deadlift, d, { date: w(n), now: w(0), target: 6 })
  for (let n = 1; n < 6; n++) eq(go(n).weight,72.5); eq(go(6).why,'easy'); is(60,6,go(6)) })
test('parity: no step is too big; real rack only', () => {
  for (const e of Object.values(lib).filter(e => e.weighted && e.metric === 'reps' && !e.id.startsWith('kb_'))) { let d = free, l = null
    for (let i = 0; i < 31; i++) { const n = d.next(e.id,e.target,w(i))
      if (l && !['smith_squat','leg_press','glute_drive'].includes(e.id) && l.weight > 9) assert.ok(n.weight*(1+n.target/30) <= l.weight*(1+l.target/30)*1.2, `${e.id} ${i}`)
      assert.ok(n.target >= 3 && n.target <= e.target*2 && n.weight >= 0, e.id)
      if (l && n.weight !== l.weight) { const up = n.weight > l.weight; let x = l.weight, c = 0; while (Math.abs(x-n.weight) > .01 && c++ < 4) x = notch(e,x,up); assert.ok(c <= 2, `${e.id} ${l.weight}->${n.weight}`) }
      l = n; d = d.did(w(i),e.id,e.target,three(n.weight,n.target)) } } })
test('parity: intervals after a break, meters stay round', () => { let d = free; [5,5,6,6,7,7].forEach((n,i) => d = d.did(w(i,2),'rower_interval',30,N(n,[null,30])))
  const seen = []; for (let i = 8; i < 12; i++) { const n = dayPlan(w(i,2),d,lib,w(i,2)).items[0].sets; seen.push(n); d = d.did(w(i,2),'rower_interval',30,N(n,[null,30])) } eq(seen,[5,5,6,6])
  for (const s of [[[16,30],[16,30],[16,25],[16,25]],four(16,20),four(16,10),[[16,30],[16,25]]]) { const n = free.did(w(0),'farmers_walk',30,s,4).next('farmers_walk',30,w(1)); assert.ok(n.target%5===0 && n.target>=5 && n.target<=30) } })

// ---- 网页版自己的 ----
test('no history', () => { eq(suggest(lib.lat_pulldown,{start:S,logs:{}},S),{weight:32,target:10,why:'first'}); eq(suggest(lib.goblet_squat,{start:S,logs:{}},S),{weight:12,target:10,why:'first'})
  eq(suggest(lib.plank,{start:S},S),{weight:null,target:30,why:'first'}); assert.ok(suggest(lib.bench,{start:S,logs:{}}).weight === 20)
  for (const e of Object.values(lib)) { const n = suggest(e,{start:S,logs:{}},S); assert.ok(n.target > 0 && (e.weighted ? Number.isFinite(n.weight) : n.weight === null), e.id) } })
test('feel hard holds, later ok session moves on, easy adds nothing extra', () => {
  const h = free.did(w(0),'squat',8,three(60,8),3,{feel:'hard'}); let n = h.next('squat',8,w(1)); is(60,8,n); eq(n.why,'hard'); is(62.5,8,h.did(w(1),'squat',8,three(60,8)).next('squat',8,w(2)))
  is(62.5,8,free.did(w(0),'squat',8,three(60,8),3,{feel:'easy'}).next('squat',8,w(1)))
  is(14,12,free.did(w(0),'shoulder_press',10,three(14,12),3,{feel:'hard'}).next('shoulder_press',10,w(1))); is(null,40,free.did(w(0),'plank',30,three(null,40),3,{feel:'hard'}).next('plank',30,w(1)))
  is(55,8,free.did(w(0),'squat',8,three(60,6)).did(w(1),'squat',8,three(60,6),3,{feel:'hard'}).next('squat',8,w(2))) })
test('undone sets count as planned; today excluded', () => { const l = { items:[{ex:'squat',sets:[...three(60,8).map(([w,r])=>({w,r,done:true})),{w:60,r:8,done:false}]}], done:true }
  is(60,8,suggest(lib.squat,{start:S,logs:{[w(0)]:l}},{date:w(1),now:w(1)})); eq(suggest(lib.squat,{start:S,logs:{[w(0)]:l}},w(0)).why,'first') })
test('kettlebell swing waits', () => { let d = free; const seen = []; for (let i = 0; i < 13; i++) { const n = d.next('kb_swing',15,w(i)); seen.push(n.weight); eq(n.target,15); d = d.did(w(i),'kb_swing',15,three(n.weight,15)) } eq(seen,[...N(6,12),...N(6,14),16]) })
test('rack notches', () => { const g = (e,x,u) => notch(lib[e],x,u)
  eq([g('lat_pulldown',32,true),g('lat_pulldown',34.3,true),g('lat_pulldown',36.6,true),g('pushdown',14,true),g('pushdown',4.5,false),g('db_row',10,true),g('db_row',12,false),g('kb_swing',16,true),g('squat',30,true),g('leg_press',0,false)],[34.3,36.6,39,18,0,12,10,20,32.5,0])
  is(50,12,free.did(w(0),'db_row',10,three(50,10)).next('db_row',10,w(1))) })
const train = (state, date, p) => ({ ...state, logs: { ...state.logs, [date]: { done:true, items: p.items.map(i => { const n = suggest(lib[i.ex], state, { date, now: date, target: i.target, sets: i.sets }); return { ex:i.ex, target:i.target, sets:N(i.sets,{ w:n.weight, r:n.target, done:true }) } }) } } })
test('weeks 1-8 with easing, deload, and progression through it', () => { let s = { start:S, logs:{} }; const row = [], dl = [], kg = []
  for (let k = 0; k < 56; k++) { const date = addDays(S,k), p = dayPlan(date,s,lib,date); eq(week(S,date),Math.floor(k/7)+1); eq(p.easy, k >= 42 && k < 49); eq(p.back,false)
    if (k%7===6) { eq(p.rest,true); eq(p.title,'休息'); continue }
    if (k%7===0) { row.push(p.items[1].sets); dl.push(p.items[0].ex+p.items[0].sets); kg.push(suggest(lib.seated_row,s,{date,now:date}).weight) }
    s = train(s,date,p) }
  eq(dl,['pull_through3','pull_through4','deadlift4','deadlift4','deadlift4','deadlift4','deadlift2','deadlift4']); eq(row,[2,3,3,3,3,3,2,3]); assert.ok(kg[6] < kg[5] && kg[7] >= kg[5]); console.log('seated_row kg', kg.join(' '))
  assert.ok(Object.keys(s.logs).length === 48) })
test('previewing from day one equals regular training; missed week resets deload', () => { const s = { start:S, logs:{} }
  eq([1,2,3,6,7,8].map(n => dayPlan(w(n-1),s,lib,S).easy),[false,false,false,false,true,false]); eq(dayPlan(w(1),s,lib,S).items[0].ex,'pull_through'); eq(dayPlan(w(2),s,lib,S).items[0].ex,'deadlift')
  eq(dayPlan(w(1,4),s,lib,S).items[0].ex,'goblet_squat')
  let d = new D(); for (const i of [0,1,2,4,5]) d = d.did(w(i),'seated_row',10,three(25,10)); delete d.logs[w(4)].easy; eq(dayPlan(w(6),d,lib,w(6)).easy,false); eq(dayPlan(w(10),d,lib,w(6)).easy,true) })
test('back after a break: halved for a week', () => { const d = free.did(w(0),'seated_row',10,three(25,10)); const p = dayPlan(w(3),d,lib,w(3)); eq([p.back,p.easy,p.items.map(i=>i.sets)],[true,false,[2,2,2,2,2,1]]); eq(dayPlan(w(4),d.did(w(3),'seated_row',10,three(25,10)),lib,w(4)).back,false) })
test('before start, own plan, template not mutated', () => { const snap = JSON.stringify(TEMPLATE); eq(dayPlan('2026-12-27',{start:S,logs:{}},lib,S).title,'未开始')
  const own = { start:S, logs:{}, plan:{ 7:{title:'加练',items:[{ex:'plank',sets:3,target:40,rest:45,note:''}]} } }; const p = dayPlan(w(0,6),own,lib,S); eq([p.title,p.rest,p.items[0].target],['加练',false,40]); eq(suggest(lib.plank,own,w(0,6)).target,40)
  dayPlan(w(6),own,lib,S); eq(JSON.stringify(TEMPLATE),snap); for (const d of Object.values(TEMPLATE)) for (const i of d.items) assert.ok(lib[i.ex],i.ex) })
test('month, leap and DST boundaries', () => { eq(addDays('2026-12-31',1),'2027-01-01'); eq(addDays('2028-02-28',1),'2028-02-29'); eq(addDays('2027-02-28',1),'2027-03-01'); eq(addDays('2027-03-28',1),'2027-03-29'); eq(addDays('2027-11-07',1),'2027-11-08')
  eq([week('2027-03-08','2027-03-14'),week('2027-03-08','2027-03-15'),week('2027-10-25','2027-10-31'),week('2027-10-25','2027-11-01'),week('2027-03-10','2027-03-15'),week('2027-03-10','2027-03-07')],[1,2,1,2,2,0])
  eq([dayPlan('2027-01-31',{start:S,logs:{}},lib,S).rest,dayPlan('2027-02-01',{start:S,logs:{}},lib,S).title],[true,TEMPLATE[1].title])
  eq(today(new Date(2027,0,1,0,5)),'2027-01-01'); eq(today(new Date(2027,2,14,23,59)),'2027-03-14') })
test('swaps', () => { const ids = swaps; const it = TEMPLATE[5].items
  eq(ids('seated_row',[],lib).slice(0,3),['cable_row_standing','incline_row','db_row'])
  const m = ids('seated_row',TEMPLATE[1].items,lib); assert.ok(m.length <= 6 && m.length > 0 && !m.some(x => TEMPLATE[1].items.some(i => i.ex === x))); 
  for (const e of Object.keys(lib)) { const r = ids(e,it,lib); assert.ok(r.length <= 6 && new Set(r).size === r.length && !r.includes(e) && !r.includes('deadlift')) }
  let d = free; assert.ok(!ids('leg_press',[],lib,d,S).includes('squat')); d = d.did(w(0),'goblet_squat',10,three(12,10)).did(w(1),'goblet_squat',10,three(12,10)); assert.ok(ids('leg_press',[],lib,d,w(2)).includes('squat')); eq(swaps('nope',[],lib),[]) })
test('warmup', () => { const g = k => warmup(dayPlan(w(2,k),{start:S,logs:{}},lib,S),lib); eq(g(6),[]); eq(g(2)[0].name,lib.rower.name)
  eq(g(1).map(x=>x.ex),['incline_walk','arm_circles','cat_cow','incline_pushup']); eq(g(1)[0].dose,'4 分钟，时速 5 公里，坡度 2%，走到身体发热'); eq(g(0).map(x=>x.ex),['incline_walk','leg_swing','hip_circles','bw_squat','arm_circles']) })

test('review: one finished set never earns a jump; own one-set plans still move', () => {
  is(60,8,free.did(w(0),'squat',8,[[60,8]]).next('squat',8,w(1))); is(20,20,free.did(w(0),'sled_push',20,[[20,25]]).next('sled_push',20,w(1)))
  const own = { start:S, plan:{1:{title:'t',items:[{ex:'deadlift',sets:1,target:5,rest:90}]}}, logs:free.did(w(0),'deadlift',5,[[60,5]]).logs }; eq(suggest('deadlift',own,{date:w(1),now:w(1),target:5}).weight,62.5) })
test('review: hard never raises, also when said in the easy week or after a light day', () => {
  const d = free.did(w(0),'squat',8,three(60,8)); eq(d.did(w(1),'squat',8,three(50,8),3,{feel:'hard',easy:true}).next('squat',8,w(2)).weight,60)
  const l = d.did(w(1),'squat',8,[[50,8],[50,8],[62.5,3]],3,{feel:'hard'}).next('squat',8,w(2)); eq([l.weight,l.why],[50,'hard']) })
test('review: notch stays on the rack and above the empty bar', () => { eq([notch('squat',20,false),notch('squat',0,true),notch('db_row',50,true),notch('goblet_squat',24,true),notch('pushdown',91,true)],[20,20,50,24,91])
  const n = free.did(w(0),'db_row',10,three(50,10)).next('db_row',5,w(1)); assert.ok(n.weight <= 50) })
test('review: an item marked easy is not used for progress', () => { const d = free.did(w(0),'squat',8,three(60,8)), e = d.did(w(1),'squat',8,three(40,8)); e.logs[w(1)].items[0].easy = true; is(62.5,8,e.next('squat',8,w(2))) })
