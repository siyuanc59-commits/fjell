// 跑法：node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {dayPlan,planOf,suggest,addDays,TEMPLATE} from '../web/logic.js';
import {QUIZ,asked,picked,choose,cleanAbout,tailor,prefer,rankCombos} from '../web/about.js';
import {needsGym,lift,akin} from '../web/ways.js';
const read=f=>JSON.parse(readFileSync(new URL('../web/'+f,import.meta.url)));
const lib=Object.fromEntries(read('exercises.json').map(e=>[e.id,e])),combos=read('combos.json');
const MON='2027-01-04',S=(about={},x={})=>({start:MON,logs:{},about:cleanAbout(about),bells:false,...x});
const raw=(s,i,now=MON)=>{const p=dayPlan(addDays(MON,i),s,lib,now);return{...p,items:p.items.map((x,k)=>({...x,uid:'t'+k}))}};
const day=(s,i,sore=[],now=MON)=>tailor(raw(s,i,now),i%7+1,s,lib,sore),ids=p=>p.items.map(x=>x.ex),sets=p=>p.items.reduce((n,x)=>n+x.sets,0);
const CARES=[[],['back'],['knee'],['shoulder'],['back','knee'],['back','shoulder'],['knee','shoulder'],['back','knee','shoulder']];
const trained=(from,n)=>Object.fromEntries(Array.from({length:n},(_,i)=>[addDays(from,i*2),{done:true,items:[{ex:'pull_through',target:10,sets:[{w:14,r:10,done:true},{w:14,r:10,done:true}]},{ex:'goblet_squat',target:10,sets:[{w:12,r:10,done:true},{w:12,r:10,done:true}]}]}]));

test('全跳过、答“都还好”“哪里都行”，计划和重量都不变',()=>{const old={start:MON,logs:{}};
  for(const s of [S(),S({level:'some',place:'gym',room:'any',likes:['cardio'],care:['none']})])for(let i=0;i<56;i++){const d=addDays(MON,i);assert.deepEqual(day(s,i).items,raw(old,i).items);
    for(const x of raw(old,i).items)assert.deepEqual(suggest(lib[x.ex],s,d),suggest(lib[x.ex],old,d))}
  assert.deepEqual(rankCombos(combos,S(),lib),combos);const l=[lib.squat,lib.leg_press];assert.equal(prefer(l,S()),l)});
test('刚开始：过渡四周、少一组两周、八折起步；一直在练：都不用',()=>{const logs=trained(MON,13),now=addDays(MON,27);
  const at=(level,i)=>ids(raw(S({level},{logs}),i,now));
  assert.equal(at('',14)[0],'deadlift');assert.equal(at('new',21)[0],'pull_through');assert.equal(at('new',28)[0],'deadlift');
  const first=(level,i)=>raw(S({level}),i).items[0];
  assert.equal(first('steady',0).ex,'deadlift');assert.equal(first('steady',0).sets,4);assert.equal(first('',0).sets,3);
  assert.equal(first('',7).sets,4);assert.equal(first('new',7).sets,3);assert.equal(first('new',14).sets,4);
  for(const e of Object.values(lib).filter(e=>e.weighted)){const a=suggest(e,S(),MON).weight,b=suggest(e,S({level:'new'}),MON).weight;assert.ok(b>0&&b<=a,e.id)}
  assert.equal(suggest(lib.deadlift,S({level:'new'}),MON).weight,30)});
test('小心的关节只影响头一回的重量，之后照常加',()=>{const s=S({care:['knee']});assert.ok(suggest(lib.leg_press,s,MON).weight<40);assert.equal(suggest(lib.glute_drive,s,MON).weight,20);
  const logs={[MON]:{done:true,items:[{ex:'leg_press',target:10,sets:[1,2,3].map(()=>({w:40,r:10,done:true}))}]}};assert.ok(suggest(lib.leg_press,{...s,logs},{date:addDays(MON,7),target:10}).weight>40)});
test('对照表：同部位、当天不重复、组数不变，不压小心的地方',()=>{
  for(const level of ['','new','steady'])for(const room of ['','quiet'])for(const care of CARES){const s=S({level,room,care});for(let i=0;i<7;i++){const a=raw(s,i),b=day(s,i);
    assert.equal(a.items.length,b.items.length);assert.equal(new Set(ids(b)).size,b.items.length,ids(b)+'');
    b.items.forEach((y,k)=>{const x=a.items[k],e=lib[x.ex],f=lib[y.ex],h=e=>(e.load||[]).filter(j=>care.includes(j)).length;
      if(x.ex!==y.ex){assert.ok(f.primary.some(m=>e.primary.includes(m))||akin(e,f),x.ex+'→'+y.ex);assert.ok(h(f)<=h(e));assert.equal(y.note,'')}
      if(y.ex==='interval_walk')assert.equal(y.sets,3);else if(h(f)&&f.metric!=='minutes')assert.equal(y.sets,x.sets>2&&!(a.green&&lift(f))?x.sets-1:x.sets);else assert.equal(y.sets,x.ex==='sled_push'&&x.ex!==y.ex?Math.min(4,x.sets):x.sets)})}}});
