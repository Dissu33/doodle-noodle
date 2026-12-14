(()=>{
const globe='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M2 12h20M12 2Q4 12 12 22M12 2Q20 12 12 22"/></svg>';
const online=document.createElement('button');
online.id='online';online.ariaLabel='Online room';online.innerHTML=globe+'<span>Online room</span>';
$('friends').before(online);
const stageRoot=document.createElement('section');
stageRoot.id='room';stageRoot.hidden=true;
document.body.append(stageRoot);
stageRoot.innerHTML=`
 <div id="roomBar">
  <button id="codeButton" title="Copy room code"><span id="roomKey"></span><svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M5 16H3V3H16V5"/></svg></button>
  <button id="invite">Copy invite</button>
  <button id="exit">Leave</button>
 </div>
 <div id="arena">
  <div id="playarea">
   <div class="tape"></div>
   <div id="welcome">
    <img src="frog.svg" alt="">
    <h2 id="welcomeTitle">Draw &amp; guess</h2>
    <p id="welcomeText"></p>
    <div id="rankings"></div>
    <div id="levels"></div>
    <div id="points">Guess the word for 50–100 points. The artist gets 30 per correct guess.</div>
    <button id="startMatch" class="primary">Start game</button>
   </div>
   <div id="match" hidden>
    <div class="matchHead"><span id="turn"></span><b id="countdown"></b></div>
    <div id="timeline"><i></i></div>
    <div id="clue" aria-live="polite" aria-atomic="true"></div>
    <div id="boardSpace"><canvas width="1200" height="750" id="shared" aria-label="Live drawing"></canvas></div>
    <div id="artTools"></div>
    <div id="roundTip"></div>
   </div>
  </div>
  <aside>
   <div class="sideHead"><strong id="playerCount">Players</strong><span id="difficulty"></span></div>
   <div id="roster"></div>
   <div id="chatHead">Room chat <span id="network" role="status"></span></div>
   <div id="log" role="log" aria-label="Room chat messages"></div>
   <form id="talk"><input id="words" maxlength="160" autocomplete="off" placeholder="Message the group" aria-label="Message or guess"><button id="send" type="submit">Send</button></form>
  </aside>
 </div>`;
const levels=[['easy','Easy',90],['medium','Medium',60],['hard','Hard',40]];
const canvas=$('shared'),ctx=canvas.getContext('2d');
let state=null,auth=null,epoch=0,serial=-1,version=-1,chat=[],quiet=new Set(),inFlight=false,clockDelta=0;
let lines=[],pen=null,changed=0,synced=0,lastDraw=0,sequence=[],nextPoll=0,levelChoice='easy';
let paintColor=0,paintWidth=6,prevFrame='',lastStatus='',afterToast;
const escKey='doodle-session';
const local=(k,value)=>{try{if(value===undefined)return localStorage.getItem(k);localStorage.setItem(k,value)}catch{}};
function note(text){
 const target=pop.open?$('formError'):null;
 if(target)target.textContent=text;
 else{toast(text);$('toast').style.zIndex='15'}
}
function make(tag,txt='',cls=''){
 const e=document.createElement(tag);e.textContent=txt;if(cls)e.className=cls;return e
}
function button(txt,fn,cls=''){
 const b=make('button',txt,cls);b.type='button';b.onclick=fn;return b
}
function inviteCode(){return new URL(location.href).searchParams.get('room')?.toUpperCase().slice(0,6)||''}
function setURL(code=''){
 const u=new URL(location.href);
 if(code)u.searchParams.set('room',code);else u.searchParams.delete('room');
 history.replaceState(null,'',u)
}
async function api(body){
 const reply=await fetch('/api/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(8500)});
 let data;try{data=await reply.json()}catch{throw new Error('Online play needs the multiplayer server.')}
 if(!reply.ok)throw Object.assign(new Error(data.error||'Please try again.'),{status:reply.status});
 return data
}
function showEntry(code=''){
 if(location.protocol==='file:'){note('Open the hosted game for online play.');return}
 pop.className='entry';pop.oncancel=null;pop.setAttribute('aria-label','Online room');
 pop.innerHTML=`<button class="circle close" aria-label="Close">${icon('close')}</button>
 <img src="frog.svg" alt=""><h2>Draw &amp; guess</h2>
 <p>Take turns drawing a secret word. Your friends guess in the room chat.</p>
 <form id="entryForm">
 <label for="nick">Your nickname</label><input maxlength="18" id="nick" autocomplete="nickname" placeholder="e.g. Dissu" required>
 <div class="tabs"><button type="button" id="makeRoom">Create room</button><button type="button" id="enterRoom">Join room</button></div>
 <div id="entryLevels"></div>
 <input id="joinCode" maxlength="6" autocomplete="off" placeholder="Room code" aria-label="Room code">
 <div id="formError" role="alert"></div>
 <button id="goOnline" type="submit" class="primary">Create room</button></form>
 <p class="privacy">2–8 players · Share your code with friends only.</p>`;
 let joining=!!code;
 $('nick').value=local('pond-nick')||'';$('joinCode').value=code;
 const tabs=j=>{
  joining=j;$('formError').textContent='';
  $('joinCode').hidden=!j;$('joinCode').required=j;$('entryLevels').hidden=j;
  $('goOnline').textContent=j?'Join game':'Create game';
  $('makeRoom').setAttribute('aria-pressed',!j);$('enterRoom').setAttribute('aria-pressed',j);
 };
 const options=()=>levelOptions($('entryLevels'),levelChoice,v=>{levelChoice=v;options()});
 $('makeRoom').onclick=()=>tabs(false);$('enterRoom').onclick=()=>tabs(true);tabs(joining);options();
 pop.querySelector('.close').onclick=()=>pop.close();
 $('entryForm').onsubmit=async e=>{
  e.preventDefault();if($('goOnline').disabled)return;
  const nickname=$('nick').value.trim(),join=$('joinCode').value.trim().toUpperCase();
  if(!nickname){note('Enter your nickname.');return}
  const form=e.currentTarget;
  $('goOnline').disabled=true;$('formError').textContent='Connecting…';
  try{
   const data=await api({action:joining?'join':'create',name:nickname,level:levelChoice,code:join});
   if(!pop.open||!form.isConnected){api({action:'leave',code:data.code,token:data.token}).catch(()=>{});return}
   local('pond-nick',nickname);pop.close();enter(data)
  }catch(err){if(form.isConnected){note(err.status?err.message:'Can’t reach the game server. Try again.');$('goOnline').disabled=false}}
 };
 pop.showModal();$('nick').focus()
}
function levelOptions(box,current,select){
 box.replaceChildren();
 for(const [v,title,sec] of levels){
  let b=button(title,()=>select?.(v));b.append(make('small',sec+' seconds'));
  b.disabled=!select;b.setAttribute('aria-pressed',current===v);box.append(b)
 }
}
online.onclick=()=>showEntry(inviteCode());
const oldHelp=$('help').onclick;
$('help').onclick=()=>{
 if(!state)return oldHelp();
 modal('Draw & guess','The host chooses the level. Each player draws once per round for three rounds. Scores carry over. Guess the exact word in chat to earn 50–100 points based on time left. The artist gets 30 points per correct guess. Blanks fill in over time. Harder levels reveal a smaller share of the word. Tap a player to mute them on your device. Keep personal details out of chat.',[['Got it',()=>{},true]])
};
async function copy(text,what){
 try{await navigator.clipboard.writeText(text);note(what+' copied.')}
 catch{modal('Share with friends','Room code · '+state.code,[['Done',()=>{},true]]);let field=document.createElement('input');field.readOnly=true;field.value=text;pop.querySelector('.actions').before(field);field.select()}
}
$('codeButton').onclick=()=>copy(state.code,'Code');
$('invite').onclick=()=>copy(location.href,'Invite link');
$('exit').onclick=()=>modal('Leave this room?','Your score will be removed when you leave.',[['Stay',()=>{}],['Leave room',()=>{const saved=auth;exitRoom();api({...saved,action:'leave'}).catch(()=>{})},true]]);
function enter(data){
 epoch++;auth={token:data.token,code:data.code};state=null;version=serial=-1;quiet=new Set();sequence=[];chat=[];inFlight=false;
 prevFrame='';lastStatus='';nextPoll=0;
 try{sessionStorage.setItem(escKey,JSON.stringify(auth))}catch{}
 setURL(data.code);stageRoot.hidden=false;document.body.classList.add('inRoom');
 $('roomKey').textContent=data.code;$('words').value='';$('log').replaceChildren();
 receive(data);nextPoll=Date.now()+450
}
function exitRoom(reason){
 epoch++;auth=null;state=null;sequence=[];pen=null;lines=[];inFlight=false;
 try{sessionStorage.removeItem(escKey)}catch{}
 setURL();stageRoot.hidden=true;document.body.classList.remove('inRoom');
 if(pop.open)pop.close();if(reason)note(reason)
}
function queue(action,fields={}){
 if(!state)return;
 sequence.push({action,round:state.round,...fields});pump()
}
function paint(){
 ctx.resetTransform();ctx.clearRect(0,0,canvas.width,canvas.height);ctx.scale(1.5,1.5);
 ctx.lineCap=ctx.lineJoin='round';lines.forEach(s=>drawStroke(ctx,s));
 if(pen)drawStroke(ctx,pen.line);
 $('rewind').disabled=$('wipe').disabled=!lines.length
}
function canPaint(){return state?.phase==='playing'&&state.me===state.artist&&state.end>Date.now()+clockDelta}
function xy(e){
 const box=canvas.getBoundingClientRect();
 return [Math.max(0,Math.min(800,Math.round((e.clientX-box.left)*800/box.width))),Math.max(0,Math.min(500,Math.round((e.clientY-box.top)*500/box.height)))]
}
function dirty(){changed++;paint()}
function initTools(){
 const tools=$('artTools');
 palette.forEach((color,i)=>{
  let b=button('',()=>{paintColor=i;reflectBrush()},'swatch');b.style.background=color;b.ariaLabel=labels[i]+' crayon';b.title=labels[i];tools.append(b)
 });
 const erase=button('',()=>{paintColor=paintColor===-1?0:-1;reflectBrush()},'rubber');
 erase.innerHTML=$('eraser').innerHTML;erase.ariaLabel='Room eraser';erase.title='Eraser';tools.append(erase);
 const size=button('',()=>{paintWidth=widths[(widths.indexOf(paintWidth)+1)%4];reflectBrush()});size.id='roomSize';size.ariaLabel='Brush thickness';size.title='Change thickness';size.append(make('i'));tools.append(size);
 for(let [id,label,k] of [['rewind','Undo last stroke','undo'],['wipe','Clear board','trash']]){
  let b=button('',()=>{if(!canPaint())return;if(id==='wipe')lines=[];else lines.pop();dirty()});b.id=id;b.title=b.ariaLabel=label;b.innerHTML=icon(k);tools.append(b)
 }
 reflectBrush()
}
function reflectBrush(){
 [...$('artTools').children].slice(0,9).forEach((b,i)=>b.setAttribute('aria-pressed',paintColor===(i===8?-1:i)));
 $('roomSize').firstChild.style.width=$('roomSize').firstChild.style.height=paintWidth+'px'
}
initTools();
canvas.onpointerdown=e=>{
 if(!canPaint()||pen||e.button!==0)return;
 const used=lines.reduce((n,l)=>n+l.p.length,0);
 if(used>=20000||lines.length>=250){note('Board full. Undo or clear to keep drawing.');return}
 canvas.setPointerCapture(e.pointerId);
 pen={id:e.pointerId,remaining:20000-used,line:{p:xy(e),w:paintColor<0?Math.max(24,paintWidth*2):paintWidth,c:paintColor}};dirty()
};
canvas.onpointermove=e=>{
 if(e.pointerId!==pen?.id||!canPaint())return;
 const [x,y]=xy(e),p=pen.line.p;
 if(Math.abs(x-p.at(-2))+Math.abs(y-p.at(-1))<3||p.length>=pen.remaining)return;
 p.push(x,y);dirty()
};
canvas.onlostpointercapture=e=>{
 if(pen?.id!==e.pointerId)return;
 lines.push(pen.line);pen=null;dirty();pump()
};
function status(txt){if(lastStatus!==txt){$('network').textContent=txt;lastStatus=txt}}
async function pump(){
 if(!auth||inFlight||!state)return;
 let req=sequence.shift(),revision=changed;
 if(!req&&canPaint()&&changed!==synced&&Date.now()-lastDraw>=275){
  req={action:'draw',round:state.round,lines:pen?[...lines,pen.line]:lines};lastDraw=Date.now()
 }
 if(!req&&Date.now()<nextPoll)return;
 if(!req)req={action:'sync'};
 const mark=epoch;inFlight=true;
 const begin=Date.now();
 try{
  const data=await api({...auth,serial,drawing:version,...req});
  if(mark!==epoch)return;
  if(req.action==='draw')synced=revision;
  receive(data,Math.min(500,(Date.now()-begin)/2));
  nextPoll=Date.now()+(data.phase==='playing'?(data.me===data.artist?750:415):1000)
 }catch(e){
  if(mark!==epoch)return;
  if([403,404].includes(e.status)){exitRoom(e.message);return}
  if(e.status&&e.status<500){
   if(req.action!=='draw'||e.status!==429)note(e.message);
   if(req.action==='chat'&&!$('words').value)$('words').value=req.text;
   if(req.action==='draw'&&e.status!==429){synced=revision;version=-1}
  }else{
   status('Reconnecting…');
   if(req.action==='chat'){note('Message may not have sent.');if(!$('words').value)$('words').value=req.text}
  }
  nextPoll=Date.now()+1200
 }finally{if(mark===epoch)inFlight=false}
}
setInterval(pump,95);
function receive(data,latency=0){
 const before=state;
 state=data;clockDelta=data.now+latency-Date.now();status('Connected');
 const turnChanged=!before||data.round!==before.round;
 if(turnChanged){
  lines=[];pen=null;changed=synced=0;paintColor=0;paintWidth=6;reflectBrush();if(before)tone(523)
 }
 if(data.lines&&(data.me!==data.artist||turnChanged||data.phase!=='playing'||changed===synced)){lines=data.lines;paint()}
 version=data.drawing;
 if(data.messages){chat=data.messages;serial=data.serial;displayChat()}
 const frame=JSON.stringify([data.players,data.host,data.phase,data.level,data.round,data.word]);
 if(frame!==prevFrame){prevFrame=frame;layout()}
 if(before&&data.phase!==before.phase&&['reveal','final'].includes(data.phase))chime();
 clock()
}
function displayChat(){
 const log=$('log'),atBottom=log.scrollHeight-log.clientHeight-log.scrollTop<52;
 log.replaceChildren();
 for(const item of chat){
  if(quiet.has(item.sender))continue;
  const row=make('div','',item.sender?'msg':'notice');
  if(item.sender)row.append(make('strong',item.sender===state.me?'You · ':item.name+' · '));
  row.append(document.createTextNode(item.text));log.append(row)
 }
 if(atBottom||chat.at(-1)?.sender===state.me)log.scrollTop=log.scrollHeight
}
$('talk').onsubmit=e=>{
 e.preventDefault();let text=$('words').value.trim();if(!text||!state)return;
 if(sequence.some(v=>v.action==='chat'))return;
 $('words').value='';queue('chat',{text});$('words').focus()
};
$('startMatch').onclick=()=>queue('start');
function roster(players,host){
 $('playerCount').textContent='Players · '+players.length+'/8';
 const list=$('roster');list.replaceChildren();
 for(const p of players){
  const self=p.id===state.me;
  const row=button('',()=>{
   const opts=[[quiet.has(p.id)?'Unmute':'Mute chat',()=>{if(quiet.has(p.id))quiet.delete(p.id);else quiet.add(p.id);displayChat();layout()},true]];
   if(host)opts.push(['Remove player',()=>queue('kick',{target:p.id})]);
   modal(p.name,'Muting hides their chat messages on this device.',opts)
  },'person');
  row.disabled=self;
  const badge=make('span',p.name[0].toUpperCase(),'initial');badge.style.background=['#f9df8d','#bce9ce','#fbd3c8','#dbd2f9'][p.name.charCodeAt(0)%4];
  let tag=p.name+(self?' (you)':'');
  const label=make('span',tag,'playerName');label.title=tag;
  const role=state.phase==='playing'&&p.id===state.artist?'Drawing':p.won&&state.phase==='playing'?'Solved':p.id===state.host?'Host':'';
  row.append(badge,label,make('small',quiet.has(p.id)?'Muted':role),make('b',String(p.score)));list.append(row)
 }
}
function layout(){
 const s=state,host=s.me===s.host,me=s.players.find(p=>p.id===s.me),artist=s.players.find(p=>p.id===s.artist);
 const ranking=s.players.slice().sort((a,b)=>b.score-a.score);
 const lobby=s.phase==='lobby'||s.phase==='final',final=s.phase==='final';
 roster(ranking,host);
 $('difficulty').textContent=s.level+' · '+s.seconds+'s';
 $('welcome').hidden=!lobby;$('match').hidden=lobby;
 $('words').placeholder=s.phase==='playing'&&!me.won&&s.me!==s.artist?'Guess or chat…':'Message the group…';
 if(lobby){
  $('rankings').replaceChildren();
  const best=ranking.filter(p=>p.score===ranking[0].score);
  $('welcomeTitle').textContent=final?(best.length>1?'It’s a tie!':best[0].name+' wins!'):'Draw & guess';
  $('welcomeText').textContent=final?'Final scores · '+s.level:s.players.length<2?'Share the invite or room code with a friend.':host?'Three rounds · Everyone draws three times.':'Three rounds · Waiting for the host.';
  if(final)for(const p of ranking){let b=make('span',p.name+' · '+p.score);$('rankings').append(b)}
  levelOptions($('levels'),s.level,host?v=>queue('level',{level:v}):null);
  $('startMatch').hidden=!host;$('startMatch').disabled=s.players.length<2;
  $('startMatch').textContent=s.players.length<2?'Waiting for a friend…':final?'Play again':'Start game';
  if(!host&&final)$('welcomeText').textContent+=' · Waiting for the host';
 }else{
  const mine=s.artist===s.me,reveal=s.phase==='reveal';
  $('turn').textContent='Round '+s.lap+'/'+s.rounds+' · Turn '+s.turn+'/'+s.total+' · '+(reveal?'Reveal':mine?'Your turn':(artist?.name||'Friend')+' draws');
  $('clue').textContent=(reveal?'It was ':mine?'Draw ':me.won?'You got it! ':'')+s.word;
  $('clue').classList.toggle('masked',!mine&&!reveal&&!me.won);
  $('artTools').hidden=!mine||reveal;canvas.classList.toggle('drawable',mine&&!reveal);
  $('roundTip').hidden=mine&&!reveal;
  $('roundTip').textContent=reveal?(s.lastTurn?'Final scores coming up…':'Next artist coming up…'):me.won?'Solved! Keep the answer secret.':'Type your guess in the room chat.';
  requestAnimationFrame(fitCanvas)
 }
}
function fitCanvas(){
 const box=$('boardSpace');
 if(!box.clientHeight||!box.clientWidth)return;
 canvas.style.width=Math.floor(Math.min(box.clientWidth,box.clientHeight*1.6))+'px'
}
new ResizeObserver(fitCanvas).observe($('boardSpace'));
function clock(){
 if(!state?.end)return;
 const now=Date.now()+clockDelta;
 const ms=Math.max(0,state.end-now),sec=Math.ceil(ms/1000);
 if(state.nextHint){
  const wait=Math.ceil((state.nextHint-now)/1000);
  const tip=wait>0?'Next letter in '+wait+'s · Guess in chat':'Revealing a letter…';
  if($('roundTip').textContent!==tip)$('roundTip').textContent=tip
 }
 $('countdown').textContent=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
 $('countdown').classList.toggle('low',sec<=10&&state.phase==='playing');
 $('timeline').firstChild.style.transform='scaleX('+Math.min(1,ms/(state.phase==='reveal'?6000:state.seconds*1000))+')';
 if(ms===0)nextPoll=0
}
setInterval(clock,160);
async function restore(){
 const code=inviteCode();if(!code)return;
 let saved;try{saved=JSON.parse(sessionStorage.getItem(escKey))}catch{}
 if(saved?.code===code){
  try{const data=await api({...saved,action:'sync'});if(!state&&!pop.open)enter({...data,token:saved.token});return}catch{}
 }
 if(!pop.open&&!state)showEntry(code)
}
restore()
})();
