// 跑法：node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {TEMPLATE,PEERS,addDays,suggest} from '../web/logic.js';
import {cleanOrder,dragged,first,forgetCardio,arrange,ownDay} from '../web/habit.js';

const lib=Object.fromEntries(JSON.parse(readFileSync(new URL('../web/exercises.json',import.meta.url))).map(e=>[e.id,e]));
const D='2027-03-01',at=n=>addDays(D,n),ids=l=>l.map(i=>i.ex),day=n=>TEMPLATE[n].items;
const put=(l,from,to)=>{const r=[...l],[x]=r.splice(from,1);r.splice(to,0,x);return r};
const learn=(l,from,to,days=[0,7])=>days.reduce((o,n)=>dragged(o,l,from,to,at(n)),{});

test('拖一次不算，不同日子拖两次才记住',()=>{const l=day(2); // 推胸 推肩 侧平举 下压 坡度走
  let o=dragged({},l,2,1,at(0));assert.equal(arrange(l,o,lib),l);
  o=dragged(o,l,2,1,at(7));assert.deepEqual(ids(arrange(l,o,lib)),ids(put(l,2,1)))});
test('同一天拖来拖去只算一次，拖回去就当没拖过',()=>{const l=day(2);
  let o=dragged({},l,2,1,at(0));o=dragged(o,put(l,2,1),1,2,at(0));assert.deepEqual(o,{});
  o=dragged({},l,2,1,at(0));o=dragged(o,put(l,2,1),1,2,at(0));o=dragged(o,l,2,1,at(0));assert.equal(first(o['lateral_raise|shoulder_press']),null);assert.equal(o['lateral_raise|shoulder_press'].length,1)});
test('拖回去两次就忘掉，再重新数',()=>{const l=day(2),n=put(l,2,1);let o=learn(l,2,1);
  o=dragged(o,n,1,2,at(14));assert.deepEqual(ids(arrange(l,o,lib)),ids(n));
  o=dragged(o,n,1,2,at(21));assert.equal(arrange(l,o,lib),l);
  o=dragged(o,l,2,1,at(28));assert.equal(arrange(l,o,lib),l)});
test('越过几个就记几个，往后拖也一样',()=>{const l=day(2);
  assert.deepEqual(ids(arrange(l,learn(l,3,0),lib)),ids(put(l,3,0)));assert.deepEqual(ids(arrange(l,learn(l,0,3),lib)),ids(put(l,0,3)))});
test('记住的先后不会让腿腰先累再去蹲、去拉',()=>{
  for(const[d,from]of[[1,1],[1,2],[1,3],[1,5],[5,1],[5,3],[5,4]]){const l=day(d),r=arrange(l,learn(l,from,0),lib);assert.equal(r[0].ex,l[0].ex,`周${d} ${l[from].ex}`);assert.equal(r.length,l.length)}
  // 中间隔着硬拉，也不会绕过去
  const l=[{ex:'lat_pulldown'},{ex:'deadlift'},{ex:'leg_press'}],o={'lat_pulldown|leg_press':[{d:at(0),f:'leg_press'},{d:at(7),f:'leg_press'}]};
  assert.deepEqual(ids(arrange(l,o,lib)),['deadlift','leg_press','lat_pulldown'])});
test('冲刺日收尾的慢骑不会跑到冲刺前面',()=>{const l=day(3);assert.equal(ids(arrange(l,learn(l,3,0),lib))[0],'rower_interval')});
test('互相打架的先后也排得完，动作一个不少',()=>{const l=day(4),n=ids(l),o={};
  for(let i=0;i<n.length;i++)for(let j=i+1;j<n.length;j++){const k=[n[i],n[j]].sort(),f=k[(i*7+j*3)%2];o[k.join('|')]=[{d:at(i),f},{d:at(j+9),f}]}
  assert.deepEqual(ids(arrange(l,o,lib)).sort(),[...n].sort())});
test('自己定下来的星期几不动；没改过的照样用',()=>{const l=day(2),o=learn(l,2,1),plan=structuredClone(TEMPLATE);
  assert.equal(ownDay({},2),null);assert.notEqual(arrange(l,o,lib,ownDay({plan},2)),l);
  plan[2].items.reverse();assert.equal(arrange(plan[2].items,o,lib,ownDay({plan},2)),plan[2].items);
  assert.equal(ownDay({plan:{2:{...TEMPLATE[2],fixed:true}}},2).fixed,true)});
test('换了先做有氧，拖有氧记下的就不算了',()=>{const l=day(2),o={...learn(l,4,0),...learn(l,2,1)};
  assert.deepEqual(Object.keys(forgetCardio(o,lib)),['lateral_raise|shoulder_press'])});
test('存着的坏数据丢掉',()=>{const ok={'lateral_raise|shoulder_press':[{d:at(0),f:'lateral_raise'}]};
  assert.deepEqual(cleanOrder({...ok,'shoulder_press|lateral_raise':[{d:at(0),f:'lateral_raise'}],'no|such':[{d:at(0),f:'no'}],'pallof|plank':[{d:'x',f:'plank'},{d:at(0),f:'bike'},null]},lib),ok);
  for(const x of[undefined,null,3,'a',[]])assert.deepEqual(cleanOrder(x,lib),{})});

