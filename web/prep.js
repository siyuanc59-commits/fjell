// 练前热身和练后放松，按当天的动作排出一步一步的清单。只算，不碰界面，也不进训练记录。
import {HARD,lift,drill,light} from './ways.js';

/** 间歇动作 -> 热身和放松时在哪台机器上。 */
const MACHINE={rower_interval:'rower',ski_interval:'ski_erg',assault_bike:'assault_bike'};
const KIND={chest:'push',front_delt:'push',side_delt:'push',triceps:'push',lats:'pull',traps:'pull',rear_delt:'pull',biceps:'pull',forearm:'pull',quads:'squat',calves:'squat',glutes:'hinge',hamstrings:'hinge',lower_back:'hinge'};
const ROLLS=['shoulder_rolls',30,'先往后绕，再往前绕'],ARMS=['arm_circles',40,'从小圈慢慢画到大圈'],SWING=['leg_swing',40,'扶稳，幅度慢慢加大'],HIPS=['hip_circles',40,'扶稳，慢慢画大圈'];
/** 每一类练之前要活动的关节，头一个最要紧。全都站着做。 */
const MOVES={push:[ARMS,['incline_pushup',40,'手撑在凳子上，轻轻推'],ROLLS],pull:[ARMS,['wall_angel',40,'手臂贴着墙慢慢滑上去'],ROLLS],squat:[['bw_squat',40,'蹲到舒服的深度就好'],HIPS,SWING],hinge:[SWING,HIPS,['bw_squat',30,'先把臀往后送，再慢慢蹲']],core:[HIPS,ROLLS]};
const hurts=(e,sore)=>(e.load||[]).some(j=>sore.includes(j));
/** 单侧动作拆成两段，各走各的时间。 */
const sides=([ex,seconds,say],lib,x)=>lib[ex].perSide?[0,1].map(side=>({ex,seconds:seconds/2,say:side?'换另一侧':say,side,...x})):[{ex,seconds,say,...x}];

/** 今天算哪一类：看第一个力量动作或间歇。 */
export function kindOf(items,lib){const l=items.map(i=>lib[i.ex]).filter(e=>MACHINE[e.id]||e.weighted&&!light(e));
  for(const e of l){if(MACHINE[e.id])return'interval';const k=KIND[e.primary[0]];if(k)return k}return'core'}

/** 热身里跟着计时走的部分。stage：0 热起来，1 活动开，2 找感觉。力量日的第三步是轻重量热身组，不在这里。 */
export function warmSteps(items,lib,sore=[]){const kind=kindOf(items,lib);
  if(kind==='interval'){const ex=MACHINE[items.find(i=>MACHINE[i.ex]).ex],s=(stage,seconds,say)=>({ex,seconds,say,stage}),slow=n=>s(2,n,'慢下来，喘匀');
    return[s(0,120,'慢慢来，还能轻松说话'),s(1,120,'快一点，到微微出汗'),s(2,10,'快！用八成力'),slow(40),s(2,10,'再快一次'),slow(40),s(2,10,'最后一次'),slow(60)]}
  const plain=items.every(i=>light(lib[i.ex])||lib[i.ex].equip==='哑铃'||lib[i.ex].equip==='壶铃'),go=plain?['march',180,'手臂摆起来，慢慢加快']:hurts(lib.incline_walk,sore)?['bike',240,'轻松骑，最后一分钟快一点']:['incline_walk',240,'时速 5 公里，坡度 2%，走到身体发热'];
  const also=[...new Set(items.map(i=>lib[i.ex]).filter(lift).slice(0,4).map(e=>KIND[e.primary[0]]))].filter(k=>k&&k!==kind),seen=new Set();
  let m=[...also.map(k=>MOVES[k][0]),...MOVES[kind]].filter(x=>!hurts(lib[x[0]],sore)&&!seen.has(x[0])&&seen.add(x[0])).slice(0,4);
  if(m.length<2)m.push(['cat_cow',40,'跟着呼吸，把背拱起来再放下去']);
  return[{ex:go[0],seconds:go[1],say:go[2],stage:0},...m.flatMap(x=>sides(x,lib,{stage:1}))]}

