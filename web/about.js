// 首次问卷的答案，和照着答案调整自带计划。只算，不碰界面和存储。没答的一律等于原来的样子。
//
// state.about = { level:''|'new'|'some'|'steady', days:''|'few'|'most'|'daily', place:''|'gym'|'home'|'both', likes:['strength','cardio','mobility'], room:''|'quiet'|'any', care:['back','knee','shoulder'] 或 ['none'] }
// 有没有哑铃沿用 state.bells。level 怎么影响过渡和起步重量、days 怎么排一周，在 logic.js。
import {TEMPLATE,planOf,stockDay} from './logic.js';
import {change,needsGym,kinder,light,drill,lift} from './ways.js';

/** 一题一屏。many 是多选，only 是和别的选项互斥的那个；s 是小字；at 是只在哪种地方练才问。 */
export const QUIZ=[
  {k:'level',t:'最近三个月，练得怎么样',o:[['new','刚开始'],['some','断断续续'],['steady','一直在练']]},
  {k:'days',t:'一周想练几天',o:[['few','两三天'],['most','四五天'],['daily','差不多每天']]},
  {k:'place',t:'在哪练',o:[['gym','健身房'],['home','家里'],['both','都有']]},
  {k:'bells',t:'手边有哑铃吗',at:'home',o:[['yes','有'],['no','没有']]},
  {k:'likes',t:'更喜欢什么',many:true,o:[['strength','力量'],['cardio','有氧'],['mobility','拉伸和体态']]},
  {k:'room',t:'在健身房，怎么更自在',at:'gym',o:[['quiet','一个人待在器械上'],['any','哪里都行']]},
  {k:'care',t:'哪里要小心',s:'有心脏病、胸口疼或常头晕，先问过医生',many:true,only:'none',o:[['back','腰'],['knee','膝盖'],['shoulder','肩膀'],['none','都还好']]},
];
export const asked=(s,q)=>!q.at||(q.at==='home')===(s.about.place==='home');
export function cleanAbout(x){const o={};for(const q of QUIZ){if(q.k==='bells')continue;const ok=q.o.map(a=>a[0]),v=x?.[q.k];
  o[q.k]=q.many?(Array.isArray(v)?ok.filter(a=>v.includes(a)):[]):ok.includes(v)?v:'';if(q.only&&o[q.k].length>1)o[q.k]=o[q.k].filter(a=>a!==q.only)}return o}
export const picked=(s,q)=>q.k==='bells'?(s.bells?['yes']:[]):q.many?s.about[q.k]:s.about[q.k]?[s.about[q.k]]:[];
/** 点一个选项：再点一次就是取消。 */
export function choose(s,k,v){const q=QUIZ.find(x=>x.k===k),a=s.about;
  if(k==='bells')s.bells=v==='yes'&&!s.bells;
  else if(!q.many)a[k]=a[k]===v?'':v;
  else a[k]=a[k].includes(v)?a[k].filter(x=>x!==v):v===q.only?[v]:[...a[k].filter(x=>x!==q.only),v]}
export const care=s=>(s.about?.care||[]).filter(j=>j!=='none');
export const quiet=s=>s.about?.room==='quiet'&&s.about.place!=='home';

/** 器械、绳索、哑铃，最后才是垫子和杠铃。 */
const rank=e=>e.equip==='有氧'||(e.equip==='器械'&&e.weighted)||e.equip==='史密斯'?0:e.equip==='绳索'?1:e.equip==='哑铃'||e.equip==='壶铃'?2:3;
const hurts=(e,js)=>(e.load||[]).filter(j=>js.includes(j)).length;
const QUIET={deadlift:['pull_through'],db_row:['seated_row','cable_row_standing'],incline_row:['seated_row','cable_row_standing'],plank:['pallof','cable_crunch'],dead_bug:['cable_crunch','pallof'],leg_raise:['cable_crunch','pallof'],
  side_plank:['pallof','woodchop'],squat:['leg_press'],goblet_squat:['leg_press'],db_rdl:['leg_curl','pull_through'],hip_thrust:['glute_drive','glute_kickback'],lunge:['leg_press'],db_bench:['chest_press'],bench:['chest_press'],incline_press:['chest_press'],
  db_shoulder:['shoulder_press'],rear_fly:['face_pull'],hammer_curl:['cable_curl']};
const CARE={deadlift:['glute_drive','hip_thrust','glute_bridge'],pull_through:['glute_drive','hip_thrust','glute_bridge'],db_rdl:['leg_curl','glute_bridge'],seated_row:['incline_row','lat_pulldown'],db_row:['incline_row','lat_pulldown','straight_arm'],
  cable_crunch:['dead_bug','pallof'],leg_raise:['dead_bug','pallof'],plank:['dead_bug','pallof'],side_plank:['pallof','woodchop','dead_bug'],lat_pulldown:['seated_row','incline_row','db_row'],straight_arm:['incline_row','cable_row_standing','db_row'],
  rower_interval:['assault_bike','ski_interval','battle_rope','interval_walk'],sled_push:['glute_drive','glute_kickback'],squat:['leg_press','goblet_squat','glute_kickback','hip_thrust'],goblet_squat:['glute_kickback','hip_thrust']};

