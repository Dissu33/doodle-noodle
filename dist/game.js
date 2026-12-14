'use strict';
const $=id=>document.getElementById(id);
const icons={
duo:'<circle cx="9" cy="8" r="3.4"/><path d="M2 20v-2a6 5 0 0 1 6-5h2a6 5 0 0 1 6 5v2m0-15a3.4 3.4 0 0 1 0 6m2 3q4 1 4 6"/>',
waves:'<path d="M2 8q2.5 2.5 5 0t5 0 5 0 5 0M2 13q2.5 2.5 5 0t5 0 5 0 5 0M2 18q2.5 2.5 5 0t5 0 5 0 5 0"/>',
help:'<circle cx="12" cy="12" r="9.6"/><path d="M9 9a3 3 0 1 1 4 2.83q-1 .3-1 2M12 17h.01"/>',
mute:'<path d="M3 9h4l5-4v14l-5-4H3Zm13 1 5 5m0-5-5 5"/>',
sound:'<path d="M3 9h4l5-4v14l-5-4H3Zm13-1q4 4 0 8m3-11q7 7 0 14"/>',
undo:'<path d="M4 10h10a6 5 0 0 1 0 10H9M9 5l-5 5 5 5"/>',
redo:'<path d="M20 10H10a6 5 0 0 0 0 10h5m0-15 5 5-5 5"/>',
trash:'<path d="M4 6h16M9 6V3h6v3M6 6l1 14q5 1 10 0l1-14m-8 4v7m4-7v7"/>',
shuffle:'<path d="M3 6h2c7 0 6 12 13 12h3l-3-3m3 3-3 3M3 18h2q3 0 5-4m4-5q2-3 4-3h3l-3 3m3-3-3-3"/>',
sparkle:'<path d="M10 4Q9 12 2 13q7 1 8 9 1-8 8-9-7-1-8-9Z" fill="currentColor"/><path d="M19 2v6m-3-3h6M4 3v3M2.5 4.5h3"/>',
pencil:'<path d="M3 21l5-1L21 7q1-4-4-4L4 16Zm11-15 4 4M4 16l4 4"/>',
close:'<path d="M6 6l12 12M18 6 6 18"/>'
};
const icon=k=>'<svg width="22" height="22" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.05" stroke-linejoin="round" stroke-linecap="round">'+icons[k]+'</svg>';
document.querySelectorAll('[data-icon]').forEach(b=>b.insertAdjacentHTML('afterbegin',icon(b.dataset.icon)));
const palette=['#254749','#ef5d58','#ff923c','#f5be21','#49b370','#388fdc','#9565cd','#f07faf'];
const labels=['Ink','Coral','Orange','Sunshine','Leaf','Blue','Purple','Pink'];
const widths=[3,6,11,18];
const shapes=[
'M-104 25C-76 18-36-38 5-36C57-34 23 40-3 19C-27-3 60-48 104 9',
'M-92 29Q-116-23-60-19Q-23-88 19-27Q93-53 83 19',
'M-70-38C-83 25-20 55 5-8S61-20 77 36',
'M-87 18Q-63-58-29 0T32-4T94 16',
'M-56 36Q-85-71-20-46Q16-32 0-6Q78-55 69 41',
'M-99-21Q-56-22-34 25T32 12Q64-35 95-16',
'M-65 45C-74-31 13-74 43-28C76 19-2 38-7 6Q-10-19 15-9',
'M-83 12L-63-40Q-58-47-52-39L-25-10Q5-25 30-10L57-39Q63-44 66-36L79 19',
'M-93-14Q-46 58 2 24T86-8',
'M-72 34Q-65-42-24-36Q12-29-6 2C-23 40 20 44 33 7Q57-58 84-18',
'M-89 23Q-98-30-48-19L-36-46L-11-17Q43-24 70 24',
'M-70-8C-47-60 17-48 7-2Q-4 34-34 17Q-53-1-15-12T77 21',
'M-81 32Q-34 14-36-20Q-32-50-6-25Q18 12 35-17T86-8',
'M-74 24Q-66-30 0-31T72 22',
'M-85 27C-49 26-37-15-6-20Q33-25 33 13Q35 45 78 16',
'M-83-20Q-42 20 2-3Q54-40 80 19'
];
let seed=0,strokes=[],redo=[],brush=1,color=0,active=null,stage='solo',first=null,pondMode=false;
let album=[],nextSeed=0;
try{album=JSON.parse(localStorage.getItem('pond-v1')||'[]');if(!Array.isArray(album))album=[];nextSeed=Number(localStorage.getItem('next-shape'))||0}catch{}
seed=nextSeed%shapes.length;
const pop=$('popup'),ink=$('ink'),drawer=$('drawing');
let toastTimeout;
function toast(msg){$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(toastTimeout);toastTimeout=setTimeout(()=>$('toast').hidden=true,2600)}
function tapButton(label,fn,primary=false){
 let b=document.createElement('button');b.textContent=label;if(primary)b.className='primary';b.onclick=()=>{pop.close();fn()};return b;
}
function modal(heading,text,buttons,extra=null,canClose=true){
 pop.replaceChildren();pop.className=extra?'wide':'';
 if(canClose){const close=tapButton('',()=>{});close.className='circle close';close.innerHTML=icon('close');close.ariaLabel='Close';pop.append(close)}
 else pop.oncancel=e=>e.preventDefault();
 if(canClose)pop.oncancel=null;
 if(!extra){let frog=new Image();frog.src='frog.svg';frog.alt='';pop.append(frog)}
 if(heading==='How to play'&&location.protocol!=='file:'){let link=document.createElement('a');link.textContent='Download offline game';link.download='Doodle-Pond.html';link.href='./Doodle-Pond.html';link.className='offline';pop.append(link)}
 let h=document.createElement('h2');h.textContent=heading;pop.append(h);pop.setAttribute('aria-label',heading);
 if(text){let p=document.createElement('p');p.textContent=text;pop.append(p)}
 if(extra){pop.append(extra);musicalReplay(extra,extra.art)}
 let actions=document.createElement('div');actions.className='actions';buttons.forEach(x=>actions.append(tapButton(...x)));pop.append(actions);pop.showModal();
}
function select(){
 [...$('colors').children].forEach((b,i)=>b.setAttribute('aria-pressed',i===color));
 $('eraser').setAttribute('aria-pressed',color===-1);
 [...$('sizes').children].forEach((b,i)=>b.setAttribute('aria-pressed',i===brush));
 $('size').firstChild.style.cssText='width:'+widths[brush]+'px;height:'+widths[brush]+'px';
 $('cursor').style.background=color<0?'#fff':palette[color];
}
palette.forEach((hex,i)=>{
 const b=document.createElement('button');b.title=labels[i];b.ariaLabel=labels[i];
 b.innerHTML='<svg viewBox="0 0 36 79" aria-hidden="true" fill="'+hex+'"><path d="M5 76V26L13 6Q18-3 23 6L31 26V76Z" stroke="#142c3228" stroke-width="1.7"/><path d="M6 26 13 8Q16 11 23 8L30 26Z" fill="#fff" opacity=".14"/><path d="M5 26Q17 22 31 26V79H5Z"/><path d="M5 27Q17 23 31 27V33Q18 30 5 33Z" fill="#242427" opacity=".27"/><path d="M6 36Q18 33 30 36V72H6Z" fill="#fff" opacity=".24"/><path d="M6 39Q18 36 30 39" stroke="#201e1c" opacity=".36" stroke-width="2"/><path d="M24 13 30 26V77H24Z" fill="#271818" opacity=".11"/><path d="M10 26 16 8M10 34V77" fill="none" stroke="#fff" stroke-linecap="round" stroke-width="3" opacity=".32"/><ellipse cx="18" cy="57" rx="5" ry="11" fill="#302820" opacity=".26"/></svg>';
 b.onclick=()=>{color=i;select();tone(392+i*45,.12)};$('colors').append(b)
});
widths.forEach((w,i)=>{let b=document.createElement('button');b.ariaLabel=['Fine','Regular','Thick','Extra thick'][i];b.innerHTML='<i style="width:'+w+'px;height:'+w+'px"></i>';b.onclick=()=>{brush=i;select();closeSizes()};$('sizes').append(b)});
function closeSizes(){$('sizes').hidden=true;$('size').setAttribute('aria-expanded',false)}
$('size').onclick=()=>{$('sizes').hidden=!$('sizes').hidden;$('size').setAttribute('aria-expanded',!$('sizes').hidden)};
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#sizes,#size'))closeSizes()});
$('eraser').onclick=()=>{color=color<0?0:-1;select()};
select();
let ac,enabled=false,timer;
function tone(f,d=.33,gain=.045,delay=0){
 if(!enabled)return;
 const o=ac.createOscillator(),v=ac.createGain(),t=ac.currentTime+delay;o.frequency.value=f;
 v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(gain,t+.02);v.gain.exponentialRampToValueAtTime(.0001,t+d);
 o.connect(v).connect(ac.destination);o.start(t);o.stop(t+d+.02)
}
function chime(){[392,493.88,587.33,783.99].forEach((n,i)=>tone(n,1,.05,i*.1))}
$('sound').onclick=()=>{
 try{ac??=new (window.AudioContext||window.webkitAudioContext)();ac.resume()}catch{toast('Audio unavailable on this browser.');return}
 enabled=!enabled;$('sound').innerHTML=icon(enabled?'sound':'mute');$('sound').title=$('sound').ariaLabel=enabled?'Mute sound':'Turn sound on';
 if(enabled){if(!pop.open)chime();let i=0;timer=setInterval(()=>{if(!document.hidden&&!pop.open){tone([196,293.66,329.63,440,392,246.94,293.66,220][i++%8],3,.021);if(i%4===0)tone(146.83,5,.019)}},1800)}
 else{clearInterval(timer);ac.suspend()}
};
function board(w,h){let c=document.createElement('canvas');c.width=w;c.height=h;return c}
const layer=board(1,1);
let dims=null,ratio=1;
function resize(){
 const w=drawer.clientWidth,h=drawer.clientHeight;if(!w||!h)return;
 ratio=Math.min(window.devicePixelRatio||1,2.5);
 ink.width=layer.width=Math.round(w*ratio);ink.height=layer.height=Math.round(h*ratio);
 if(!dims||(!strokes.length&&!redo.length))dims=[w,h];
 else {
   const orig=dims.slice(0,2),sk=dims[2]||Math.min(orig[0]/525,orig[1]/220);
   const bounds=dims[3]||orig;
   const k=Math.min(w/bounds[0],h/bounds[1]);
   dims=[w/k,h/k,sk,bounds]
 }
 drawAll()
}
function space(c,d){let x=c.getContext('2d');x.resetTransform();x.clearRect(0,0,c.width,c.height);x.translate(c.width/2,c.height/2);let s=Math.min(c.width/d[0],c.height/d[1]);x.scale(s,s);x.lineCap=x.lineJoin='round';return x}
function starter(x,d,id){
 x.save();const k=d[2]||Math.min(d[0]/525,d[1]/220);x.scale(k,k);x.lineWidth=5.7;x.strokeStyle=palette[0];x.stroke(new Path2D(shapes[id]));x.restore()
}
function drawStroke(x,{p,w,c}){
 x.globalCompositeOperation=c===-1?'destination-out':'source-over';x.lineWidth=w;x.strokeStyle=palette[c]||'#000';
 x.beginPath();x.moveTo(p[0],p[1]);if(p.length===2)x.lineTo(p[0]+.01,p[1]+.01);
 for(let i=2;i<p.length-2;i+=2)x.quadraticCurveTo(p[i],p[i+1],(p[i]+p[i+2])/2,(p[i+1]+p[i+3])/2);
 x.lineTo(p[p.length-2],p[p.length-1]);x.stroke();x.globalCompositeOperation='source-over'
}
function paintBase(c,d,id,overlay){let x=space(c,d);starter(x,d,id);x.resetTransform();x.drawImage(overlay,0,0)}
function drawAll(){
 if(!dims)return;
 const x=space(layer,dims);strokes.forEach(s=>drawStroke(x,s));if(active)drawStroke(x,active);
 paintBase(ink,dims,seed,layer);
 $('undo').disabled=!strokes.length;$('redo').disabled=!redo.length;$('clear').disabled=!strokes.length
}
function point(e){
 const r=ink.getBoundingClientRect(),s=Math.min(r.width/dims[0],r.height/dims[1]);
 return [Math.round((e.clientX-r.left-r.width/2)*10/s)/10,Math.round((e.clientY-r.top-r.height/2)*10/s)/10]
}
function penWidth(){return (color<0?widths[brush]*2.7:widths[brush])*Math.min(1.25,Math.max(.75,dims[0]/600))}
ink.onpointerdown=e=>{
 if(active||e.button!==0||!dims)return;
 if(color===-1&&!strokes.length){toast('The starting line stays. Try a crayon!');return}
 ink.setPointerCapture(e.pointerId);active={id:e.pointerId,c:color,w:penWidth(),p:point(e)};redo=[];drawAll()
};
ink.onpointermove=e=>{
 if(e.pointerType==='mouse'&&dims){
   const r=ink.getBoundingClientRect(),cursor=$('cursor');cursor.hidden=false;cursor.style.left=(e.clientX-r.left)+'px';cursor.style.top=(e.clientY-r.top)+'px';cursor.style.width=cursor.style.height=penWidth()*Math.min(r.width/dims[0],r.height/dims[1])+'px';ink.style.cursor='none';
 }
 if(active?.id!==e.pointerId)return;
 let [x,y]=point(e),p=active.p;
 if(Math.abs(x-p.at(-2))+Math.abs(y-p.at(-1))<.6)return;p.push(x,y);drawAll()
};
ink.onpointerleave=()=>$('cursor').hidden=true;
ink.onlostpointercapture=e=>{
 if(active?.id!==e.pointerId)return;
 delete active.id;if(dims[3])dims[3]=dims.slice(0,2);strokes.push(active);active=null;drawAll()
};
$('undo').onclick=()=>{if(strokes.length)redo.push(strokes.pop());drawAll()};
$('redo').onclick=()=>{if(redo.length)strokes.push(redo.pop());drawAll()};
document.addEventListener('keydown',e=>{
 if(pop.open||pondMode||active)return;
 if(e.key==='Escape')closeSizes();
 if(e.ctrlKey||e.metaKey){
 const k=e.key.toLowerCase();if(k==='z'||k==='y'){e.preventDefault();$(k==='y'||e.shiftKey?'redo':'undo').click()}
 }
});
function fresh(change=false){
 if(change){seed=(seed+1)%shapes.length;tone(523,.3)}
 active=null;strokes=[];redo=[];dims=null;color=0;brush=1;select();resize();
 if(!matchMedia('(prefers-reduced-motion:reduce)').matches)ink.animate([{opacity:0,transform:'scale(.89)'},{opacity:1,transform:'scale(1)'}],{duration:330})
}
function check(fn){
 if(strokes.length)modal('Start fresh?','Your current drawing will be cleared.',[['Keep drawing',()=>{}],['Start fresh',fn,true]]);
 else fn()
}
$('clear').onclick=()=>check(()=>fresh());
$('shuffle').onclick=()=>check(()=>fresh(true));
new ResizeObserver(resize).observe(drawer);resize();
function capture(){
 return {seed,d:dims.slice(),strokes:strokes.slice()}
}
function render(a,max=940){
 const s=max/Math.max(a.d[0],a.d[1]),c=board(Math.round(a.d[0]*s),Math.round(a.d[1]*s)),l=board(c.width,c.height);
 const x=space(l,a.d);a.strokes.forEach(b=>drawStroke(x,b));paintBase(c,a.d,a.seed,l);return c
}
function cutout(a){
 const c=render(a,600),x=c.getContext('2d'),pixels=x.getImageData(0,0,c.width,c.height).data;
 let left=c.width,top=c.height,right=0,bottom=0;
 for(let i=3;i<pixels.length;i+=4)if(pixels[i]>30){const n=(i-3)/4,px=n%c.width,py=Math.floor(n/c.width);left=Math.min(px,left);top=Math.min(py,top);right=Math.max(px,right);bottom=Math.max(py,bottom)}
 let w=right-left+1,h=bottom-top+1;
 const sticker=board(400,400),ctx=sticker.getContext('2d'),s=352/Math.max(w,h);
 ctx.translate(200-w*s/2,200-h*s/2);
 const stamp=(dx,dy)=>ctx.drawImage(c,left,top,w,h,dx,dy,w*s,h*s);
 for(let r of [6,12])for(let i=0;i<32;i++)stamp(Math.cos(i*Math.PI/16)*r,Math.sin(i*Math.PI/16)*r);
 ctx.globalCompositeOperation='source-in';ctx.fillStyle='#fffef4';ctx.fillRect(-200,-200,800,800);ctx.globalCompositeOperation='source-over';stamp(0,0);
 return sticker
}
function download(list){
 const c=board(list.length*840,890),x=c.getContext('2d');x.fillStyle='#b8ebe0';x.fillRect(0,0,c.width,c.height);
 x.textAlign='center';x.fillStyle='#194946';x.font='bold 68px Caveat';x.fillText('Doodle Pond',c.width/2,92);
 list.forEach((a,i)=>{
 const left=840*i+28;x.fillStyle='#fffdf2';x.beginPath();x.roundRect(left,132,784,704,38);x.fill();
 const pic=render(a,1400),k=Math.min(728/pic.width,653/pic.height);
 x.drawImage(pic,left+(784-k*pic.width)/2,132+(704-k*pic.height)/2,pic.width*k,pic.height*k)
 });
 const link=document.createElement('a');link.download='doodle-pond.png';link.href=c.toDataURL();link.click()
}
function pictures(list){
 const area=document.createElement('div');area.className='pictures';
 list.forEach((a,i)=>{let frame=document.createElement('div');if(list.length>1)frame.textContent='Player '+(i+1);frame.append(render(a));area.append(frame)});area.art=list;return area
}
function save(){
 try{localStorage.setItem('pond-v1',JSON.stringify(album));localStorage.setItem('next-shape',String(seed))}
 catch{toast('Storage is full or unavailable. New doodles may only last this visit.')}
}
function update(){
 $('prompt').textContent=stage==='solo'?'Finish the squiggle':stage==='first'?'Player 1, draw!':'Player 2, draw!';
 $('hint').textContent=stage==='solo'?'Turn this line into anything you like.':'Keep it secret until you both finish.';
 $('float').lastElementChild.textContent=stage==='solo'?'Let it float':stage==='first'?'Pass it on':'Reveal both';
 $('shuffle').hidden=stage==='second';
 $('friends').lastElementChild.textContent=stage==='solo'?'Play together':'End round';
 $('friends').ariaLabel=$('friends').lastElementChild.textContent;
 $('pond').hidden=stage!=='solo'||pondMode;$('friends').hidden=pondMode
}
function launch(list){
 const run=()=>{
 for(const a of list){a.id=Date.now()+Math.random();album.unshift(a)}
 album=album.slice(0,12);first=null;stage='solo';fresh(true);save();openPond(list.length);chime()
 };
 if(album.length+list.length>12)modal('Your pond is full','The pond holds 12 drawings. Replace the oldest '+(list.length===1?'one':'drawings')+'?', [['Go back',()=>{}],['Replace',run,true]]);
 else run()
}
$('float').onclick=()=>{
 if(!strokes.some(s=>s.c>=0)||!layer.getContext('2d').getImageData(0,0,layer.width,layer.height).data.some((v,i)=>i%4===3&&v>30)){
 toast('Add a little drawing to the line first.');return
 }
 const a=capture();
 if(stage==='first'){
 first=a;stage='second';fresh();update();chime();
 modal('Pass it on!','Player 2 gets the same squiggle. No peeking at the first drawing.',[['I’m player 2',()=>{},true]],null,false)
 }else if(stage==='second'){
 chime();const pair=[first,a];modal('One line, two ideas','',[['Save picture',()=>{download(pair);pop.showModal()}],['Float both',()=>launch(pair),true]],pictures(pair))
 }else launch([a])
};
$('friends').onclick=()=>{
 if(stage==='solo'){
 modal('Two players, one line','Use one device. Draw in secret, then pass it to a friend. You’ll see both versions side by side.'+(strokes.length?' Starting a round clears this sketch.':''),[['Cancel',()=>{}],['Start round',()=>{stage='first';fresh();update()},true]])
 }else modal('End this round?','Both players’ unfinished drawings will be cleared.',[['Keep playing',()=>{}],['End round',()=>{stage='solo';first=null;fresh(true);update()},true]])
};
$('help').onclick=()=>modal('How to play',pondMode?'Move a doodle with your finger or mouse. Tap it to play its melody, save a picture or remove it. Your pond keeps up to 12 doodles in this browser. Tap the water to make ripples.':'Use a crayon to turn the starting line into something new. Pick a dot to change the thickness. The eraser leaves the starting line in place. '+(stage==='solo'?'Choose “Let it float” to add your drawing to this browser’s pond. Or play together on the same device.':'Pass the device after the first drawing. Player 2 finishes the same line, then reveals both pictures.'),[['Got it',()=>{},true]]);
function musicalReplay(area,list){
 const play=document.createElement('button');
 play.className='listen';
 play.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2.1" stroke-linecap="round"><path d="M7 17V6l13-3v12M7 10l13-3"/><ellipse cx="4.5" cy="18" rx="3" ry="2.5"/><ellipse cx="17" cy="16" rx="3" ry="2.5"/></svg> Play melody';
 area.after(play);
 let animation,stop=false;
 const seq=list.map((a,i)=>{
  const c=area.querySelectorAll('canvas')[i],l=board(c.width,c.height);
  return {a,c,l,count:a.strokes.reduce((n,s)=>n+s.p.length/2,0)}
 });
 const duration=Math.max(2600,Math.min(11000,Math.max(...seq.map(v=>v.count))*14));
 const notes=[261.63,293.66,329.63,392,440,523.25,587.33,659.25,783.99,880];
 function frame(data,q,index,beat){
  const {a,c,l,count}=data,ctx=space(l,a.d);
  let n=Math.ceil(count*q),head;
  for(const s of a.strokes){
    if(n<=0)break;
    const part=s.p.length<=n*2?s:{...s,p:s.p.slice(0,2*n)};
    drawStroke(ctx,part);head=part;n-=s.p.length/2
  }
  paintBase(c,a.d,a.seed,l);
  if(!head||q===1)return;
  const px=head.p.at(-2),py=head.p.at(-1),x=c.getContext('2d'),scale=Math.min(c.width/a.d[0],c.height/a.d[1]);
  x.beginPath();x.arc(c.width/2+px*scale,c.height/2+py*scale,Math.max(9,c.width*.018),0,Math.PI*2);x.fillStyle=palette[head.c]||'#fff';x.fill();x.strokeStyle='#fff';x.lineWidth=4;x.stroke();
  if(beat&&head.c!==-1){
   const note=Math.max(0,Math.min(9,Math.round(7*(.5-py/a.d[1]))+head.c%3));
   tone(notes[note]*(index?.5:1),.92,.042)
  }
 }
 const old=play.innerHTML;
 function end(){cancelAnimationFrame(animation);stop=true;seq.forEach((d,i)=>frame(d,1,i,false));play.innerHTML=old;play.classList.remove('playing')}
 play.onclick=()=>{
  if(play.classList.contains('playing')){end();return}
  if(!enabled)$('sound').click();
  stop=false;play.textContent='Stop replay';play.classList.add('playing');
  let start=performance.now(),previous=-1;
  function animate(t){
   if(stop||!play.isConnected||!pop.open)return;
   let q=Math.min(1,Math.max(0,(t-start)/duration)),step=Math.floor(q*duration/260);
   if(q>=1){end();return}
   seq.forEach((d,i)=>frame(d,q,i,previous!==step));previous=step;animation=requestAnimationFrame(animate)
  }
  animation=requestAnimationFrame(animate)
 }
}

