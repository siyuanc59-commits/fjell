// 练后感觉和该歇一歇的时候。只算，不碰界面和存储。
// 每天的记录里 feel：1 轻松、2 刚好、3 有点累、4 太累了；没点过就没有。st.rested 是上一次点“歇一天”或“轻一点”的日子。
import {addDays,suggest} from './logic.js';
import {drill,lift} from './ways.js';

export const FEELS=['轻松','刚好','有点累','太累了'];
export const REPLY=['真不错，保持住','刚刚好，就这样练','辛苦了，今晚早点睡','辛苦了，下次轻一点'];
const ASK_DAYS=28,MAIN=new Set(('deadlift squat bench smith_squat leg_press goblet_squat db_rdl pull_through hip_thrust glute_drive seated_row cable_row_standing db_row incline_row lat_pulldown kneeling_pulldown ' +
  'chest_press db_bench incline_press shoulder_press db_shoulder').split(' '));
const SPRINT=new Set(['rower_interval','ski_interval','assault_bike']);
const day=s=>{const[y,m,d]=s.split('-').map(Number);return Date.UTC(y,m-1,d)/864e5},between=(a,b)=>day(b)-day(a);
/** 正经练过的日子，从早到晚。只拉伸、只热身的不算。 */
const trained=(st,lib)=>Object.keys(st.logs).filter(d=>st.logs[d].items.some(i=>lib[i.ex]&&!drill(lib[i.ex])&&i.sets.some(s=>s.done))).sort();
const feelOf=(st,d)=>st.logs[d]?.feel||0;
/** 该做的都做了，次数也够。 */
const full=l=>!l.part&&l.items.every(i=>{const done=i.sets.filter(s=>s.done);return done.length>=Math.max(i.need||0,i.sets.length)&&done.every(s=>s.r>=(i.target||0))});

/** 这天练完要不要问：从头一次训练起的 28 天里。 */
export function asks(st,d,lib){const t=trained(st,lib);return t.includes(d)&&between(t[0],d)<ASK_DAYS}

/** 下一次往哪边调：'less' 少一点，'more' 多一点，没有就照旧。只看最近的一次，或者挨着的两次。 */
export function tone(st,d,lib){const t=trained(st,lib).filter(x=>x<=d),[b,a]=[t.at(-1),t.at(-2)],x=feelOf(st,b),y=feelOf(st,a);
  return x===4||x===3&&y>=3?'less':x===1&&y===1&&full(st.logs[a])&&full(st.logs[b])?'more':''}

/**
 * d 这天因为上次的感觉怎么调：{less} 每样少一组、先不加重；{more} 是多做一组的那张卡的 uid。
 * 只落在下一次训练上。plan(d) 给那天的安排，status(d) 给那天的状态，now 是今天。
 */
export function adjust(st,d,{lib,plan,status,now}){const none={less:false,more:null};if(d<now)return none;
  const way=tone(st,d,lib);if(!way)return none;
  const real=x=>['planned','active'].includes(status(x))&&plan(x).items.some(i=>!drill(lib[i.ex]));
  for(let x=now;x<d;x=addDays(x,1))if(real(x))return none;
  if(way==='less')return{less:true,more:null};
  const p=plan(d);if(p.easy||p.back||st.aches.some(a=>a.date<=d&&a.date>=addDays(d,-14)))return none;
  // 头两个力量动作里，本来就要往上走的不再添；都在往上走就都不添。
  const one=p.items.filter(i=>lift(lib[i.ex])).slice(0,2).find(i=>!i.easy&&!['up','more','trade'].includes(suggest(lib[i.ex],st,{date:d,now,target:i.target,sets:i.sets}).why));
  return{less:false,more:one?.uid??null}}

/** 调过以后做几组。一次最多少一组：已经因为别的原因减过的（减量周、刚回来、头一个礼拜、特意放轻、要小心的地方、不舒服）不再减；最少留两组。 */
export function setsFor(i,{less,more},{lib,low,green,sore}){const e=lib[i.ex],cut=low||i.easy||i.cut||drill(e)||green&&lift(e);
  if(sore)return cut||e.metric==='minutes'?i.sets:Math.min(i.sets,SPRINT.has(i.ex)?5:Math.max(i.sets-1,2));
  if(less&&!cut&&i.sets>2)return i.sets-1;
  return i.sets+(more&&more===i.uid&&!i.easy&&lift(e)?1:0)}

/** 往前数，连着练了几天。 */
function streak(t,d){let n=0;while(t.includes(addDays(d,-n-1)))n++;return n}
const best=i=>Math.max(0,...i.sets.filter(s=>s.done&&s.w>0).map(s=>s.w*(1+Math.min(s.r,20)/30)));
/** 连着两次比上一次差的主要动作有几个。特意练轻的、不舒服过的、隔得太久的不算。 */
function slipping(st,t,d){const by={};
  for(const k of t)if(k>=addDays(d,-42)&&!st.logs[k].easy)for(const i of st.logs[k].items)if(MAIN.has(i.ex)&&!i.easy&&best(i))(by[i.ex]??=new Map()).set(k,Math.max(by[i.ex].get(k)||0,best(i)));
  return Object.entries(by).filter(([ex,m])=>{const l=[...m].slice(-3);if(l.length<3||l[2][0]<addDays(d,-14)||st.aches.some(a=>a.ex===ex&&a.date>=l[0][0]))return false;
    return l.every(([k,v],n)=>!n||v<l[n-1][1]*.98&&between(l[n-1][0],k)<=14)}).length}
/** 近七天的分钟数，比前几周里正常练的那些周多出一半以上。至少要有三周可比。 */
function piled(st,t,d){const sum=n=>{const l=t.filter(k=>k<addDays(d,-7*n)&&k>=addDays(d,-7*n-7));return l.some(k=>st.logs[k].easy)?0:l.reduce((a,k)=>a+(st.logs[k].min||0),0)};
  const old=[1,2,3,4].map(sum).filter(Boolean);return old.length>=3&&sum(0)>=1.5*old.reduce((a,x)=>a+x,0)/old.length}

/**
 * 今天要不要提一句歇歇：{say, act}，act 是 'rest' 歇一天或 'light' 轻一点；不用提就是 null。
 * novice 是刚开始练的人；不知道就看头一次训练过了四周没有。
 */
export function nudge(st,d,lib,novice){const t=trained(st,lib).filter(k=>k<d);if(!t.length)return null;
  const used=st.rested||'',last=t.at(-1),n=streak(t,d);
  // 用过以后，要再练过才会因为累或连着练再提；别的要隔一个礼拜。
  if(last===addDays(d,-1)&&last>=used){
    if(feelOf(st,last)===4)return{say:'昨天练得很累，今天歇歇也好',act:'rest'};
    if(n>=(novice??between(t[0],d)<ASK_DAYS?4:6))return{say:`连着练了 ${n} 天，歇一天正好`,act:'rest'}}
  if(used&&d<addDays(used,7))return null;
  if(slipping(st,t,d)>=2)return{say:'最近有点使不上劲，轻一点缓缓',act:'light'};
  const f=t.filter(k=>k>=addDays(d,-14)).slice(-4).map(k=>feelOf(st,k)).filter(Boolean);
  if(f.length>=3&&f.filter(x=>x>2).length*2>f.length)return{say:'这几次都偏累，今天轻一点',act:'light'};
  return piled(st,t,d)?{say:'这几天练得比平时多，松一松',act:'light'}:null}