/** 照答案调整 dayPlan 排出来的那天，只动自带又没碰过的。自己换过、改过数字的，固定下来的整天，都不碰；sore 是最近不舒服的地方，那边已经会少一组。 */
export function tailor(p,dow,state,lib,sore=[]){
  const week=planOf(state,dow),js=care(state),gym=needsGym(p.items,lib),q=quiet(state)&&gym,home=state.about?.place==='home'&&gym;
  if(!p.items.length||week.fixed||!(js.length||q||home))return p;
  const mine=x=>!TEMPLATE[dow].items.some(t=>t.ex===x?.ex&&t.sets===x.sets&&t.target===x.target),own=new Set(p.items.filter((_,i)=>week!==stockDay(state,dow)&&mine(week.items[i])));
  if(home){
    const taken=new Set([...own].map(x=>x.ex)),out=new Map();
    for(const x of change({title:p.title,items:p.items.filter(x=>!own.has(x))},'home',lib,{bells:state.bells,sore:[...new Set([...js,...sore])]}).items)if(!taken.has(x.ex)){
      // 长期在家练，不算“今天放轻”，不然重量永远加不上去。减量时换来的组数跟着减。
      const{easy,...y}=x,n=lib[x.ex].sets;out.set(x.uid,(p.easy||p.back)&&n>1&&!p.items.some(o=>o.uid===x.uid&&o.ex===x.ex)?{...y,sets:Math.min(y.sets,Math.ceil(n/2))}:y)}
    return{...p,items:p.items.flatMap(x=>own.has(x)?[x]:out.has(x.uid)?[out.get(x.uid)]:[])}}
  // 一个动作一次最多少一组：头几天、减量、刚回来、最近不舒服，已经少过的不再减；这里减了的记上 cut，练后感觉就不再减。
  const low=p.easy||p.back,cut=e=>low||p.green&&lift(e)||hurts(e,sore);
  const used=new Set(p.items.map(x=>x.ex)),free=l=>(l||[]).filter(i=>lib[i]&&!used.has(i));
  const put=(x,to)=>{used.add(to);if(!hurts(lib[x.ex],js)&&p.items.filter(i=>i.ex===x.ex).length===1)used.delete(x.ex);
    const b=lib[to];return{...x,ex:to,sets:x.ex==='sled_push'?Math.min(4,x.sets):to==='interval_walk'?low?2:3:x.sets,target:b.target,rest:b.rest,note:''}};
  return{...p,items:p.items.map(x=>{if(own.has(x))return x;const e=lib[x.ex];let y=x;
    if(hurts(e,js)){const l=free(CARE[x.ex]).filter(i=>!hurts(lib[i],js));if(q)l.sort((a,b)=>rank(lib[a])-rank(lib[b]));
      // 垫子上的动作不在表里，照“不舒服时换什么”来找。
      const to=l[0]||(light(e)&&!drill(e)?kinder(e,js,lib,used,true).find(b=>b.primary.some(m=>e.primary.includes(m)))?.id:null);if(to)y=put(x,to)}
    if(q&&y===x){const to=free(QUIET[x.ex]).find(i=>(lib[i].load||[]).every(j=>!js.includes(j)||(e.load||[]).includes(j)));if(to)y=put(x,to)}
    const n=lib[y.ex];return hurts(n,js)&&!drill(n)&&n.metric!=='minutes'&&!cut(n)&&y.sets>2?{...y,sets:y.sets-1,cut:true}:y})}}

/** “换一个”里的排法：不压小心的地方的在前，再按器材。 */
export function prefer(l,state){const js=care(state),q=quiet(state);return js.length||q?[...l].sort((a,b)=>hurts(a,js)-hurts(b,js)||(q?rank(a)-rank(b):0)):l}
const KINDS={strength:['推拉腿','上下肢','全身','专项'],cardio:['燃脂'],mobility:['拉伸','体态','瑜伽普拉提','平衡与放松']};
/** 整套训练的先后：喜欢的那几类在前，在家练的先看徒手；不爱挤的，同一类里器械多的在前。 */
export function rankCombos(l,state,lib){const a=state.about,like=new Set([...(a?.place==='home'?['徒手']:[]),...(a?.likes||[]).flatMap(k=>KINDS[k])]),avg=c=>c.items.reduce((n,i)=>n+rank(lib[i.ex]),0)/c.items.length;
  const r=q=>c=>q&&!c.flow&&needsGym(c.items,lib)?avg(c):null,f=r(quiet(state));
  const kinds=[...new Set(l.map(c=>c.kind))],ordered=like.size?[...kinds.filter(k=>like.has(k)),...kinds.filter(k=>!like.has(k))]:kinds;
  return ordered.flatMap(k=>{const g=l.filter(c=>c.kind===k);return g.every(c=>f(c)!=null)?g.sort((x,y)=>f(x)-f(y)):g})}
