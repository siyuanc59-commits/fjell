// 跑法：node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {addDays,dayPlan,suggest} from '../web/logic.js';
import {carries,brief} from '../web/ways.js';
import {FEELS,REPLY,asks,tone,adjust,setsFor,nudge} from '../web/feel.js';

const lib=Object.fromEntries(JSON.parse(readFileSync(new URL('../web/exercises.json',import.meta.url))).map(e=>[e.id,e]));
const D='2027-03-01'; // 周一
const at=n=>addDays(D,n);
const it=(ex,w,r,n=3,x={})=>({ex,target:r,sets:Array.from({length:n},()=>({w,r,done:true})),...x});
const log=(feel,items=[it('chest_press',20.3,10)],x={})=>({items,done:true,part:false,min:45,...(feel?{feel}:{}),...x});
const state=(logs,x={})=>({start:at(-60),logs:Object.fromEntries(Object.entries(logs).map(([n,l])=>[at(+n),l])),days:{},skip:{},aches:[],...x});
const ctx=(st,now=D)=>{const plan=d=>{const p=dayPlan(d,st,lib,now);return{...p,items:p.items.map((i,n)=>({...i,uid:`u${n}`}))}};
  return{lib,now,plan,status:d=>st.logs[d]?'done':st.skip[d]?'off':plan(d).rest?'rest':'planned'}};
const adj=(st,d=D)=>adjust(st,d,ctx(st));
// 前面垫几次老记录，避开“头一个礼拜”和“刚回来”
const base={'-20':log(),'-14':log(),'-9':log(),'-6':log()};

test('从头一次训练起 28 天内才问，只拉伸不问',()=>{
  const st=state({0:log(),27:log(),28:log(),5:log(0,[it('hamstring',null,20,1)])});
  assert.equal(asks(st,at(0),lib),true);assert.equal(asks(st,at(27),lib),true);assert.equal(asks(st,at(28),lib),false);assert.equal(asks(st,at(5),lib),false);
  assert.equal(FEELS.length,4);assert.equal(REPLY.length,4)});

test('太累一次就减，有点累要连着两次，中间没点就断开',()=>{
  const t=(a,b)=>tone(state({'-3':log(a),'-1':log(b)}),D,lib);
  assert.equal(t(0,4),'less');assert.equal(t(3,3),'less');assert.equal(t(4,3),'less');
  for(const[a,b]of[[0,3],[2,3],[3,2],[3,0],[4,2],[4,0],[0,0],[1,2]])assert.equal(t(a,b),'',`${a},${b}`)});

test('连着两次轻松，还要都做满',()=>{
  const go=(l,m=log(1))=>tone(state({'-3':m,'-1':l}),D,lib);
  assert.equal(go(log(1)),'more');assert.equal(go(log(1),log(0)),'');
  assert.equal(go(log(1,undefined,{part:true})),'');
  assert.equal(go(log(1,[it('chest_press',20.3,10,2,{need:3})])),'');
  const short=it('chest_press',20.3,10);short.sets[2].r=7;assert.equal(go(log(1,[short])),'')});

test('中间拉伸一次，不打断也不顶掉上次的感觉',()=>{
  assert.equal(tone(state({'-2':log(4),'-1':log(0,[it('hamstring',null,20,1)])}),D,lib),'less')});

test('只影响下一次：再下一次照旧，休息日和跳过的日子不算',()=>{
  const st=state({...base,'-1':log(4)});
  assert.equal(adj(st).less,true);assert.equal(adj(st,at(1)).less,false);
  st.skip[D]=1;assert.equal(adj(st,at(1)).less,true);
  st.logs[D]=log(2);assert.equal(adj(st,at(1)).less,false);
  const sat=state({...base,'-1':log(4)});sat.logs[at(5)]=log(4);
  assert.equal(adjust(sat,at(7),ctx(sat,at(6))).less,true,'周日休息，落到周一')});

