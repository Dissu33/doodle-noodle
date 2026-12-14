import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';

export function localDB(filename=':memory:'){
 const conn=new DatabaseSync(filename);
 conn.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000;');
 if(!conn.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='rooms'").get()){
  conn.exec(readFileSync(new URL('./drizzle/0000_rooms.sql',import.meta.url),'utf8'))
 }
 return {prepare(sql){
  const statement=conn.prepare(sql);
  return {bind(...params){return {
   first:()=>statement.get(...params),
   run:()=>({meta:statement.run(...params)})
  }}}
 },close:()=>conn.close()}
}
