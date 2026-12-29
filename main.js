'use strict';
const byId = id => document.getElementById(id);
const all = s => Array.from(document.querySelectorAll(s));
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const precise = matchMedia('(hover: hover) and (pointer: fine)');
const remember = (key, value) => { try {localStorage.setItem(key, value)} catch {} };
const animate = (element,frames,ms) => {
  if(root.dataset.fx === 'off' || !element.animate) return;
  element.animate(frames,{duration:ms,easing:'cubic-bezier(.2,.72,.22,1)'});
};

function theme(dark) {
  root.dataset.color = dark ? 'dark' : 'light';
  const name = dark ? 'Switch to light mode' : 'Switch to dark mode';
  byId('scheme').setAttribute('aria-label',name);
  byId('scheme').title = name;
  byId('scheme').querySelector('use').setAttribute('href',dark?'#day':'#night');
  document.querySelector('meta[name=theme-color]').content = dark?'#0f0f0f':'#ffffff';
}
byId('scheme').onclick = () => {
  theme(root.dataset.color !== 'dark');
  remember('ee-color',root.dataset.color);
};
theme(root.dataset.color==='dark');

const projects = document.querySelector('.projects');
const viewButtons=all('[data-view]');
viewButtons.forEach(b => b.onclick = () => {
  if(projects.dataset.layout === b.dataset.view) return;
  viewButtons.forEach(t => t.setAttribute('aria-pressed',String(t===b)));
  projects.dataset.layout=b.dataset.view;
  animate(projects,[{opacity:.5,transform:'translateY(8px)'},{opacity:1,transform:'none'}],330);
  highlightSection();
});

const nav = all('nav a');
const sections = nav.map(link=>byId(link.hash.slice(1)));
let waiting=false;
function highlightSection(){
  waiting=false;
  const threshold=innerHeight*.37;
  let active=0;
  sections.forEach((section,i)=>{
    if(section.getBoundingClientRect().top<=threshold)active=i;
  });
  if(Math.ceil(scrollY+innerHeight)>=root.scrollHeight-1) active=nav.length-1;
  nav.forEach((a,i)=>i===active?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current'));
}
function syncNav(){
  if(!waiting){waiting=true;requestAnimationFrame(highlightSection)}
}
addEventListener('scroll',syncNav,{passive:true});
addEventListener('resize',syncNav);
highlightSection();

let copyTimer;
byId('copybtn').onclick = async () => {
  const status=byId('copybtn').querySelector('span');
  const link=byId('address');
  try {
    await navigator.clipboard.writeText(link.textContent);
    status.textContent='Copied!';
  } catch {
    const range=document.createRange();
    range.selectNodeContents(link);
    const selection=getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    status.textContent='Select & copy';
  }
  clearTimeout(copyTimer);
  copyTimer=setTimeout(()=>status.textContent='Copy',2200);
};

const dialogs=all('dialog');
function openDialog(id){
  const d=byId(id);
  dialogs.forEach(other=>{if(other.open)other.close()});
  if(id==='trace')jumpFrame(0);
  d.showModal();
  d.scrollTop=0;
  hideCursor();
}
all('[data-open]').forEach(b=>b.onclick=()=>openDialog(b.dataset.open));
dialogs.forEach(d=>{
  d.querySelector('.close').onclick=()=>d.close();
  d.addEventListener('click',e=>{
    if(e.target.closest('.links a')) d.close();
    if(e.target!==d)return;
    const b=d.getBoundingClientRect();
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom) d.close();
  });
});
if(/Mac|iPhone|iPad/.test(navigator.platform))byId('jump').querySelector('kbd').textContent='⌘ K';
document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
    e.preventDefault();
    byId('palette').open?byId('palette').close():openDialog('palette');
  }
  if(byId('trace').open && e.target!==byId('seek') && ['ArrowRight','ArrowLeft'].includes(e.key)){
    e.preventDefault();jumpFrame(frame+(e.key==='ArrowRight'?1:-1));
  }
  if(e.key==='Tab')hideCursor();
});