function inspect(a){
 modal('Your doodle','',[['Remove',()=>modal('Remove doodle?','This will remove it from this device.',[['Keep it',()=>{}],['Remove',()=>{album=album.filter(v=>v!==a);save();openPond()},true]])],['Save picture',()=>download([a]),true]],pictures([a]))
}
function ripple(x,y){
 const el=document.createElement('div');el.className='ripple';el.style.left=x+'px';el.style.top=y+'px';$('water').append(el);setTimeout(()=>el.remove(),1500)
}
let z=0;
function openPond(newCount=0){
 pondMode=true;$('desk').hidden=true;$('view').hidden=$('pool').hidden=false;update();
 $('pool').replaceChildren();$('empty').hidden=!!album.length;
 $('again').lastChild.textContent=strokes.length?'Keep drawing':album.length?'Draw again':'Start drawing';
 document.querySelector('.tip').hidden=!album.length;
 const n=album.length,small=innerWidth<720,cols=Math.min(n,small?(n>8?3:2):4),rows=Math.ceil(n/cols);
 let positions=[];
 for(let i=0;i<n;i++){
 let r=Math.floor(i/cols),m=Math.min(cols,n-r*cols);
 let x=.5+(i%cols-(m-1)/2)*(small?.303:.187),y=.47+(r-(rows-1)/2)*Math.min(.247,.61/rows);
 positions.push({x,y})
 }
 positions.sort((a,b)=>Math.hypot(a.x-.5,a.y-.47)-Math.hypot(b.x-.5,b.y-.47));
 album.forEach((a,i)=>{
 let el=document.createElement('button');el.className='sticker';el.ariaLabel='Open doodle '+(i+1);
 let pos=positions[i];el.style.left=100*pos.x+'%';el.style.top=100*pos.y+'%';el.style.setProperty('--delay',-i*.8+'s');
 if(n>=5)el.style.width='min('+(small?'25vw':'15vw')+','+(55/rows)+'dvh)';
 el.append(cutout(a));$('pool').append(el);
 if(i<newCount&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
 el.animate([{scale:'2.5',opacity:0},{offset:.66,scale:'.87',opacity:1},{scale:'1'}],{duration:670,easing:'ease-out'});
 setTimeout(()=>ripple(pos.x*innerWidth,pos.y*innerHeight),430)
 }
 let drag;
 el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,el.offsetLeft,el.offsetTop];el.style.zIndex=++z;el.firstChild.style.animationPlayState='paused'};
 el.onpointermove=e=>{
 if(!drag)return;
 let dx=e.clientX-drag[0],dy=e.clientY-drag[1];
 if(Math.hypot(dx,dy)>5)drag[4]=true;
 if(drag[4]){
 const pad=el.offsetWidth*.4;
 el.style.left=Math.max(pad,Math.min(innerWidth-pad,drag[2]+dx))+'px';
 el.style.top=Math.max(70+pad,Math.min(innerHeight-95-pad,drag[3]+dy))+'px'
 }
 };
 el.onlostpointercapture=()=>{if(drag?.[4]){ripple(el.offsetLeft,el.offsetTop+el.offsetHeight*.3);tone(660,.55)}el.firstChild.style.animationPlayState='';drag=null};
 el.onclick=e=>{if(!e.detail||!moved)inspect(a)};
 let moved=false;el.onpointerup=()=>{moved=!!drag?.[4]}
 })
}
$('pond').onclick=()=>openPond();
$('again').onclick=()=>{
 pondMode=false;$('view').hidden=$('pool').hidden=true;$('desk').hidden=false;
 $('pool').replaceChildren();update();resize();tone(523)
};
let resizeTimer;window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(pondMode)openPond()},120)});
document.addEventListener('pointerdown',e=>{
 if(['pool','water'].includes(e.target.id)||e.target===document.body||e.target===$('desk')){
 ripple(e.clientX,e.clientY);tone([392,440,523,587,659,784][Math.floor(Math.random()*6)],.8)
 }
});
for(let i=0;i<39;i++){
 const g=document.createElement('div');g.className='glint';let d=5+Math.random()*14;
 g.style.cssText='width:'+d+'px;height:'+d*1.3+'px;top:'+Math.random()*100+'%;left:'+Math.random()*100+'%;animation-delay:-'+Math.random()*6+'s;animation-duration:'+(3+Math.random()*4)+'s';$('water').append(g)
}
