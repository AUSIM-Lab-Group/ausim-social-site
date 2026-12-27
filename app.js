'use strict';
const $ = selector => document.querySelector(selector);
const all = selector => Array.from(document.querySelectorAll(selector));
const query = new URLSearchParams(location.search);
const fmt = n => Number(n).toLocaleString('en-US');
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
const selected = (buttons, current) => buttons.forEach(b => b.setAttribute('aria-pressed', String(b === current)));

try { $('#alert').hidden = sessionStorage.getItem('ausim-note') === 'closed'; } catch {}
$('#dismiss').onclick = () => {
  $('#alert').hidden = true;
  try { sessionStorage.setItem('ausim-note','closed'); } catch {}
};
new ResizeObserver(() => document.documentElement.style.setProperty('--top', ($('header').offsetHeight + 14)+'px')).observe($('header'));
function tasks(open) {
  $('#task-menu').setAttribute('aria-expanded', String(open));
  $('#task-list').hidden = !open;
}
function menu(open) {
  $('#menu').setAttribute('aria-expanded', String(open));
  $('#nav').classList.toggle('open', open);
  if (!open) tasks(false);
}
$('#menu').onclick = () => menu(!$('#nav').classList.contains('open'));
$('#task-menu').onclick = () => tasks($('#task-list').hidden);
document.addEventListener('click', e => {
  if (!e.target.closest('.tasks')) tasks(false);
  if (!e.target.closest('header') || e.target.closest('a')) menu(false);
});
document.addEventListener('focusin', e => {
  if (!e.target.closest('header')) menu(false);
  if (!e.target.closest('.tasks')) tasks(false);
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (!$('#task-list').hidden) { tasks(false); $('#task-menu').focus(); }
  else if ($('#nav').classList.contains('open')) { menu(false); $('#menu').focus(); }
});
all('pre').forEach(pre => {
  const row=document.createElement('div'), copy=document.createElement('button');
  row.className='copy-row'; copy.className='text-action'; copy.textContent='Copy code';
  row.append(copy); pre.after(row);
  copy.onclick = async () => {
    try { await navigator.clipboard.writeText(pre.textContent); copy.textContent='Copied'; }
    catch {
      const range=document.createRange(); range.selectNodeContents(pre);
      const sel=window.getSelection(); sel.removeAllRanges(); sel.addRange(range);
      copy.textContent='Code selected';
    }
    setTimeout(()=>{copy.textContent='Copy code';},2000);
  };
});

function reel() {
  const video=$('video'), play=$('#play'), name=$('#scene-name');
  const buttons=all('.chapters button'), ids=['Street_2','Mall_1','Campus_3'];
  function update() {
    const n=Math.min(2, Math.floor(video.currentTime / 6));
    selected(buttons,buttons[n]); name.textContent=ids[n]; name.href='data.html#'+ids[n];
  }
  function state(){ play.setAttribute('aria-label',video.paused?'Play footage':'Pause footage'); }
  function run(){ video.play().catch(state); }
  video.addEventListener('timeupdate', update);
  video.addEventListener('play',state);
  video.addEventListener('pause',state);
  buttons.forEach((b,i) => { b.onclick=()=>{video.currentTime=i*6+.01; update();}; });
  play.onclick=()=>video.paused?run():video.pause();
  if (!reduce.matches) run();
}

function catalogue() {
  const cards=all('.scene'), filters=all('[data-filter]'), dialog=$('#details');
  function filter(kind) {
    const active=filters.find(b=>b.dataset.filter===kind) || filters[0];
    selected(filters,active);
    let n=0, images=0, size=0;
    cards.forEach(card=>{
      const d=card.dataset;
      card.hidden=active!==filters[0] && d.type!==active.dataset.filter;
      if (!card.hidden) { n++; images+=+d.images; size+=+d.bytes; }
    });
    $('#scene-summary').textContent=n+' scenes · '+fmt(images)+' images · '+(size/1e9).toFixed(2)+' GB';
  }
  filters.forEach(b=>b.onclick=()=>{
    filter(b.dataset.filter);
    try { history.replaceState(null,'','?type='+b.dataset.filter+'#scenes'); } catch {}
  });
  filter(query.get('type'));
  function show(card) {
    const d=card.dataset;
    $('#modal-image').src=card.querySelector('img').src;
    $('#modal-image').alt='Front view in '+card.id;
    $('#modal-name').textContent=card.id;
    $('#modal-sub').textContent='Frame '+d.frame+' · '+d.split+' · '+(d.bytes/1e9).toFixed(2)+' GB';
    $('#modal-stats').replaceChildren();
    for(const [name,value] of Object.entries({'Timestamps':d.frames,'Front images':d.images,'Labeled frames':d.labeled,'2D person boxes':d.flat,'3D person boxes':d.spatial,'Body poses':d.poses})){
      const box=document.createElement('div'), key=document.createElement('dt'), val=document.createElement('dd');
      key.textContent=name; val.textContent=fmt(value); box.append(key,val); $('#modal-stats').append(box);
    }
    const sample=$('#modal-sample');
    sample.hidden=!['Campus_3','Mall_1'].includes(card.id);
    if(!sample.hidden) sample.href='viewer.html?scene='+card.id;
    if (!dialog.open) dialog.showModal();
  }
  cards.forEach(card=>card.onclick=()=>show(card));
  dialog.addEventListener('click',e=>{
    const r=dialog.getBoundingClientRect();
    if (e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) dialog.close();
  });
  const hash=()=> {
    const card=cards.find(c=>c.id===location.hash.slice(1));
    if (card) { if (card.hidden) filter('all'); show(card); }
  };
  window.addEventListener('hashchange',hash);
  dialog.addEventListener('close',()=>{
    if(cards.some(c=>c.id===location.hash.slice(1))){
      try{history.replaceState(null,'',location.pathname+location.search+'#scenes');}catch{}
    }
  });
  hash();
}

