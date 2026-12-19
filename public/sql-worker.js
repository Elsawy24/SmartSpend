// Browser-only demo adapter for static hosting. The Node deployment uses native SQLite.
importScripts('./sql-wasm.js','./bcrypt.js')
let SQL,db,executeDemo,storage
function store(bytes){
 return new Promise((resolve,reject)=>{
  const tx=storage.transaction('database','readwrite')
  tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error)
  tx.objectStore('database').put(bytes,'smartspend')
 })
}
async function load(){
 const bytes=await new Promise((resolve,reject)=>{
  const open=indexedDB.open('smartspend-sql-1',1)
  open.onupgradeneeded=()=>open.result.createObjectStore('database')
  open.onerror=()=>reject(open.error)
  open.onsuccess=()=>{
   storage=open.result
   const req=storage.transaction('database').objectStore('database').get('smartspend')
   req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)
  }
 })
 SQL=await initSqlJs({locateFile:n=>new URL(n,self.location.href).href})
 db=new SQL.Database(bytes)
 db.run('CREATE TABLE IF NOT EXISTS workspaces (id INTEGER PRIMARY KEY, payload TEXT NOT NULL)')
 executeDemo=(await import('./src/api.js')).execute
}
const ready=load()
let queue=Promise.resolve()
self.onmessage=({data:{id,action,p}})=>{
 queue=queue.then(async()=>{
  try{
   await ready
   const old=db.exec('SELECT payload FROM workspaces WHERE id=1')[0]?.values[0][0]
   const result=await executeDemo(old?JSON.parse(old):null,action,p)
   db.run('INSERT OR REPLACE INTO workspaces VALUES (1,?)',[JSON.stringify(result.db)])
   await store(db.export())
   self.postMessage({id,value:result.response})
  }catch(e){self.postMessage({id,value:{error:e.message,fields:e.fields,field:e.field}})}
 })
}
