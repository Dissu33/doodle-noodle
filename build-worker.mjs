import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
const types={js:'text/javascript',html:'text/html',css:'text/css',svg:'image/svg+xml',ttf:'font/ttf',webp:'image/webp',txt:'text/plain'};
const assets={};
for(const name of readdirSync('dist')){
 const type=types[name.split('.').pop()];
 if(!type)continue;
 assets['/'+name]=[type,readFileSync('dist/'+name,'base64')]
}
const code=readFileSync('rooms.mjs','utf8')+'\nconst assets='+JSON.stringify(assets)+';\n'+`
export default {
 async fetch(request,env) {
  const path=new URL(request.url).pathname;
  if(path==='/api/room')return roomAPI(request,env.DB);
  const file=assets[path==='/'?'/index.html':path];
  if(!file)return new Response('Not found',{status:404});
  const [type,data]=file;
  return new Response(request.method==='HEAD'?null:Uint8Array.from(atob(data),c=>c.charCodeAt(0)),{headers:{'Content-Type':type,'X-Content-Type-Options':'nosniff','Cache-Control':'no-cache'}})
 }
};
`;
mkdirSync('dist/server',{recursive:true});
writeFileSync('dist/server/index.js',code)