function viewer() {
  const samples=window.frameSamples, choices=all('[data-frame]'), fields=all('fieldset input');
  const canvas=$('canvas'), ctx=canvas.getContext('2d');
  let id=query.get('scene')==='Campus_3'?'Campus_3':'Mall_1';
  const enabled=key=>fields.some(c=>c.value===key && c.checked);
  if(query.get('layer')==='cloud') fields.forEach(c=>{c.checked=c.value==='cloud';});
  function draw(){
    const s=samples[id];
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.lineJoin='round';ctx.lineCap='round';
    function line(points,color,width=2) {
      ctx.beginPath();
      points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
      ctx.strokeStyle='#102137b0';ctx.lineWidth=width+1.8;ctx.stroke();
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
    }
    if(enabled('cloud')){
      for(const [u,v,z] of s.points){
        ctx.fillStyle='hsl('+Math.min(215,Math.max(15,15+(z-1)*200/15))+',100%,55%)';
        ctx.fillRect(u-1.6,v-1.6,3.2,3.2);
      }
    }
    if(enabled('cuboids')) s.corners.forEach((p,i)=>{
      const color=s.predicted[i]?'#ff8e48':'#adff69';
      for (const side of [0,4]) line([0,1,2,3,0].map(j=>p[side+j]),color,2.4);
      for (let j=0;j<4;j++) line([p[j],p[j+4]],color,2.4);
    });
    if(enabled('boxes')) s.boxes.forEach(([x,y,w,h])=>line([[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]],'#49eeff',2.6));
    if(enabled('poses')) s.poses.forEach(p=>{
      for(const [i,j] of s.edges) if(p[i][2] && p[j][2]) line([p[i],p[j]],'#ffdf50',2.8);
      for(const [x,y,v] of p) if(v){
        ctx.beginPath();ctx.arc(x,y,2.8,0,2*Math.PI);ctx.fillStyle='#fff';ctx.fill();
      }
    });
    if(enabled('ids')){
      ctx.font='bold 17px Ubuntu, sans-serif';
      const occupied=[];
      [...s.boxes].sort((a,b)=>a[0]-b[0]).forEach(([x,y,w,h,key])=>{
        const label='#'+key, tw=Math.ceil(ctx.measureText(label).width)+10;
        const lx=Math.min(1280-tw,Math.max(0,x+w/2-tw/2));
        let ly=y>30?y-29:y+h+8;
        const step=ly>300?-27:27;
        while(occupied.some(([a,b,c])=>lx<a+c&&lx+tw>a&&Math.abs(ly-b)<26)) ly+=step;
        occupied.push([lx,ly,tw]);
        line([[x+w/2, y>30?y:y+h],[lx+tw/2,ly+12]],'#fff',1.1);
        ctx.fillStyle='#152339ee';ctx.fillRect(lx,ly,tw,24);ctx.fillStyle='#fff';ctx.fillText(label,lx+5,ly+18);
      });
    }
    $('#clear').textContent=fields.some(c=>c.checked)?'Hide overlays':'Restore default layers';
    $('#depth-key').hidden=!enabled('cloud');
    const notes=[];
    if (enabled('cuboids')) notes.push(s.predicted.some(Boolean)?'Green boxes have LiDAR support. Orange boxes mark three predicted states.':'Green boxes have LiDAR support.');
    if (enabled('cloud')) notes.push('Point color shows depth in meters.');
    if(enabled('poses')) notes.push('Yellow lines connect body keypoints.');
    if(enabled('boxes')) notes.push('Cyan outlines show 2D boxes.');
    $('#layer-note').textContent=notes.join(' ');
  }
  function choose(current) {
    id=current.dataset.frame;
    selected(choices,current);
    const s=samples[id], im=$('#sample-img');
    im.src='assets/'+id+'.png'; im.alt=id+' front camera, frame '+s.frame;
    $('#box-total').textContent=s.boxes.length;
    $('#pose-total').textContent=s.poses.length;
    $('#cube-total').textContent=s.corners.length;
    $('#cloud-total').textContent=fmt(s.points.length);
    $('#sample-caption').textContent=id+' · Frame '+s.frame+' · 1280 × 1024';
    $('#sample-link').href='assets/release/samples/'+(id==='Mall_1'?'mall-':'')+'front-lidar.zip';
    draw();
  }
  const expand=$('#expand');
  function zoom(){
    const wide=$('#view').classList.toggle('expanded');
    expand.setAttribute('aria-label',wide?'Collapse frame':'Expand frame');
    document.querySelectorAll('header,footer,.viewer>.filters,.viewer-grid>aside,.viewer>.small,.skip').forEach(e=>{e.inert=wide;});
    expand.focus({preventScroll:true});
  }
  expand.onclick=zoom;
  document.addEventListener('keydown',e=>{if(e.key==='Escape' && $('.expanded')) zoom();});
  fields.forEach(f=>f.onchange=draw);
  choices.forEach(c=>c.onclick=()=>{
    choose(c);
    try { history.replaceState(null,'','?scene='+id); } catch {}
  });
  $('#clear').onclick=()=>{
    const clear=fields.some(c=>c.checked);
    fields.forEach(c=>{c.checked=!clear&&c.defaultChecked;});draw();
  };
  choose(choices.find(c=>c.dataset.frame===id));
}
if($('video')) reel();
if($('#details')) catalogue();
if($('#view')) viewer();
const groupButtons=all('[data-group]');
groupButtons.forEach(b=>b.onclick=()=>{
  selected(groupButtons,b);
  groupButtons.forEach(choice=>{document.getElementById(choice.dataset.group).hidden=choice!==b;});
});
