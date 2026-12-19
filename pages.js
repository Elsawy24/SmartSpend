import './build.js'
import {mkdirSync,copyFileSync,cpSync,readFileSync,writeFileSync} from 'node:fs'
const write=writeFileSync,read=f=>readFileSync(f,'utf8')
mkdirSync('docs/app',{recursive:true})
mkdirSync('docs/prototype',{recursive:true})
mkdirSync('docs/video',{recursive:true})
write('docs/.nojekyll','')
copyFileSync('dist/SmartSpend_Prototype.html','docs/prototype/index.html')
copyFileSync('public/SmartSpend_Demo.webm','docs/video/SmartSpend_Demo.webm')
copyFileSync('public/video.html','docs/video/index.html')
copyFileSync('node_modules/sql.js/dist/sql-wasm.js','docs/app/sql-wasm.js')
copyFileSync('node_modules/sql.js/dist/sql-wasm.wasm','docs/app/sql-wasm.wasm')
copyFileSync('node_modules/bcryptjs/umd/index.js','docs/app/bcrypt.js')
copyFileSync('node_modules/bcryptjs/LICENSE','docs/app/LICENSE-bcryptjs.txt')
copyFileSync('node_modules/sql.js/LICENSE','docs/app/LICENSE-sqljs.txt')
cpSync('src','docs/app/src',{recursive:true})
for(const name of ['style.css','sql-worker.js','index.html','sample.csv'])copyFileSync('public/'+name,'docs/app/'+name)
const ui=read('public/app.js')
const client=`const worker=new Worker('./sql-worker.js')
const pending=new Map()
worker.onmessage=({data:{id,value}})=>{pending.get(id)?.(value);pending.delete(id)}
worker.onerror=()=>{app.textContent="The SQLite worker could not start. Reload or open the prototype."}
async function request(action,p={}){
 const id=crypto.randomUUID()
 return new Promise(resolve=>{pending.set(id,resolve);worker.postMessage({id,action,p})})
}
`
write('docs/app/app.js',(ui.slice(0,ui.indexOf('async function request'))+client+ui.slice(ui.indexOf('const esc='))).replace('href="./prototype"','href="../prototype/"').replace('Data is saved in SQLite.','This hosted demo uses SQLite in your browser.'))
write('docs/index.html','<!doctype html><html lang="en"><title>SmartSpend</title><meta http-equiv="refresh" content="0; url=app/"><a href="app/">Open SmartSpend</a></html>')