test('少一组：最少留两组，不和别的减组叠加',()=>{
  const less={less:true,more:null},i=(ex,sets,x)=>({ex,sets,...x}),n=(x,o={})=>setsFor(x,less,{lib,...o});
  assert.equal(n(i('squat',4)),3);assert.equal(n(i('plank',3)),2);assert.equal(n(i('squat',2)),2);assert.equal(n(i('bike',1)),1);
  assert.equal(n(i('squat',4),{low:true}),4);assert.equal(n(i('squat',3),{green:true}),3);assert.equal(n(i('plank',3),{green:true}),2);
  assert.equal(n(i('squat',4),{sore:true}),3);assert.equal(n(i('squat',2),{sore:true}),2);assert.equal(n(i('squat',3),{sore:true,green:true}),3);assert.equal(n(i('squat',2),{sore:true,low:true}),2);assert.equal(n(i('squat',3,{cut:true})),3);assert.equal(n(i('rower_interval',8),{sore:true}),5);assert.equal(n(i('squat',4,{easy:true})),4);assert.equal(n(i('hamstring',3)),3)});

test('少一组的那次先不加重',()=>{
  const st=state({...base,'-7':log(0,[it('seated_row',25,10)])}),o={date:D,now:D,target:10,sets:3};
  assert.ok(suggest(lib.seated_row,st,o).weight>25);
  assert.deepEqual(suggest(lib.seated_row,st,{...o,hold:true}),{weight:25,target:10,why:'hard'});
  const p=state({...base,'-7':log(0,[it('plank',null,30)])});
  assert.equal(suggest(lib.plank,p,{...o,target:30}).target,35);assert.equal(suggest(lib.plank,p,{...o,target:30,hold:true}).target,30)});

// 周一头两个力量动作是硬拉和坐姿划船；做满的会往上走
const easy2={...base,'-3':log(1),'-1':log(1)};
const missed=(ex,w,r)=>{const x=it(ex,w,r);x.sets.forEach(s=>s.r=r-2);return x};
test('多一组：本来要加重的不再加，落在头两个里没往上走的那个',()=>{
  const row=x=>({...easy2,'-7':log(0,x)});
  const dead=ctx(state({})).plan(D).items[0].ex;
  const a=state(row([it(dead,40,10,4),missed('seated_row',25,10)]));assert.equal(adj(a).more,'u1');
  const b=state(row([missed(dead,40,6),it('seated_row',25,10)]));assert.equal(adj(b).more,'u0');
  const c=state(row([it(dead,40,10,4),it('seated_row',25,10)]));assert.equal(adj(c).more,null);
  const one=adj(a);assert.equal(setsFor({uid:'u1',ex:'seated_row',sets:3},one,{lib}),4);assert.equal(setsFor({uid:'u2',ex:'db_row',sets:3},one,{lib}),3)});

test('不舒服、减量周、刚回来，只减不加',()=>{
  const ache=state(easy2,{aches:[{date:at(-5),ex:'squat',at:['knee']}]});assert.equal(adj(ache).more,null);
  const ok=state(easy2);assert.ok(adj(ok).more);
  for(const k of['easy','back'])assert.equal(adjust(ok,D,{...ctx(ok),plan:d=>({...ctx(ok).plan(d),[k]:true})}).more,null);
  const tired=state({...easy2,'-1':log(4)},{aches:ache.aches});assert.equal(adj(tired).less,true)});

// ---------- 休息提醒 ----------
const days=(a,b,f=()=>log())=>Object.fromEntries(Array.from({length:b-a+1},(_,i)=>[a+i,f(a+i)]));
const old={'-50':log()};
test('连练天数：新手 4 天，其他人 6 天',()=>{
  assert.equal(nudge(state(days(-3,-1)),D,lib),null);
  assert.equal(nudge(state(days(-4,-1)),D,lib).act,'rest');
  assert.equal(nudge(state({...old,...days(-5,-1)}),D,lib),null);
  assert.match(nudge(state({...old,...days(-6,-1)}),D,lib).say,/6 天/);
  assert.equal(nudge(state({...old,...days(-4,-1)}),D,lib,true).act,'rest');
  assert.equal(nudge(state(days(-4,-1)),D,lib,false),null);
  assert.equal(nudge(state(days(-6,-2)),D,lib),null,'昨天歇过')});