/** 肌肉 -> 放松时拉哪里。都站着做。 */
const STRETCH={chest:'doorway',front_delt:'doorway',side_delt:'doorway',biceps:'doorway',triceps:'arm_stretch',lats:'lat_stretch',traps:'lat_stretch',rear_delt:'lat_stretch',quads:'quad_stretch',hamstrings:'hamstring_stand',lower_back:'hamstring_stand',glutes:'glute_stand',calves:'calf_stretch',cardio:'calf_stretch'};
const CORE=new Set(['abs','obliques','lower_back']),LEGS=new Set(['quads','glutes','hamstrings','calves']),CALM='慢慢来';
/** 练后放松，三到六分钟，只看真做过的；只练了垫上核心的，喘几口慢气就好。done 从早到晚，sets 是做了几组；只做了热身拉伸这类的、自己已经拉伸过的，不用再放松。 */
export function coolSteps(done,lib,sore=[]){const l=done.filter(i=>i.sets>0&&!drill(lib[i.ex]));if(!l.length||done.some(i=>i.sets>0&&lib[i.ex].equip==='拉伸'))return[];
  if(l.every(i=>light(lib[i.ex])&&CORE.has(lib[i.ex].primary[0])))return[{ex:'belly_breath',seconds:120,say:'鼻子吸气，嘴巴慢慢呼气',stage:0}];
  const last=l[l.length-1],e=lib[last.ex],aerobic=e.equip==='有氧',ex=MACHINE[e.id]||e.id,out=[];
  // 有氧停得太急容易头晕，先在原来的机器上慢下来；最后本来就是慢慢骑的，不重复。
  if(aerobic&&!(last.note||'').startsWith(CALM))out.push(hurts(lib[ex],sore)?{ex:'march',seconds:180,say:'慢慢走动，等呼吸平下来',stage:0}:{ex,seconds:180,say:'降到最慢，等呼吸平下来',stage:0});
  else if(!aerobic)out.push({ex:'march',seconds:HARD.has(e.id)||l.some(i=>LEGS.has(lib[i.ex].primary[0]))?120:60,say:'慢慢走动，等呼吸平下来',stage:0});
  const score={};for(const i of l){const x=lib[i.ex],n=x.metric==='minutes'?2:i.sets;for(const[a,k]of[[x.primary,1],[x.secondary,.25]])for(const m of a){const s=STRETCH[m];if(s)score[s]=(score[s]||0)+n*k}}
  const pick=Object.keys(score).filter(s=>!hurts(lib[s],sore)).sort((a,b)=>score[b]-score[a]).slice(0,out[0]?.seconds>120?3:4);
  for(const s of pick)out.push(...sides([s,lib[s].perSide?60:30,lib[s].cue],lib,{stage:1}));
  if(pick.length<2)out.push({ex:'shoulder_rolls',seconds:30,say:'肩膀放松，慢慢绕',stage:1});
  const all=out.reduce((a,s)=>a+s.seconds,0);if(out[0].ex==='march'&&all<180)out[0].seconds=Math.min(120,out[0].seconds+180-all);
  return out}

export const WARM=['热起来','活动开','找感觉'],COOL=['慢下来','拉一拉'];
const span=s=>s<60?s+' 秒':s%60?`${Math.floor(s/60)} 分 ${s%60} 秒`:s/60+' 分钟';
/** 清单上的几行：两侧并成一行，一快一慢的几趟也并成一行。from 是第几步开始，n 是几步。 */
export function lines(w){const out=[];for(let i=0;i<w.length;){const a=w[i];let j=i+1;while(w[j]?.ex===a.ex&&w[j].stage===a.stage)j++;const g=w.slice(i,j);
  out.push({ex:a.ex,stage:a.stage,from:i,n:j-i,say:a.side==null&&g.length>2?`快 ${a.seconds} 秒，慢 ${g[1].seconds} 秒，来 ${Math.ceil(g.length/2)} 次`:a.say,time:a.side===0?`每侧 ${a.seconds} 秒`:span(g.reduce((n,s)=>n+s.seconds,0))});i=j}
  return out}
