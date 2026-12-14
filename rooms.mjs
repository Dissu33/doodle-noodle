// The same request handler runs in a Worker with D1 or the standalone Node server.
const levels = {
 easy: [90, 'sun moon kite cat dog tree star flower ball apple fish heart boat car house snake cloud pizza egg book key crown spoon hat duck banana clock umbrella cherry mountain leaf cup balloon smiley rainbow mango tent carrot'.split(' ')],
 medium: [60, 'bicycle guitar penguin elephant rocket snowman cupcake dolphin butterfly camera umbrella popcorn volcano airplane turtle watermelon lighthouse mushroom octopus jellyfish pineapple cactus submarine mermaid skateboard kangaroo suitcase peacock sandwich campfire snowflake windmill tractor castle headphones teapot dinosaur toaster coconut'.split(' ')],
 hard: [40, ['hot air balloon','traffic jam','solar eclipse','roller coaster','treasure map','scuba diving','time machine','shooting star','magic trick','birthday party','northern lights','water cycle','flying carpet','space station','tug of war','science fair','power cut','street food','school bus','skipping rope','food delivery','bubble bath','video call','rain dance','sleepwalking','fire escape','mountain climbing','hide and seek','ice skating','ice cream truck','ferris wheel','basketball hoop','rainforest','water slide','fortune cookie','alarm clock']]
};
const roundsPerMatch=3;
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const pick=n=>crypto.getRandomValues(new Uint32Array(1))[0]%n;
const randomCode=()=>Array.from({length:6},()=>alphabet[pick(alphabet.length)]).join('');
const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
const tidy=s=>typeof s==='string'?s.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/gu,' ').trim().replace(/\s+/g,' '):'';
const hour=3600000;
const ttl=2*hour;
class Problem extends Error{constructor(message,status=400){super(message);this.status=status}}
function requireThat(ok,reason,status){if(!ok)throw new Problem(reason,status)}
function message(r,text,from=null){
 r.messages.push({id:++r.serial,name:from?.name||'',sender:from?.id||'',text});
 if(r.messages.length>48)r.messages.shift()
}
function add(r,name,now){
 name=tidy(name);
 requireThat(name.length<=18&&/^[\p{L}\p{N}][\p{L}\p{M}\p{N} _.\-]*$/u.test(name),'Use 1–18 letters or numbers for your name.');
 requireThat(!r.players.some(p=>p.name.toLowerCase()===name.toLowerCase()),'That name is taken. Try another.');
 requireThat(r.players.length<8,'This room is full.');
 requireThat(['lobby','final'].includes(r.phase),'A match is in progress. Join after the final round.');
 const player={id:crypto.randomUUID().slice(0,12),token:crypto.randomUUID(),name,score:0,won:false,last:now,sent:0};
 r.players.push(player);r.host??=player.id;message(r,name+' joined.');return player
}
function initial(level){
 requireThat(Object.hasOwn(levels,level),'Choose a difficulty.');
 return {level,players:[],phase:'lobby',serial:0,messages:[],order:[],index:-1,round:0,lines:[],drawing:0,end:0,used:[],artist:null,word:''}
}
// Keep one reveal order on the server so polling and reconnecting players
// see the same letters. Spaces don't consume a hint.
const hintRules={
 easy:{first:0.25,last:0.75,fraction:0.6},
 medium:{first:0.35,last:0.8,fraction:0.5},
 hard:{first:0.5,last:0.85,fraction:1/3}
};
function letterPositions(word){
 return Array.from(word,(_,i)=>i).filter(i=>word[i]!==' ')
}
function hintOrder(word,level){
 const order=letterPositions(word);
 const fixed=level==='easy'?1:0;
 for(let i=order.length-1;i>fixed;i--){
  const j=fixed+pick(i+1-fixed);
  [order[i],order[j]]=[order[j],order[i]]
 }
 return order
}
function clue(r,now,seconds){
 const {first,last,fraction}=hintRules[r.level];
 const order=r.hints??letterPositions(r.word); // Rooms already playing during an update
 const limit=Math.min(order.length-1,Math.ceil(order.length*fraction));
 const mask=Array.from(r.word,c=>c===' '?' / ':'_');
 let nextHint=null;
 for(let i=0;i<limit;i++){
  const portion=first+(last-first)*i/Math.max(1,limit-1);
  const when=r.end-Math.round(seconds*1000*(1-portion));
  if(now<when){nextHint=when;break}
  mask[order[i]]=r.word[order[i]]
 }
 return {word:mask.join(' '),nextHint}
}
function clearBoard(r){r.lines=[];r.drawing++}
function finish(r,now){
 if(r.phase!=='playing')return;
 r.phase='reveal';r.end=now+6000;message(r,'The word was '+r.word+'.')
}
// A round gives each remaining player one turn. The existing r.round is a
// monotonic turn ID used to reject stale guesses and strokes, even on rematch.
function hasNextArtist(r){
 return r.order.slice(r.index+1).some(id=>r.players.some(p=>p.id===id))
}
function advance(r,now){
 r.lap??=1;
 if(!hasNextArtist(r)&&r.lap<roundsPerMatch){
  r.lap++;
  r.order=r.players.map(p=>p.id);
  r.index=-1;
  message(r,'Round '+r.lap+' of '+roundsPerMatch+'.')
 }
 do{r.index++}while(r.index<r.order.length&&!r.players.some(p=>p.id===r.order[r.index]));
 if(r.index>=r.order.length){
  r.phase='final';r.end=0;r.artist=null;
  const high=Math.max(...r.players.map(p=>p.score));
  message(r,high?'Top score · '+high+' points':'Match complete. Try another round!');return
 }
 const [seconds,words]=levels[r.level];
 if(r.used.length>=words.length)r.used=[];
 const available=words.filter(w=>!r.used.includes(w));
 r.word=available[pick(available.length)];r.used.push(r.word);
 r.hints=hintOrder(r.word,r.level);
 r.phase='playing';r.artist=r.order[r.index];r.round++;r.end=now+seconds*1000;
 clearBoard(r);
 for(const p of r.players)p.won=false;
 message(r,r.players.find(p=>p.id===r.artist).name+' is drawing.')
}
function remove(r,p,now,reason){
 r.players=r.players.filter(v=>v.id!==p.id);message(r,p.name+' '+reason+'.');
 if(p.id===r.host)r.host=r.players[0]?.id??null;
 if(['playing','reveal'].includes(r.phase)){
  if(r.players.length<2){r.phase='lobby';r.end=0;r.artist=null;r.word='';clearBoard(r);message(r,'Waiting for another player.')}
  else if(p.id===r.artist||r.players.every(v=>v.id===r.artist||v.won))finish(r,now)
 }
}
function tick(r,now){
 for(const p of r.players.slice())if(now-p.last>75000)remove(r,p,now,'disconnected');
 if(r.end&&now>=r.end){
  if(r.phase==='playing')finish(r,now);
  else if(r.phase==='reveal')advance(r,now)
 }
}
function chat(r,player,body,now){
 const text=tidy(body.text);
 requireThat(text.length>0&&text.length<=160,'Send a message up to 160 characters.');
 requireThat(now-player.sent>=600,'Give it a moment before sending again.',429);
 requireThat(r.round===body.round,'A new turn just started. Try again.');
 player.sent=now;
 if(r.phase==='playing'){
  const guess=normalize(text),answer=normalize(r.word);
  if(guess===answer&&!player.won&&player.id!==r.artist){
   const artist=r.players.find(p=>p.id===r.artist);
   const bonus=50+Math.ceil(50*Math.max(0,r.end-now)/(levels[r.level][0]*1000));
   player.score+=bonus;artist.score+=30;player.won=true;
   message(r,player.name+' guessed it! +'+bonus+' · '+artist.name+' +30');
   if(r.players.every(p=>p.won||p.id===r.artist))finish(r,now);
   return
  }
  requireThat(!guess.includes(answer),'Keep the answer a secret until the reveal.')
 }
 message(r,text,player)
}
function draw(r,p,b,now){
 requireThat(r.phase==='playing'&&r.artist===p.id&&r.round===b.round,'This drawing turn has ended.',409);
 requireThat(!p.lastPaint||now-p.lastPaint>=120,'Drawing too fast.',429);
 requireThat(Array.isArray(b.lines)&&b.lines.length<=250,'Too many strokes. Undo a few or clear the board.');
 const clean=[];let count=0;
 for(const l of b.lines){
  requireThat(l&&Number.isInteger(l.c)&&l.c>=-1&&l.c<=7&&[3,6,11,18,24,36].includes(l.w),'Invalid brush.');
  requireThat(Array.isArray(l.p)&&l.p.length>=2&&l.p.length%2===0&&(count+=l.p.length)<=20000&&l.p.every((v,i)=>Number.isInteger(v)&&v>=0&&v<=(i%2?500:800)),'Drawing limit reached. Undo or clear some strokes.');
  clean.push({c:l.c,w:l.w,p:l.p})
 }
 r.lines=clean;r.drawing++;p.lastPaint=now
}
function action(r,p,b,now){
 switch(b.action){
  case 'level':
   requireThat(p.id===r.host&&['lobby','final'].includes(r.phase)&&Object.hasOwn(levels,b.level),'Only the host can set difficulty between matches.');
   r.level=b.level;break;
  case 'start':
   requireThat(p.id===r.host&&['lobby','final'].includes(r.phase)&&r.players.length>=2,'The host needs 2–8 players to start.');
   r.order=r.players.map(v=>v.id);r.index=-1;r.lap=1;
   r.players.forEach(v=>{v.score=0});advance(r,now);break;
  case 'chat':chat(r,p,b,now);break;
  case 'draw':draw(r,p,b,now);break;
  case 'kick':{
   const other=r.players.find(v=>v.id===b.target);
   requireThat(r.host===p.id&&other&&other!==p,'Only the host can remove other players.');
   remove(r,other,now,'was removed');break
  }
  case 'leave':remove(r,p,now,'left');break;
  case 'sync':break;
  default:throw new Problem('Unknown room action.')
 }
}
function snapshot(r,p,now,b,code){
 const isArtist=p.id===r.artist,seconds=levels[r.level][0];
 const visible=r.phase!=='playing'||isArtist||p.won;
 const prompt=visible?{word:r.word,nextHint:null}:clue(r,now,seconds);
 return {code,now,me:p.id,host:r.host,level:r.level,phase:r.phase,artist:r.artist,seconds,
  round:r.round,lap:r.lap??1,rounds:roundsPerMatch,turn:r.index+1,total:r.order.length,
  lastTurn:r.lap===roundsPerMatch&&!hasNextArtist(r),end:r.end,...prompt,
  players:r.players.map(({id,name,score,won})=>({id,name,score,won})),
  serial:r.serial,messages:b.serial===r.serial?undefined:r.messages,
  drawing:r.drawing,lines:b.drawing===r.drawing?undefined:r.lines}
}
const json=(value,status=200)=>Response.json(value,{status,headers:{'cache-control':'no-store'}});
export async function roomAPI(request,db,clock=Date.now){
 try{
  requireThat(request.method==='POST'&&request.headers.get('content-type')?.startsWith('application/json'),'Use JSON POST.',405);
  requireThat(Number(request.headers.get('content-length')||0)<125000,'Drawing too large.',413);
  const raw=await request.text();requireThat(raw.length<125000,'Drawing too large.',413);
  let b;try{b=JSON.parse(raw)}catch{throw new Problem('Invalid data.')}
  requireThat(b&&typeof b.action==='string','Missing action.');
  if(b.action==='create'){
   const now=clock(),r=initial(b.level),p=add(r,b.name,now);
   await db.prepare('DELETE FROM rooms WHERE code IN (SELECT code FROM rooms WHERE expires <= ? LIMIT 100)').bind(now).run();
   for(let i=0;i<4;i++){
    const code=randomCode();
    const ins=await db.prepare('INSERT OR IGNORE INTO rooms (code,version,expires,payload) VALUES (?,1,?,?)').bind(code,now+ttl,JSON.stringify(r)).run();
    if(ins.meta.changes)return json({...snapshot(r,p,now,{},code),token:p.token})
   }
   throw new Problem('Try making a room again.',503)
  }
  const code=tidy(b.code).toUpperCase();
  requireThat(/^[A-Z2-9]{6}$/.test(code),'Enter a six-character room code.');
  // Optimistic updates prevent simultaneous guesses, strokes and joins from overwriting each other.
  for(let attempt=0;attempt<7;attempt++){
   const row=await db.prepare('SELECT version,expires,payload FROM rooms WHERE code=?').bind(code).first();
   const now=clock();requireThat(row&&row.expires>now,'Room expired or code not found.',404);
   const r=JSON.parse(row.payload),joining=b.action==='join';
   let p=r.players.find(v=>v.token===b.token);
   requireThat(joining||p,'Your session ended. Rejoin with the room code.',403);
   if(p&&now-p.last>=15000)p.last=now;
   tick(r,now);
   requireThat(r.players.length,'This room has closed.',404);
   if(joining)p=add(r,b.name,now);else action(r,p,b,now);
   const payload=JSON.stringify(r);
   if(payload!==row.payload){
    const result=await db.prepare('UPDATE rooms SET version=version+1,expires=?,payload=? WHERE code=? AND version=?')
     .bind(r.players.length?now+ttl:now,payload,code,row.version).run();
    if(!result.meta.changes)continue
   }
   if(b.action==='leave')return json({left:true});
   return json({...snapshot(r,p,now,joining?{}:b,code),token:joining?p.token:undefined})
  }
  throw new Problem('Room busy. Try again.',409)
 }catch(e){if(e instanceof Problem)return json({error:e.message},e.status);console.error('Room storage unavailable',e.message);return json({error:'Room service unavailable. Please retry.'},503)}
}