// A fixed, reversible illustration of binary search. No server or submitted code.
const values=[2,4,6,8,11,13,17,21];
const target=13;
function makeTrace(a,t) {
  let lo=0, hi=a.length-1;
  const records=[];
  while(lo<=hi){
    const mid=lo+Math.floor((hi-lo)/2);
    const record=(line,msg)=>records.push({lo,hi,mid,line,msg});
    record(1,'The middle index is '+mid+'. Its value is '+a[mid]+'.');
    if(a[mid]===t){
      record(2,'Found '+t+' at index '+mid+'. Step back to see the previous comparison.');
      break;
    }
    record(2,a[mid]+' differs from '+t+'. Check which half to keep.');
    if(a[mid]<t){
      record(3,a[mid]+' is less than '+t+'. Move the lower bound to '+(mid+1)+'.');
      lo=mid+1;
    }else{
      record(4,a[mid]+' is greater than '+t+'. Move the upper bound to '+(mid-1)+'.');
      hi=mid-1;
    }
  }
  return records;
}
const records=makeTrace(values,target);
let frame=0,playing=null;
const last=records.length-1;
const cells=values.map(n=>{
  const el=document.createElement('span');
  el.textContent=n;byId('cells').append(el);return el;
});
const sourceLines=all('.player code span');
const seek=byId('seek');
seek.max=last;
function setPlayIcon(){
  const label=playing?'Pause':frame===last?'Replay':'Play';
  const play=byId('run');
  play.title=label;
  play.setAttribute('aria-label',label);
  play.querySelector('use').setAttribute('href',playing?'#pause':'#play');
}
function pause(){
  clearInterval(playing);
  playing=null;
  setPlayIcon();
}
function renderFrame(index){
  frame=Math.min(last,Math.max(0,index));
  const {lo,hi,mid,line,msg}=records[frame];
  seek.value=frame;
  byId('counter').textContent=(frame+1)+' / '+records.length;
  byId('registers').textContent='lo = '+lo+'   ·   mid = '+mid+'   ·   hi = '+hi;
  byId('event').textContent=msg;
  cells.forEach((c,i)=>c.className=i===mid?'hit':i<lo||i>hi?'dim':'');
  sourceLines.forEach((s,i)=>s.classList.toggle('active',i===line));
  byId('prev').disabled=frame===0;
  byId('next').disabled=frame===last;
  if(frame===last)pause();
  setPlayIcon();
}
function jumpFrame(index){pause();renderFrame(index)}
byId('next').onclick=()=>jumpFrame(frame+1);
byId('prev').onclick=()=>jumpFrame(frame-1);
seek.oninput=()=>jumpFrame(Number(seek.value));
byId('run').onclick=()=>{
  if(playing)return pause();
  if(frame===last)renderFrame(0);
  playing=setInterval(()=>renderFrame(frame+1),1650);
  setPlayIcon();
};
byId('trace').addEventListener('close',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
renderFrame(0);

const pipeline=[
  ['Clean the records','I used pandas and NumPy to clean regional mineral records and historical production data, then prepared features for training.'],
  ['Estimate production','I trained models in scikit-learn to estimate manganese yield from historical records. The estimates let planners compare regions.'],
  ['Serve a prediction','I built a typed /predict endpoint in FastAPI. It validates the inputs, calls the model, and returns the estimate.'],
  ['Explore mining belts','I built interactive Plotly maps of the Nagpur–Bhandara and Balaghat–Chhindwara belts so the team could explore the distribution of manganese.']
];
const stages=all('.stages button');
function selectStage(i){
  stages.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));
  [byId('step-title').textContent,byId('step-body').textContent]=pipeline[i];
  animate(document.querySelector('.explain'),[{opacity:.5},{opacity:1}],240);
}
stages.forEach((b,i)=>b.onclick=()=>selectStage(i));
selectStage(0);

// Animate only during pointer movement. Each pixel samples a slightly older
// position. The idle state has no requestAnimationFrame loop.
const tracker=document.querySelector('.tracking');
const focusRing=tracker.querySelector('span');
const pixels=all('.tracking i');
let historyPoints=[],raf=0,lastTime=0,hovered=null;
const enabled=()=>root.dataset.fx==='on' && precise.matches;
function clearCover(){
  if(!hovered)return;
  ['--dx','--dy','--lx','--ly','--mx','--my'].forEach(prop=>hovered.style.removeProperty(prop));
  hovered=null;
}
function hideCursor(){
  cancelAnimationFrame(raf);raf=0;
  tracker.classList.remove('show','target','down');
  historyPoints=[];
  clearCover();
}
function drawPointer(now){
  const point=historyPoints[historyPoints.length-1];
  if(!point){raf=0;return}
  while(historyPoints.length>2 && now-historyPoints[1].t>175) historyPoints.shift();
  const place=(el,x,y)=>el.style.transform='translate3d('+Math.round(x)+'px,'+Math.round(y)+'px,0)';
  const before=(ms)=>historyPoints.find(h=>h.t>=now-ms)||point;
  const position=before(44);
  place(focusRing,position.x,position.y);
  pixels.forEach((p,i)=>{
    const h=before(38+16*i);
    const d=Math.hypot(h.x-point.x,h.y-point.y);
    p.style.opacity=d<18?0:(1-i/pixels.length)*.82;
    if(d>=18)place(p,h.x-1,h.y-1);
  });
  if(hovered && point.t!==lastTime){
    const r=hovered.getBoundingClientRect();
    const x=(point.x-r.left)/r.width-.5,y=(point.y-r.top)/r.height-.5;
    hovered.style.setProperty('--mx',(x+.5)*100+'%');hovered.style.setProperty('--my',(y+.5)*100+'%');
    hovered.style.setProperty('--dx',(-4*x)+'%');
    hovered.style.setProperty('--dy',(-4*y)+'%');
    hovered.style.setProperty('--lx',(5*x)+'%');
    hovered.style.setProperty('--ly',(12*y)+'%');
  }
  lastTime=point.t;
  raf=now-point.t<200?requestAnimationFrame(drawPointer):0;
}
document.addEventListener('pointermove',e=>{
  if(!enabled()||e.pointerType==='touch'||document.querySelector('dialog[open]'))return;
  const poster=e.target.closest('.poster');
  if(poster!==hovered){clearCover();hovered=poster}
  tracker.classList.add('show');
  tracker.classList.toggle('cover',!!poster);
  tracker.classList.toggle('target',!!e.target.closest('a,button'));
  historyPoints.push({x:e.clientX,y:e.clientY,t:performance.now()});
  if(!raf)raf=requestAnimationFrame(drawPointer);
},{passive:true});
document.addEventListener('pointerdown',()=>tracker.classList.add('down'),{passive:true});
document.addEventListener('pointerup',()=>tracker.classList.remove('down'),{passive:true});
document.addEventListener('pointerout',e=>{if(!e.relatedTarget)hideCursor()});
document.addEventListener('pointercancel',hideCursor);
addEventListener('blur',hideCursor);
addEventListener('scroll',hideCursor,{passive:true});
precise.addEventListener('change',hideCursor);

