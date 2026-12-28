// 人体肌群图，照 Figures.kt 的 Body 画。坐标是到身体中线的水平距离和高度，画布 100×222，左右镜像。
const outline=[0,25,5,25,6,31,14,35.5,24,37.5,29.5,45,32,58,34.5,74,39,90,42.5,104,45.5,113,42,119,38,113,36,103,30.5,88,27,76,22.5,62,20.5,74,17.5,87,18.5,96,22,108,23.5,124,21.5,144,18,161,19.5,176,16.5,194,13,207,16,216,7,218,6.5,206,6,190,5,176,6,162,4,142,1.2,117,0,115];
const shapes={front:{
  traps:[5.5,30.5,13.5,35.5,8,37.5,4,36],
  side_delt:[24.5,39,29,45.5,30.5,56,28,53,27,45],
  front_delt:[16.5,37.8,23.5,39,26.5,46,26.5,54,21.5,49,18.5,43],
  chest:[1,42,9,38.8,16,40.5,20.5,49,18.5,58,11,61.5,1,58.5],
  biceps:[22.8,57,27.5,56.5,31,66,31.5,77,28,75.5,24.5,67],
  forearm:[28.5,79.5,33.5,79.5,38,92,40.5,103.5,37.5,103.5,32,91],
  abs:[1,63,8,64,9,78,8,95,4.5,107,1,110],
  obliques:[10.5,65,18.5,61.5,18.5,73,15.8,87,17.5,98,9,104,10.5,88],
  quads:[4,119,11,109,20,110,21.8,125,19.8,144,16,159,9.5,159,6.5,146],
  calves:[9,168,14,167,17.8,177,15,193,11.5,199,8.5,187],
},back:{
  traps:[0.6,27,5,31,14,36.5,9.5,44,6,57,0.6,70],
  side_delt:[25,39.5,29.2,46,30.5,55,28,53,27,46],
  rear_delt:[15.5,38,23.5,39.2,26.5,46.5,25.8,53.5,19,48],
  triceps:[23.5,57,28.5,56,31.5,67,31.5,77.5,27.5,75.5,24.5,67],
  forearm:[28.5,79.5,33.5,79.5,38,92,40.5,103.5,37.5,103.5,32,91],
  lats:[8,52,18.5,52,20,63,17.8,77,10,87,3.5,83,2.6,71],
  lower_back:[0.6,78,5,87,13,88,14,97,7,102,0.6,105],
  glutes:[0.8,107.5,11,101.5,20,107,21.8,119,13,127,1.8,123],
  hamstrings:[3,128,13,130.5,21.5,125,20,143,16,159,8.5,159,5.5,145],
  calves:[7,166,12.5,163,17.8,172,17,184,13,196,8.8,194,6.5,180],
}};

export const muscleNames={lats:'背阔肌',traps:'斜方肌',lower_back:'下背',abs:'腹肌',obliques:'腹斜肌',chest:'胸',front_delt:'肩前束',side_delt:'肩中束',rear_delt:'肩后束',biceps:'肱二头肌',triceps:'肱三头肌',forearm:'前臂',glutes:'臀',quads:'股四头肌',hamstrings:'腘绳肌',calves:'小腿',cardio:'心肺'};
/** 训练库按单块肌肉筛选，不合并；心肺不在图上，点不到。 */
export const muscleGroups=Object.entries(muscleNames).filter(([id])=>id!=='cardio').map(([id,name])=>({id,name,muscles:[id]}));
/** 计划页“多练哪里”的部位（plans.json 的 parts），训练库不用。 */
export const planParts=[
  {id:'chest',name:'胸',muscles:['chest']},{id:'back',name:'背',muscles:['lats','traps','rear_delt']},{id:'shoulder',name:'肩',muscles:['side_delt','rear_delt','front_delt']},
  {id:'arm',name:'手臂',muscles:['biceps','triceps']},{id:'abs',name:'腹',muscles:['abs','obliques']},{id:'glute',name:'臀',muscles:['glutes']},{id:'leg',name:'腿',muscles:['quads','hamstrings','calves']}];

const side=(v,s)=>{const r=[];for(let i=0;i<v.length;i+=2)r.push([50+s*v[i],v[i+1]]);return r};
const f=x=>+x.toFixed(3);
/** Catmull-Rom 平滑的闭合曲线。 */
function smooth(p,t=.17){
  const n=p.length;let d=`M${f(p[0][0])} ${f(p[0][1])}`;
  for(let i=0;i<n;i++){const a=p[(i-1+n)%n],b=p[i],c=p[(i+1)%n],e=p[(i+2)%n];
    d+='C'+[b[0]+(c[0]-a[0])*t,b[1]+(c[1]-a[1])*t,c[0]-(e[0]-b[0])*t,c[1]-(e[1]-b[1])*t,c[0],c[1]].map(f).join(' ')}
  return d+'Z';
}
const bodyPath=smooth([...side(outline,1),...side(outline,-1).reverse()],.15);
const regions=Object.fromEntries(Object.entries(shapes).map(([k,o])=>[k,Object.entries(o).flatMap(([m,v])=>[1,-1].map(s=>{
  const poly=side(v,s),n=poly.length;return{m,poly,d:smooth(poly),c:[0,1].map(j=>poly.reduce((z,q)=>z+q[j],0)/n)}}))]));

