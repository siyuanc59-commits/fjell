// 换个练法、不舒服时的替代、热身组和时长，照安卓版 Ways.kt、Model.kt 搬过来。只算，不碰界面。
import {ALTERNATIVES,notch} from './logic.js';
const set=(...a)=>new Set(a),DRILL=set('热身','拉伸','体态','平衡'),INTERVAL=set('rower_interval','ski_interval','assault_bike'),PLATED=set('smith_squat','leg_press','sled_push','glute_drive'),KNEE=set('squat','goblet_squat','smith_squat','leg_press','lunge');
export const HARD=new Set([...INTERVAL,'sled_push','battle_rope','kb_swing','kb_swing_two','burpee','mountain_climber','interval_walk','walk_4x4','ski_erg','rower','stair_climb','run']),CORE=set('abs','obliques');
export const drill=e=>DRILL.has(e.equip),light=e=>e.equip==='徒手'||drill(e)||e.gear.startsWith('户外'),lift=e=>!!e.weighted&&e.metric==='reps'&&!light(e);
export const JOINT={knee:'膝盖',back:'腰',shoulder:'肩膀',wrist:'手腕',elbow:'手肘',ankle:'脚踝',neck:'脖子',hip:'髋'};
const halve=n=>n<=1?n:Math.floor((n+1)/2),steady=(x,lib)=>lib[x.ex]?.equip==='有氧'&&lib[x.ex].metric==='minutes'&&x.sets===1;
const HOMES={chest:'incline_pushup pushup pushup_rotation',front_delt:'*db_shoulder incline_pushup wall_angel',side_delt:'*lateral_raise wall_angel arm_circles',rear_delt:'prone_y wall_angel',triceps:'incline_pushup',biceps:'*hammer_curl',forearm:'*farmers_walk wall_sit',lats:'*db_row bird_dog superman swim prone_y',traps:'prone_y wall_angel',lower_back:'bird_dog superman',glutes:'*db_rdl glute_bridge side_leg clamshell reverse_lunge',hamstrings:'*db_rdl glute_bridge reverse_lunge',quads:'*goblet_squat bw_squat reverse_lunge wall_sit',calves:'heel_raise',abs:'crunch dead_bug plank leg_stretch',obliques:'side_plank bird_dog dead_bug'};
const TIPS={db_row:'一只手扶稳椅子',db_shoulder:'坐在稳当的椅子上',goblet_squat:'哑铃竖着抱在胸前',leg_raise:'躺在垫子上做',step_up:'用结实的台阶',farmers_walk:'两手各拎一只哑铃，在屋里来回走'},ARCH=set('superman','swim');
const GROUPS=[set('quads','glutes','hamstrings','calves'),set('lats','traps','rear_delt','biceps','forearm'),set('chest','front_delt','side_delt','triceps'),set('abs','obliques','lower_back'),set('cardio')];
const SPARE=['dead_bug','pallof','glute_kickback','bird_dog','leg_curl','glute_bridge','side_leg','bike','walk'];
export const akin=(a,b)=>GROUPS.some(g=>g.has(a.primary[0])&&g.has(b.primary[0]));

/** 做着不舒服时可以换的：不压那处，也不喘得厉害，越像越靠前。have 是已经排了的动作。 */
export function kinder(e,joints,lib,have,home=false){
  const near=GROUPS.find(g=>g.has(e.primary[0]))||set(),L=x=>x.load||[];
  const l=Object.values(lib).filter(x=>x.id!==e.id&&!have.has(x.id)&&!drill(x)&&!L(x).some(j=>joints.includes(j))&&(joints.length||!L(x).length&&(light(x)||!light(e)))&&(e.equip==='有氧')===(x.equip==='有氧')&&(!home||light(x))&&!HARD.has(x.id)&&near.has(x.primary[0]));
  const s=x=>(ALTERNATIVES[e.id]?.includes(x.id)?0:x.primary[0]===e.primary[0]?2:x.secondary.includes(e.primary[0])?4:6)+(light(x)===light(e)?0:1)+(x.equip==='杠铃'?4:0);
  l.sort((a,b)=>s(a)-s(b));
  return l.length?l:SPARE.map(i=>lib[i]).filter(x=>x&&x.id!==e.id&&!have.has(x.id)&&!L(x).some(j=>joints.includes(j))&&(!home||light(x)||x.id==='walk'))}