const fx=byId('effects');
function motion(on){
  root.dataset.fx=on?'on':'off';
  fx.setAttribute('aria-pressed',String(on));
  fx.title=on?'Turn motion off':'Turn motion on';
  fx.lastElementChild.textContent=on?'Motion on':'Motion off';
  byId('again').disabled=!on||reduced.matches; if(!on)hideCursor();
}
fx.onclick=()=>{
  motion(root.dataset.fx!=='on');
  remember('ee-fx',root.dataset.fx);
};
function useMotionPreference(){
  let preference;
  try{preference=localStorage.getItem('ee-fx')}catch{}
  motion(preference==='on'||(!reduced.matches&&preference!=='off'));
}
useMotionPreference();
reduced.addEventListener('change',()=>motion(!reduced.matches));

animate(document.querySelector('h1'),[{opacity:.42,transform:'translateY(12px)'},{opacity:1,transform:'none'}],560);
animate(document.querySelector('.project:first-child .wordmark'),[{opacity:.32,transform:'translateX(13px)'},{opacity:1,transform:'none'}],700);
if('IntersectionObserver' in window){
  const reveal = new IntersectionObserver(entries=>{
    entries.filter(r=>r.isIntersecting).forEach(r=>{
      reveal.unobserve(r.target);
      animate(r.target,[{opacity:.6,transform:'translateY(15px)'},{opacity:1,transform:'none'}],520);
    });
  },{threshold:.07});
  all('.project+.project, .info').forEach(el=>reveal.observe(el));
}

// Decorative layers never intercept clicks on the project buttons.
const posters=all('.poster');
for(const card of posters){
  const layer=document.createElement('span');
  layer.className='effect';
  layer.setAttribute('aria-hidden','true');
  if(card.classList.contains('layers'))layer.append(document.createElement('i'),document.createElement('i'));
  card.append(layer);
}
if('IntersectionObserver' in window){
  const mobile=new IntersectionObserver(entries=>{
    entries.forEach(({target,isIntersecting})=>{
      if(!isIntersecting||precise.matches||!fx.matches('[aria-pressed=true]'))return;
      target.classList.add('viewing');
      setTimeout(()=>target.classList.remove('viewing'),2000);
      mobile.unobserve(target);
    });
  },{threshold:.72});
  posters.forEach(p=>mobile.observe(p));
}

function opening(replay=false){
  if(root.dataset.fx==='off'||reduced.matches||!Element.prototype.animate){
    root.classList.remove('opening');return;
  }
  const overlay=byId('curtain'),logo=overlay.querySelector('svg'),word=byId('decode');
  if(replay)root.classList.add('opening');
  if(!root.classList.contains('opening'))return;
  clearTimeout(window.openingTimeout);
  root.classList.add('running');
  remember('ee-intro-1','seen');
  const start=logo.getBoundingClientRect(),end=document.querySelector('.monogram svg').getBoundingClientRect();
  const x=end.x+end.width/2-start.x-start.width/2,y=end.y+end.height/2-start.y-start.height/2;
  const flight=logo.animate([{transform:'none'},{transform:'translate('+x+'px,'+y+'px) scale('+end.width/start.width+')'}],
    {duration:540,delay:1260,easing:'cubic-bezier(.72,0,.16,1)',fill:'forwards'});
  const letters='Eeshaan',chars='01+/%#';
  let tick=-11;
  const decode=setInterval(()=>{
    if(tick<0){tick++;return}
    word.textContent=letters.slice(0,tick)+Array.from({length:letters.length-tick},(_,i)=>chars[(i+tick)%chars.length]).join('');
    if(++tick>letters.length)clearInterval(decode);
  },55);
  const controller=new AbortController();
  const opts={signal:controller.signal,capture:true};
  function finish(){
    controller.abort();clearInterval(decode);clearTimeout(stop);
    root.classList.remove('opening','running');flight.cancel();word.textContent=letters;
  }
  const stop=setTimeout(finish,1810);
  overlay.addEventListener('click',finish,opts);
  for(const type of ['keydown','wheel','touchmove','resize','pagehide'])window.addEventListener(type,finish,opts);
  reduced.addEventListener('change',finish,opts);
}
byId('again').onclick=()=>{byId('palette').close();opening(true)};
opening();