// Compose 的 lerp 在 Oklab 里混色，这里照做。
const toLab=h=>{
  h=h.slice(1);if(h.length===3)h=[...h].map(x=>x+x).join('');
  const [r,g,b]=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
  const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
  return[.2104542553*l+.793617785*m-.0040720468*s,1.9779984951*l-2.428592205*m+.4505937099*s,.0259040371*l+.7827717662*m-.808675766*s];
};
const toHex=([L,a,b])=>{
  const l=(L+.3963377774*a+.2158037573*b)**3,m=(L-.1055613458*a-.0638541728*b)**3,s=(L-.0894841775*a-1.291485548*b)**3;
  return'#'+[4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s]
    .map(x=>Math.round(255*Math.min(1,Math.max(0,x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055))).toString(16).padStart(2,'0')).join('');
};
/** 两个 #hex 颜色按 t 混合。 */
export const mix=(a,b,t)=>{const x=toLab(a),y=toLab(b);return toHex(x.map((v,i)=>v+(y[i]-v)*t))};
/** 从主题色算出图上的四个颜色。line 是皮肤，也是肌肉之间的细线。 */
export function bodyColors({surface='#fcfbf8',ink='#263137',fjord='#3e6174',dark=false}={}){
  const base=mix(surface,ink,dark?.2:.21);
  return{base,on:fjord,second:mix(base,fjord,.42),line:mix(surface,ink,dark?.1:.115)};
}

// 浅色主题在手机上实际显示的数值。
const light={base:'#cacdcd',on:'#3e6174',line:'#e0e1e0'};
const full=c=>{const o={...light,...c};if(!o.second)o.second=o.base[0]==='#'&&o.on[0]==='#'?mix(o.base,o.on,.42):o.base;return o};
const has=(l,m)=>!!l&&(l instanceof Set?l.has(m):l.includes(m));
const fillOf=(m,{on,second,heat},c)=>heat?mix(c.base,c.on,Math.min(1,Math.max(0,heat[m]||0))):has(on,m)?c.on:has(second,m)?c.second:c.base;
const label=(view,{on,heat})=>(view==='back'?'背面':'正面')+'人体肌群图'+(heat?'':'，已选：'+([...(on||[])].map(m=>muscleNames[m]).filter(Boolean).join('、')||'无'));

/**
 * 画一面人体。colors 可以只给一部分，缺的用浅色主题。
 * heat 是 {肌肉:0~1}，整周页用，这时 base 和 on 要是 #hex；tap:false 只看不点。
 */
export function bodySVG({view='front',on=[],second=[],colors,heat,tap=true}={}){
  const c=full(colors),o={on,second,heat};
  return`<svg class="body" data-view="${view}" viewBox="0 0 100 222" xmlns="http://www.w3.org/2000/svg" role="${tap?'group':'img'}" aria-label="${label(view,o)}" style="display:block;aspect-ratio:100/222">`+
    `<ellipse cx="50" cy="14.75" rx="8" ry="11.75" fill="${c.line}"/><path d="${bodyPath}" fill="${c.line}"/>`+
    regions[view].map(r=>`<path d="${r.d}" data-m="${r.m}"${tap?` role="button" tabindex="0" aria-label="${muscleNames[r.m]}" aria-pressed="${has(on,r.m)}"`:''} stroke="${c.line}" stroke-width=".7" style="fill:${fillOf(r.m,o,c)};transition:fill .42s cubic-bezier(.2,0,0,1);${tap?'cursor:pointer;-webkit-tap-highlight-color:transparent':''}"/>`).join('')+'</svg>';
}
/** 换选中的肌肉时原地改色，颜色会慢慢过渡。el 是 bodySVG 画出来的那个 svg。 */
export function updateBody(el,{on=[],second=[],colors,heat}={}){
  const c=full(colors),o={on,second,heat};
  el.setAttribute('aria-label',label(el.dataset.view,o));
  for(const p of el.querySelectorAll('[data-m]')){p.style.fill=fillOf(p.dataset.m,o,c);if(p.hasAttribute('aria-pressed'))p.setAttribute('aria-pressed',has(on,p.dataset.m))}
}
/** 点在画布坐标 (x,y) 时算哪块肌肉：先看落在谁里面，再找 13 以内最近的，都没有就是 null。 */
export function bodyHit(view,x,y){
  const l=regions[view];
  const inside=p=>{let r=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])r=!r}return r};
  const h=l.filter(r=>inside(r.poly)).pop();if(h)return h.m;
  const d=r=>Math.hypot(r.c[0]-x,r.c[1]-y),n=l.reduce((a,b)=>d(b)<d(a)?b:a);
  return d(n)<13?n.m:null;
}
