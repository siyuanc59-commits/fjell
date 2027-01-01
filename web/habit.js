// 默默记住在计划页拖出来的先后。只算，不碰界面和存储。
//
// state.order = { 'a|b':[{d,f}] }：两个动作编号按字母排好；d 是被编排的那天，f 是那天拖到前面的那个。
// 连着两天都把同一个拖到前面，就记住；记住以后再连着两天拖回去，就忘掉。
import {TEMPLATE} from './logic.js';
import {HARD,drill} from './ways.js';

const KEEP=20,HEAVY=new Set(['squat','deadlift']),SPRINT=new Set(['rower_interval','ski_interval','assault_bike','sled_push']),TIRES=new Set(['quads','glutes','hamstrings','calves','lower_back','abs','obliques']);
const key=(a,b)=>a<b?a+'|'+b:b+'|'+a,day=/^\d{4}-\d\d-\d\d$/;
export function cleanOrder(x,lib){const o={};for(const[k,l]of Object.entries(x&&typeof x==='object'?x:{})){const[a,b]=k.split('|');
  if(!Object.hasOwn(lib,a)||!Object.hasOwn(lib,b)||k!==key(a,b)||!Array.isArray(l))continue;
  const v=l.filter(e=>e&&day.test(e.d)&&(e.f===a||e.f===b)).slice(-KEEP).map(({d,f})=>({d,f}));if(v.length)o[k]=v}return o}

/** 在 d 那天把 from 位置的卡片拖到 to：它和越过的每个动作各记一笔；同一天再翻回去，就当没拖过。 */
export function dragged(order,items,from,to,d){const o={...order},x=items[from].ex,up=to<from;
  // 一天里排了两张一样的，说不清谁先谁后，不算。
  const one=e=>items.filter(i=>i.ex===e).length===1;if(!one(x))return o;
  for(const y of new Set(items.slice(Math.min(from,to),Math.max(from,to)+1).map(i=>i.ex)))if(y!==x&&one(y)){
    const k=key(x,y),l=o[k]||[],f=up?x:y,had=l.find(e=>e.d===d&&e.f!==f);
    o[k]=had?l.filter(e=>e!==had):[...l.filter(e=>e.d!==d),{d,f}].slice(-KEEP);if(!o[k].length)delete o[k]}
  return o}

/** 现在记着谁在前；没记住就是 null。 */
export function first(l){let on=null,f=null,n=0;for(const e of l||[]){if(e.f===on){n=0;f=null;continue}n=e.f===f?n+1:1;f=e.f;if(n===2){on=on?null:f;n=0;f=null}}return on}

/** 换了“先做有氧”，以前拖有氧记下的就不算了。 */
export const forgetCardio=(order,lib)=>Object.fromEntries(Object.entries(order||{}).filter(([k])=>!k.split('|').some(i=>lib[i]?.equip==='有氧')));

const tires=e=>!drill(e)&&(e.equip==='有氧'||HARD.has(e.id)||[...e.primary,...(e.secondary||[])].some(m=>TIRES.has(m))||(e.load||[]).some(j=>j==='back'||j==='knee'));
const calm=x=>(x.note||'').startsWith('慢慢来');
/** 新的先后不能把腿腰练累了再去蹲、去拉，也不能把收尾的慢骑挪到冲刺前面。was 是原来的先后。 */
function safe(now,was,lib){return now.every((h,i)=>{const a=was.slice(0,was.indexOf(h));
  return now.slice(0,i).every(x=>a.includes(x)||!(HEAVY.has(h.ex)&&tires(lib[x.ex]))&&!(SPRINT.has(h.ex)&&calm(x)))})}

/** 把记住的先后用到自带的安排上；自己定下来的那个星期几不动。 */
export function arrange(items,order,lib,own){
  const on=Object.entries(order||{}).map(([k,l])=>[k.split('|'),first(l),l.at(-1).d]).filter(x=>x[1]).sort((a,b)=>a[2]<b[2]?-1:a[2]>b[2]?1:0);
  if(own?.fixed||!on.length)return items;let l=items;
  const move=(x,y,after)=>{const r=l.filter(i=>i!==x);r.splice(r.indexOf(y)+(after?1:0),0,x);return r};
  for(const[[a,b],f]of on){if(l.filter(i=>i.ex===a||i.ex===b).length!==2)continue;const x=l.find(i=>i.ex===f),y=l.find(i=>i.ex===(f===a?b:a));if(!x||!y||l.indexOf(x)<l.indexOf(y))continue;
    l=[move(x,y),move(y,x,true)].find(n=>safe(n,items,lib))||l}
  return l}

/** 这个星期几是不是自己定下来的：动作或先后和自带的不一样。 */
export const ownDay=(state,dow)=>{const p=state.plan?.[dow];return p?{fixed:!!p.fixed||p.items.map(i=>i.ex).join()!==TEMPLATE[dow].items.map(i=>i.ex).join()}:null};
