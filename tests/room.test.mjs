import {test} from 'node:test';
import assert from 'node:assert/strict';
import {roomAPI} from '../rooms.mjs';
import {localDB} from '../local-db.mjs';
function harness(t){
 const db=localDB();t.after(()=>db.close());let now=100000;
 async function call(action,p={},fields={},status=200){
  const body={action,code:p.code,token:p.token,round:p.round,...fields};
  const res=await roomAPI(new Request('https://game.test/api/room',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}),db,()=>now);
  const data=await res.json();assert.equal(res.status,status,JSON.stringify(data));return data
 }
 return {call,tick:ms=>now+=ms}
}
test('three separate players, simultaneous chat and guesses, secret word, live strokes and rematch',async t=>{
 const {call,tick}=harness(t);
 const a=await call('create',{}, {level:'easy',name:'A'});
 const [b,c]=await Promise.all(['B','C'].map(name=>call('join',{code:a.code},{name})));
 await call('sync',{code:a.code}, {},403);
 await call('start',b,{},400);
 const start=await call('start',a);
 assert.equal(start.seconds,90);assert.equal(start.end-start.now,90000);
 const state=await call('sync',b);
 assert.ok(!JSON.stringify(state).includes(start.word));assert.ok(!JSON.stringify(state).includes(a.token));
 for(const p of [a,b,c])p.round=start.round;
 await call('draw',b,{lines:[]},409);
 const lines=[{p:[25,30,35,45],c:1,w:6}];
 await Promise.all([call('draw',a,{lines}),call('chat',b,{text:'hello!'}),call('chat',c,{text:'hi'})]);
 const updated=await call('sync',c);assert.deepEqual(updated.lines,lines);
 assert.ok(updated.messages.some(m=>m.text==='hello!'));assert.ok(updated.messages.some(m=>m.text==='hi'));
 tick(3000);
 const pair=await Promise.all([b,c].map(p=>call('chat',p,{text:start.word.toUpperCase()})));
 const reveal=await call('sync',a);assert.equal(reveal.phase,'reveal');assert.deepEqual(reveal.players.map(p=>p.score),[60,99,99]);
 tick(6000);const turn=await call('sync',b);assert.equal(turn.artist,b.me);assert.deepEqual(turn.lines,[]);
 await call('chat',a,{text:'old round'},400);
 tick(45000);await call('sync',a);await call('sync',b);await call('sync',c);
 tick(45000);assert.equal((await call('sync',a)).phase,'reveal');
 tick(6000);const last=await call('sync',c);
 assert.equal(last.artist,c.me);assert.equal(last.turn,3);
 await Promise.all([a,b].map(p=>call('chat',p,{text:last.word,round:last.round})));
 for(let lap=2;lap<=3;lap++){
  for(const artist of [a,b,c]){
   tick(6100);
   const next=await call('sync',artist);
   assert.equal(next.phase,'playing');assert.equal(next.artist,artist.me);
   assert.equal(next.lap,lap);assert.equal(next.lastTurn,lap===3&&artist===c);
   for(const p of [a,b,c])if(p!==artist)await call('chat',p,{text:next.word,round:next.round})
  }
 }
 tick(6100);assert.equal((await call('sync',a)).phase,'final');
 await call('level',a,{level:'hard'});const again=await call('start',a);
 assert.equal(again.seconds,40);assert.ok(again.players.every(p=>!p.score))
});
test('isolation, hosting, invalid strokes, spam, disconnects and room expiry',async t=>{
 const {call,tick}=harness(t);
 const a=await call('create',{}, {level:'medium',name:'A'});
 const b=await call('join',{code:a.code},{name:'B'});
 await call('join',{code:a.code},{name:'b'},400);
 await call('sync',{code:a.code,token:'invalid'}, {},403);
 const r=await call('start',a);a.round=b.round=r.round;
 assert.equal(r.seconds,60);await call('draw',a,{lines:[{p:[1,900],c:1,w:6}]},400);
 await call('chat',a,{text:r.word},400);
 await call('chat',b,{text:'Hello'});await call('chat',b,{text:'again'},429);
 const other=await call('create',{}, {level:'hard',name:'C'});
 assert.ok(!JSON.stringify(other).includes('Hello'));
 await call('sync',{...b,code:other.code},{},403);
 const c=await call('sync',a);assert.equal(c.phase,'playing');
 await call('leave',a);const alone=await call('sync',b);assert.equal(alone.host,b.me);assert.equal(alone.phase,'lobby');
 const d=await call('join',{code:b.code},{name:'D'});
 await call('kick',b,{target:d.me});await call('sync',d,{},403);
 await call('join',{code:b.code},{name:'Z'});tick(76000);assert.equal((await call('sync',b)).players.length,1);
 tick(7200001);await call('sync',b,{},404)
})
test('eight seats, no late joins, early hint and one score per guesser',async t=>{
 const {call,tick}=harness(t);
 const a=await call('create',{}, {level:'easy',name:'Host'});
 const guests=[];
 for(let i=1;i<8;i++)guests.push(await call('join',{code:a.code},{name:'P'+i}));
 await call('join',{code:a.code},{name:'TooMany'},400);
 const turn=await call('start',a);
 tick(61000);
 const masked=await call('sync',guests[0]);
 assert.equal(masked.word[0],turn.word[0]);assert.ok(masked.word.includes('_'));
 const b=guests[0];b.round=turn.round;
 const correct=await call('chat',b,{text:turn.word});
 assert.equal(correct.phase,'playing');assert.equal(correct.players[0].score,30);
 tick(1000);await call('chat',b,{text:turn.word},400);
 const other=await call('sync',guests[2]);
 assert.ok(!other.messages.some(m=>m.text===turn.word));
 assert.equal(other.players[0].score,30);
 await call('leave',guests[4]);await call('join',{code:a.code},{name:'Late'},400)
});