function soften(items,lib,low){let ridden=items.some(x=>steady(x,lib));return items.flatMap(x=>{const e=lib[x.ex];
  if(HARD.has(x.ex)){if(ridden)return[];ridden=true;return[{...x,ex:'bike',sets:1,target:15,rest:0,note:'慢慢来，让心跳落下来',easy:true}]}
  if(drill(e))return[x];
  if(steady(x,lib))return[{...x,target:low?x.target:Math.max(10,Math.floor(Math.floor(x.target*3/5)/5)*5),easy:true,note:x.ex==='incline_walk'?'坡度 2–4%，走得舒服就好':'还能正常聊天的强度'}];
  return[{...x,sets:low?x.sets:halve(x.sets),easy:true}]})}
function short(items,lib){const ls=items.filter(x=>lift(lib[x.ex])),[a,b]=ls;
  const core=a&&b&&lib[a.ex].primary[0]===lib[b.ex].primary[0]?items.find(x=>!drill(lib[x.ex])&&CORE.has(lib[x.ex].primary[0])):null;
  const main=[...new Set([...(core?[a,core]:[]),...ls,...items.filter(x=>INTERVAL.has(x.ex)),...items.filter(x=>steady(x,lib)&&!ls.length),...items.filter(x=>!drill(lib[x.ex])&&!steady(x,lib)),...items])].slice(0,2);
  return items.filter(x=>main.includes(x)).map(x=>steady(x,lib)&&x.target>20?{...x,target:20,easy:true}:x)}
function home(items,lib,bells,sore){const ok=i=>!(lib[i]?.load||[]).some(j=>sore.includes(j)),used=new Set(items.filter(x=>light(lib[x.ex])&&ok(x.ex)).map(x=>x.ex));
  const put=(x,e,to)=>{used.add(to);const b=lib[to];return[{...x,ex:to,sets:b.metric===e.metric?Math.min(4,Math.max(2,x.sets)):b.sets,target:b.target,rest:b.rest,note:TIPS[to]||'',easy:!!b.weighted}]};
  const other=e=>sore.length?kinder(e,sore,lib,used,true)[0]?.id:null;
  return items.flatMap(x=>{const e=lib[x.ex];
    if(light(e)){if(ok(x.ex))return[TIPS[x.ex]?{...x,note:TIPS[x.ex]}:x];const o=drill(e)?null:other(e);return o?put(x,e,o):[]}
    if(e.equip==='有氧'){const to=INTERVAL.has(e.id)?'interval_walk':'walk',b=lib[to];if(!b||used.has(to))return[];used.add(to);return[{...x,ex:to,sets:b.sets,target:b.sets>1?b.target:Math.min(40,Math.max(10,x.sets*x.target)),rest:b.rest,note:''}]}
    const to=[...e.primary,...(e.id==='sled_push'?['quads']:[])].flatMap(m=>(HOMES[m]||'').split(' ')).filter(i=>i&&(bells||i[0]!=='*')).map(i=>i.replace('*','')).find(i=>!used.has(i)&&lib[i]&&ok(i)&&(!ARCH.has(i)||![...used].some(u=>ARCH.has(u))))||other(e);return to?put(x,e,to):[]})}
/** 总是从原来的样子出发去变，来回点也不会越减越少。 */
export function change(plan,mode,lib,{low=false,bells=false,sore=[]}={}){const from=plan.origin||{title:plan.title,items:plan.items};if(!mode)return from;
  const items=mode==='light'?soften(from.items,lib,low):mode==='short'?short(from.items,lib):home(from.items,lib,bells,sore);
  return{title:mode==='light'&&!items.some(x=>HARD.has(x.ex))?from.title.replace('四分钟间歇','慢骑').replace('间歇','慢骑'):from.title,items,mode,origin:from}}