test('不爱挤：换到器械和绳索',()=>{const s=S({room:'quiet',level:'steady'});assert.deepEqual(ids(day(s,0)),['pull_through','seated_row','cable_row_standing','cable_crunch','pallof','bike']);assert.equal(ids(day(s,4))[0],'leg_press');assert.equal(ids(day(s,4))[1],'leg_curl')});
test('自己加的不动，“以后都这样”的整天不动',()=>{const mine={ex:'bench',sets:4,target:8,rest:90,note:''},plan={...TEMPLATE,1:{title:'x',items:[...TEMPLATE[1].items,mine]}};
  let s=S({room:'quiet',care:['shoulder']},{plan});const b=day(s,0).items;assert.equal(b.at(-1).ex,'bench');assert.equal(b.at(-1).sets,raw(s,0).items.at(-1).sets);assert.equal(b[2].ex,'cable_row_standing');
  s=S({room:'quiet',place:'home'},{plan:{...plan,1:{...plan[1],fixed:true}}});assert.deepEqual(day(s,0).items,raw(s,0).items)});
test('在家：不用去店里，有哑铃才用哑铃，也不标成放轻',()=>{for(const bells of [false,true])for(const care of CARES){const s=S({place:'home',care,room:'quiet'},{bells});
  for(let i=0;i<7;i++){const p=day(s,i);assert.equal(new Set(ids(p)).size,p.items.length);for(const x of p.items){assert.ok(!x.easy);assert.ok(bells&&lib[x.ex].weighted||!needsGym([x],lib),x.ex);assert.ok(!(lib[x.ex].load||[]).some(j=>care.includes(j)),x.ex)}if(i<6)assert.ok(p.items.length>=2,`${i} ${care} ${ids(p)}`)}}});
test('最近不舒服已经会少一组的，不重复减',()=>{const s=S({care:['shoulder'],level:'steady'});assert.equal(day(s,1).items[0].sets,3);assert.equal(day(s,1,['shoulder']).items[0].sets,4)});
test('问卷：选、取消、互斥、按地方问',()=>{const s=S();choose(s,'care','back');choose(s,'care','knee');assert.deepEqual(s.about.care,['back','knee']);choose(s,'care','none');assert.deepEqual(s.about.care,['none']);choose(s,'care','knee');assert.deepEqual(s.about.care,['knee']);
  choose(s,'level','new');choose(s,'level','new');assert.equal(s.about.level,'');const n=()=>QUIZ.filter(q=>asked(s,q)).map(q=>q.k);assert.ok(!n().includes('bells'));choose(s,'place','both');assert.ok(!n().includes('bells')&&n().includes('room'));choose(s,'place','home');assert.ok(n().includes('bells')&&!n().includes('room'));choose(s,'bells','yes');assert.equal(s.bells,true);assert.deepEqual(picked(s,QUIZ.find(q=>q.k==='bells')),['yes']);
  assert.deepEqual(cleanAbout({level:'x',likes:'no',care:['none','back','zz']}),{level:'',days:'',place:'',likes:[],room:'',care:['back']})});
test('整套训练的先后，一套不少',()=>{for(const a of [{likes:['mobility']},{room:'quiet'},{place:'home',likes:['cardio']}])assert.deepEqual(rankCombos(combos,S(a),lib).map(c=>c.id).sort(),combos.map(c=>c.id).sort());
  assert.equal(rankCombos(combos,S({likes:['mobility']}),lib)[0].kind,'拉伸');assert.equal(rankCombos(combos,S({room:'quiet'}),lib).find(c=>c.kind==='全身').id,'full_easy')});
test('一周练几天：排哪几天，自己改过的星期不动',()=>{const on=s=>[1,2,3,4,5,6,7].filter(d=>planOf(s,d).items.length);
  assert.deepEqual(on(S()),[1,2,3,4,5,6]);assert.deepEqual(on(S({days:'daily'})),[1,2,3,4,5,6]);assert.deepEqual(on(S({days:'few'})),[1,3,5]);assert.deepEqual(on(S({days:'most'})),[1,2,4,5]);
  assert.deepEqual(on(S({days:'most',likes:['cardio']})),[1,2,3,5]);assert.deepEqual(on(S({days:'most',likes:['cardio','strength']})),[1,2,4,5]);
  const copy=JSON.parse(JSON.stringify(TEMPLATE));assert.deepEqual(on(S({days:'few'},{plan:copy})),[1,3,5]);
  const mine={...copy,2:{title:'x',items:[{ex:'bench',sets:4,target:8,rest:90,note:''}]},4:{...copy[4],fixed:true}};assert.deepEqual(on(S({days:'few'},{plan:mine})),[1,2,3,4,5]);
  for(const room of ['','quiet'])for(const c of CARES){const s=S({days:'few',room,care:c});for(let i=0;i<7;i++){const a=raw(s,i),b=day(s,i);assert.equal(a.items.length,b.items.length);assert.equal(new Set(ids(b)).size,b.items.length)}}
  const s=S({days:'few',level:'steady',room:'quiet'});assert.equal(ids(day(s,2))[0],'chest_press');assert.equal(day(s,1).rest,true)});