test('two players alternate six times, with cumulative scores and a clean rematch',async t=>{
 const {call,tick}=harness(t);
 const a=await call('create',{}, {level:'medium',name:'Host'});
 const b=await call('join',{code:a.code},{name:'Guest'});
 const first=await call('start',a);
 const words=new Set();
 for(let i=0;i<6;i++){
  const [artist,guesser]=i%2?[b,a]:[a,b];
  const turn=await call('sync',artist);
  assert.equal(turn.phase,'playing');assert.equal(turn.round,first.round+i);
  assert.equal(turn.lap,Math.floor(i/2)+1);assert.equal(turn.rounds,3);
  assert.equal(turn.artist,artist.me);assert.equal(turn.lastTurn,i===5);
  assert.ok(!words.has(turn.word));words.add(turn.word);
  assert.ok(turn.players.every(p=>!p.won));
  const reveal=await call('chat',guesser,{round:turn.round,text:turn.word});
  assert.equal(reveal.phase,'reveal');
  tick(6000)
 }
 const final=await call('sync',a);
 assert.equal(final.phase,'final');assert.deepEqual(final.players.map(p=>p.score),[390,390]);
 const restart=await call('start',a);
 assert.equal(restart.lap,1);assert.ok(restart.players.every(p=>!p.score));
 await call('draw',a,{round:first.round,lines:[]},409)
});

test('departing players lose their future turns without ending the match early',async t=>{
 const {call,tick}=harness(t);
 const a=await call('create',{}, {level:'hard',name:'A'});
 const b=await call('join',{code:a.code},{name:'B'});
 const c=await call('join',{code:a.code},{name:'C'});
 await call('start',a);
 await call('leave',c);
 for(let i=0;i<6;i++){
  const turn=await call('sync',i%2?b:a);
  assert.equal(turn.artist,i%2?b.me:a.me);
  assert.equal(turn.lastTurn,i===5);
  tick(40000);await call('sync',a);await call('sync',b);tick(6000)
 }
 assert.equal((await call('sync',a)).phase,'final')
});

for(const [level,firstDelay,lastDelay,fraction] of [
 ['easy',22500,67500,0.6],['medium',21000,48000,0.5],['hard',20000,34000,1/3]
]){
 test(level+' hints fill one blank at a time and stay synchronized until reveal',async t=>{
  const {call,tick}=harness(t);
  const a=await call('create',{}, {level,name:'Artist'});
  const b=await call('join',{code:a.code},{name:'B'});
  const c=await call('join',{code:a.code},{name:'C'});
  const start=await call('start',a);
  assert.equal(start.nextHint,null);
  let view=await call('sync',b);
  const secret=start.word.replaceAll(' ','');
  const limit=Math.min(secret.length-1,Math.ceil(secret.length*fraction));
  assert.equal(view.word,Array.from(start.word,x=>x===' '?' / ':'_').join(' '));
  assert.equal(view.nextHint,start.now+firstDelay);
  assert.ok(!('hints' in view));
  for(let n=1;n<=limit;n++){
   const before=view.word;
   tick(view.nextHint-view.now-1);
   assert.equal((await call('sync',c)).word,before);
   tick(1);
   view=await call('sync',b);
   assert.equal((await call('sync',c)).word,view.word);
   assert.equal((await call('sync',a)).word,start.word);
   assert.equal(view.word.match(/[a-z]/g).length,n);
   assert.ok(view.word.includes('_'));
   if(level==='easy')assert.equal(view.word[0],start.word[0]);
   const compact=view.word.replace(/[ /]/g,'');
   for(let i=0;i<compact.length;i++)if(compact[i]!=='_')assert.equal(compact[i],secret[i]);
   for(let i=0;i<before.length;i++)if(before[i]!=='_')assert.equal(view.word[i],before[i])
  }
  assert.equal(view.now,start.now+lastDelay);
  assert.equal(view.nextHint,null);
  const solved=await call('chat',b,{round:start.round,text:start.word});
  assert.equal(solved.word,start.word);assert.equal(solved.phase,'playing');
  assert.equal((await call('sync',c)).word,view.word);
  tick(start.end-view.now);
  const reveal=await call('sync',c);
  assert.equal(reveal.phase,'reveal');assert.equal(reveal.word,start.word);
  tick(6000);
  const fresh=await call('sync',c);
  assert.equal(fresh.nextHint,fresh.now+firstDelay);
  assert.doesNotMatch(fresh.word,/[a-z]/)
 })
}