const [LEGS,,,TRUNK]=GROUPS,sprints=l=>l.some(x=>INTERVAL.has(x.ex)||x.ex==='sled_push');
/** 算不算力量：有重量的，和核心以外的徒手动作。 */
const strong=(x,lib)=>{const e=lib[x.ex];return!drill(e)&&e.equip!=='有氧'&&(!!e.weighted||!TRUNK.has(e.primary[0]))};
/** 轻松的一天：休息，或者没有力量也没有冲刺。 */
const mild=(l,lib)=>!l.some(x=>strong(x,lib)||HARD.has(x.ex));
const legs=(l,lib)=>l.some(x=>x.ex==='squat'||x.ex==='deadlift'||strong(x,lib)&&(LEGS.has(lib[x.ex].primary[0])||lib[x.ex].primary.includes('lower_back')));
/** 今天歇着，该练的能不能顺到明天：明天本来更轻才行，练腿练腰的不和后天挨着。now 是今天眼下的，base 是换练法以前的。 */
export const carries=(now,base,next,after,lib)=>!mild(now,lib)&&mild(next,lib)&&!(legs(base,lib)&&(legs(after,lib)||sprints(after))||sprints(base)&&legs(after,lib));
/** 一天的名字里最要紧的那个词，说话时用。 */
export const brief=t=>{const s=t.split(' + ')[0].split('（')[0];return!s||s==='自己排的'?'这份':s};
/** 有氧放最前还是最后。冲刺那天收尾慢骑的不动；要蹲要拉的日子，超过二十分钟的仍放后面。 */
export function lead(items,lib,first){const sprint=items.some(x=>INTERVAL.has(x.ex)||x.ex==='sled_push'),heavy=items.some(x=>x.ex==='squat'||x.ex==='deadlift');
  const go=items.filter(x=>steady(x,lib)&&!(sprint&&x.note.startsWith('慢慢来'))&&!(first&&heavy&&x.target>20)),rest=items.filter(x=>!go.includes(x));return go.length&&rest.length?(first?[...go,...rest]:[...rest,...go]):items}
export const needsGym=(items,lib)=>items.some(x=>!light(lib[x.ex]));
export function warmsUp(items,lib,home=false){const f=lib[items[0]?.ex];return!!f&&f.equip!=='热身'&&f.metric!=='minutes'&&(home&&!drill(f)||items.some(x=>{const e=lib[x.ex];return INTERVAL.has(x.ex)||(e.weighted&&!light(e))}))}
export function minutes(items,lib){let s=0;for(const i of items){const e=lib[i.ex];s+=i.sets*({minutes:i.target*60,seconds:i.target,meters:i.target*2}[e.metric]??i.target*4)*(e.perSide?2:1)+i.sets*i.rest+(light(e)?10:90)}
  return!s?0:items.every(i=>light(lib[i.ex]))?Math.ceil(s/60):Math.floor((Math.floor(s/60)+(warmsUp(items,lib)?6:0)+4)/5)*5}

function under(e,w){if(e.equip==='杠铃')return Math.max(20,Math.floor(w/2.5+1e-6)*2.5);const st=PLATED.has(e.id)?e.step:2.5;
  if(!PLATED.has(e.id)&&(e.equip==='绳索'||e.equip==='器械'||/^(哑铃|壶铃)/.test(e.gear))){const x=notch(e,w+.02,false);return x>0?x:notch(e,0,true)}return Math.floor(w/st+1e-6)*st}
/** 减量或放轻时用的重量：八五成，落在真有的档位上，绝不比原来重。 */
export const eased=(e,w,k=.85)=>Math.min(w,under(e,w*k));
/** 正式组之前的轻重量。i 是第几个动作。 */
export function ramps(items,i,w,lib){const e=lib[items[i].ex];if(!lift(e)||!w||!(e.step>0))return[];const before=items.slice(0,i).map(x=>x.ex).filter(x=>lift(lib[x]));
  let l=[[.5,10],[.75,5],...(w>=100?[[.88,2]]:[])].map(([k,r])=>({w:under(e,w*k),r})).filter(x=>x.w>0&&x.w<=w*.9);l=l.filter((x,k)=>l.findIndex(y=>y.w===x.w)===k);
  if(!before.length)return l;if(before.includes(e.id))return[];if(e.id==='hip_thrust')return l.slice(-1);return e.equip==='杠铃'||(e.id==='smith_squat'||e.id==='leg_press')&&!before.some(x=>KNEE.has(x))?l:[]}
export const rampHint=(e,w)=>e.id!=='deadlift'||w>=40?null:w<=20?'空杆从架上取，站着屈髋，放到膝下就好':'两端垫高，让杠到小腿中段再拉';