// ---------- 重量 ----------
const S=logs=>({start:D,logs}),log=(ex,w,r,x={},y={})=>({items:[{ex,target:lib[ex].target,sets:Array.from({length:3},()=>({w,r,done:true})),...x}],done:true,easy:false,...y});
const ask=(ex,logs,d,t)=>{const s=suggest(lib[ex],S(logs),{date:d,now:d,target:t||lib[ex].target,sets:3});return[s.weight,s.target,s.why]};
test('同类动作的名单跟动作库对得上',()=>{const out=new Set(['deadlift','squat','smith_squat','leg_press','sled_push','glute_drive']),g={};
  for(const e of Object.values(lib))if(e.weighted&&(e.metric||'reps')==='reps'&&!out.has(e.id)&&e.equip!=='徒手')(g[e.equip+e.primary[0]]??=[]).push(e.id);
  assert.deepEqual(PEERS.map(x=>[...x].sort().join()).sort(),Object.values(g).filter(x=>x.length>1).map(x=>x.sort().join()).sort())});
test('没练过的参考同类动作，往轻里取，最多到两倍',()=>{
  assert.equal(ask('lat_pulldown',{},at(0))[0],32);
  assert.deepEqual(ask('lat_pulldown',{[at(0)]:log('seated_row',45,10)},at(3)),[45,10,'first']); // 32 × 1.8 × 0.8 = 46.08
  assert.equal(ask('lat_pulldown',{[at(0)]:log('seated_row',25,10)},at(3))[0],32);
  assert.ok(ask('lat_pulldown',{[at(0)]:log('seated_row',18,10)},at(3))[0]<32);
  assert.ok(ask('lat_pulldown',{[at(0)]:log('seated_row',113,10)},at(3))[0]<=32*2*.8);
  assert.equal(ask('chest_press',{[at(0)]:log('seated_row',45,10)},at(3))[0],20.3);
  assert.equal(ask('squat',{[at(0)]:log('goblet_squat',30,10)},at(3))[0],30)});
test('参考的太久没练、或者那天是减量，就不抬高',()=>{const l=log('seated_row',45,10);
  assert.equal(ask('lat_pulldown',{[at(0)]:l},at(70))[0],32);assert.equal(ask('lat_pulldown',{[at(0)]:{...l,easy:true}},at(3))[0],32);
  assert.ok(ask('lat_pulldown',{[at(0)]:l},at(20))[0]<45)});
test('那儿刚不舒服过、特意放轻、上次太累，也不抬高；八折只在没有可参考的时候打一次',()=>{
  const logs={[at(0)]:log('seated_row',45,10)},w=(x={},o={},l=logs)=>suggest(lib.lat_pulldown,{...S(l),...x},{date:at(3),now:at(3),target:10,sets:3,...o}).weight;
  assert.equal(w(),45);assert.equal(w({aches:[{date:at(1),at:['shoulder'],ex:'x'}]}),32);assert.equal(w({aches:[{date:at(1),at:['knee'],ex:'x'}]}),45);
  assert.equal(w({},{easy:true}),32);assert.equal(w({},{hold:true}),32);
  assert.equal(w({about:{level:'new',care:['shoulder']}}),45);const once=w({about:{level:'new',care:[]}},{},{});
  assert.ok(once<32);assert.equal(w({about:{level:'new',care:['shoulder']}},{},{}),once)});
test('两次自己调回原来的重量，就停三次再提',()=>{const logs={[at(0)]:log('bench',40,8)};const seen=[];
  for(let i=1;i<10;i++){const[w,r]=ask('bench',logs,at(i*4),8);seen.push(w);logs[at(i*4)]=log('bench',40,Math.max(r,8),{ask:w})}
  assert.deepEqual(seen,[42.5,42.5,40,40,40,42.5,40,40,40])});
test('中间自己加上去了，就照常走；以前的记录没有这一项，也照旧',()=>{const logs={[at(0)]:log('bench',40,8),[at(7)]:log('bench',40,8,{ask:42.5}),[at(14)]:log('bench',42.5,8,{ask:42.5})};
  assert.equal(ask('bench',logs,at(21),8)[0],45);
  assert.equal(ask('bench',Object.fromEntries([0,7,14,21].map(n=>[at(n),log('bench',40,8)])),at(28),8)[0],42.5)});

test('一天里排了两张一样的，拖了不记，也不按记住的排', () => {
  const two = [{ uid: 'a', ex: 'plank' }, { uid: 'b', ex: 'bike' }, { uid: 'c', ex: 'plank' }]
  assert.deepEqual(dragged({}, two, 0, 2, '2027-01-04'), {}); assert.deepEqual(dragged({}, two, 1, 0, '2027-01-04'), {})
  const on = { 'bike|plank': [{ d: '2027-01-04', f: 'bike' }, { d: '2027-01-05', f: 'bike' }] }
  assert.deepEqual(arrange(two, on, lib).map(i => i.uid), ['a', 'b', 'c']); assert.deepEqual(arrange(two.slice(0, 2), on, lib).map(i => i.uid), ['b', 'a'])
})