test('昨天太累才提，歇过一天就不提',()=>{
  assert.equal(nudge(state({'-1':log(4)}),D,lib).act,'rest');assert.equal(nudge(state({'-2':log(4)}),D,lib),null)});

test('近几次多半偏累',()=>{
  const n=(...f)=>nudge(state({'-8':log(f[0]),'-6':log(f[1]),'-4':log(f[2]),'-2':log(f[3])}),D,lib);
  assert.equal(n(2,3,3,3).act,'light');assert.equal(n(0,3,2,3).act,'light');
  assert.equal(n(2,2,3,3),null);assert.equal(n(0,0,3,3),null)});

test('近七天明显变多，至少要有三周可比，减量周不拿来比',()=>{
  const wk=(n,m,x={})=>({[-7*n-2]:log(0,undefined,{min:m,...x}),[-7*n-5]:log(0,undefined,{min:m,...x})});
  assert.equal(nudge(state({...wk(0,90),...wk(1,45),...wk(2,45),...wk(3,45)}),D,lib).act,'light');
  assert.equal(nudge(state({...wk(0,55),...wk(1,45),...wk(2,45),...wk(3,45)}),D,lib),null);
  assert.equal(nudge(state({...wk(0,90),...wk(1,45),...wk(2,45)}),D,lib),null);
  assert.equal(nudge(state({...wk(0,90),...wk(1,45,{easy:true}),...wk(2,45),...wk(3,45)}),D,lib),null)});

test('两个以上主要动作连着退步',()=>{
  const s=(a,b,x={})=>({'-16':log(0,[it('squat',60,8),it('seated_row',40,10)]),'-9':log(0,[it('squat',a[0],8),it('seated_row',b[0],10)]),'-2':log(0,[it('squat',a[1],8,3,x),it('seated_row',b[1],10)])});
  assert.equal(nudge(state(s([55,50],[36,32])),D,lib).act,'light');
  assert.equal(nudge(state(s([55,50],[40,40])),D,lib),null);
  assert.equal(nudge(state(s([55,55],[36,32])),D,lib),null);
  assert.equal(nudge(state(s([55,50],[36,32],{easy:true})),D,lib),null);
  assert.equal(nudge(state(s([55,50],[36,32]),{aches:[{date:at(-9),ex:'squat',at:['knee']}]}),D,lib),null)});

test('用过不再出现，直到又练过',()=>{
  const st=state(days(-4,-1),{rested:D});
  assert.equal(nudge(state({'-8':log(2),'-6':log(3),'-4':log(3),'-2':log(3)},{rested:at(-1)}),D,lib),null);
  assert.equal(nudge(st,at(1),lib),null);
  assert.equal(nudge(state({...days(-4,-1),0:log(4)},{rested:D}),at(1),lib).act,'rest');
  assert.equal(nudge(state({}),D,lib),null)});

test('文案不说防受伤',()=>{assert.doesNotMatch(readFileSync(new URL('../web/feel.js',import.meta.url),'utf8'),/受伤/)});

test('歇一天：明天更轻才顺过去，练腿练腰的不和后天挨着', () => {
  const l = (...ids) => ids.map(ex => ({ ex })), rest = [], legs = l('squat', 'db_rdl'), push = l('chest_press'), light = l('elliptical', 'dead_bug', 'side_plank'), run = l('rower_interval', 'plank'), go = (a, b, c) => carries(a, a, b, c, lib)
  assert.ok(go(legs, light, rest)); assert.ok(go(push, rest, legs)); assert.ok(!go(legs, push, rest)); assert.ok(!go(legs, run, rest)); assert.ok(!go(light, rest, rest))
  assert.ok(!go(legs, rest, l('leg_press'))); assert.ok(!go(legs, rest, run)); assert.ok(!go(run, rest, legs)); assert.ok(go(run, rest, push))
  assert.ok(!go(push, l('incline_pushup'), rest), '核心以外的徒手也算力量')
  assert.deepEqual(['腿 + 臀', '背（厚度）+ 核心', '胸肩 + 有氧', '', '自己排的'].map(brief), ['腿', '背', '胸肩', '这份', '这份'])
})
