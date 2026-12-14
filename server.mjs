import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { roomAPI } from './rooms.mjs';
import { localDB } from './local-db.mjs';
const db=localDB(process.env.ROOM_DB||'pond.sqlite');
const args=process.argv.slice(2);
const opt=(key,fallback)=>args.includes(key)&&args[args.indexOf(key)+1]&&!args[args.indexOf(key)+1].startsWith('--')?args[args.indexOf(key)+1]:fallback;
const port=Number(opt('--port',process.env.PORT||3000));
const types={js:'text/javascript',html:'text/html',css:'text/css',svg:'image/svg+xml',ttf:'font/ttf',webp:'image/webp',txt:'text/plain'};
const server=http.createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/api/room'){
   let body='',size=0;req.setEncoding('utf8');
   for await(const part of req){size+=Buffer.byteLength(part);if(size>125000){res.writeHead(413);return res.end()}body+=part}
   const response=await roomAPI(new Request(url,{method:req.method,headers:req.headers,body:req.method==='POST'?body:undefined}),db);
   res.writeHead(response.status,Object.fromEntries(response.headers));return res.end(await response.text())
  }
  const name=url.pathname==='/'?'index.html':url.pathname.slice(1);
  if(!/^[a-zA-Z0-9.-]+$/.test(name)||!Object.hasOwn(types,name.split('.').pop())){res.writeHead(404);return res.end()}
  const bytes=await readFile(new URL('./dist/'+name,import.meta.url));
  res.writeHead(200,{'Content-Type':types[name.split('.').pop()],'X-Content-Type-Options':'nosniff','Cache-Control':'no-cache'});res.end(bytes)
 }catch(e){res.writeHead(e.code==='ENOENT'?404:500);res.end()}
});
server.listen(port,opt('--host',process.env.HOST||'0.0.0.0'),()=>console.log('Doodle Pond running on port '+port));
