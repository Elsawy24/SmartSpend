import {DatabaseSync} from 'node:sqlite'
import {createServer} from 'node:http'
import {readFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {execFile} from 'node:child_process'
import {execute,tick} from './src/api.js'
import {uid} from './src/core.js'
const root=new URL('./',import.meta.url)
try{globalThis.bcrypt=(await import('bcryptjs')).default}catch{}
const send=process.env.SMTP_URL&&process.env.BASE_URL&&process.env.MAIL_FROM?async(email,token)=>{
 const mail=(await import('nodemailer')).default.createTransport(process.env.SMTP_URL)
 await mail.sendMail({from:process.env.MAIL_FROM,to:email,subject:'SmartSpend password reset',text:'Open within 15 minutes\n'+process.env.BASE_URL+'/#reset/'+token})
}:null
export function connect(file=':memory:'){
 const db=new DatabaseSync(file)
 db.exec(readFileSync(new URL('schema.sql',root),'utf8'))
 return db
}
export async function dispatch(db,id,action,p){
 const row=db.prepare('SELECT payload, revision FROM workspaces WHERE id=?').get(id)
 const result=await execute(row?JSON.parse(row.payload):null,action==='inspect'?'state':action,p,send)
 const payload=JSON.stringify(result.db)
 if(row){
  const ok=db.prepare('UPDATE workspaces SET payload=?,revision=revision+1,updated=CURRENT_TIMESTAMP WHERE id=? AND revision=?').run(payload,id,row.revision)
  if(!ok.changes)throw Object.assign(new Error('The workspace changed. Refresh and try again.'),{expected:true})
 }else db.prepare('INSERT INTO workspaces(id,payload) VALUES (?,?)').run(id,payload)
 if(action==='inspect' || process.env.FILM==='1'){
  const who=result.response.user
  if(who?.role==='User')result.response.sql=inspect(db,id,who.id)
 }
 return result.response
}
export function inspect(db,id,account){
 return db.prepare('SELECT date,description,cents,category FROM transactions WHERE workspace=? AND account=? ').all(id,account).slice(-4)
}
export function schedule(db){
 for(const row of db.prepare('SELECT id,payload FROM workspaces').all()){
  const data=JSON.parse(row.payload)
  tick(data)
  const next=JSON.stringify(data)
  if(next!==row.payload)db.prepare('UPDATE workspaces SET payload=?,revision=revision+1 WHERE id=?').run(next,row.id)
 }
}
const types={css:'text/css',js:'text/javascript',html:'text/html',csv:'text/csv',svg:'image/svg+xml'}
export function serve(db){
 return createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  try{
   const path=new URL(req.url,'http://localhost').pathname
   if(path==='/api'||path==='/film-api'){
    res.setHeader('Content-Type','application/json')
    if(req.method!=='POST'||req.headers['content-type']!=='application/json'||(req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host)){res.writeHead(403);return res.end('{}')}
    let parts=[],size=0
    for await(const part of req){size+=part.length;if(size>2200000){res.writeHead(413);return res.end('{}')}parts.push(part)}
    const {action,p}=JSON.parse(Buffer.concat(parts))
    const key=path==='/api'?'smartspend':'film'
    const id=(req.headers.cookie||'').split(/;\s*/).find(c=>c.startsWith(key+'='))?.split('=')[1]
    const sid=/^[0-9a-f-]{72}$/.test(id)?id:uid()+uid()
    const tls=req.headers['x-forwarded-proto']==='https'
    res.setHeader('Set-Cookie',key+'='+sid+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=2592000'+(tls?'; Secure':''))
    const response=await dispatch(db,sid,action,p)
    return res.end(JSON.stringify(response))
   }
   if(path==='/film-complete'&&process.env.FILM==='1'){console.log('TOUR_COMPLETE');return res.end('ok')}
   if(path==='/film-start'&&process.env.FILM==='1'){console.log('TOUR_START');return res.end('ok')}
   if(path==='/video'){
    res.setHeader('Content-Type','text/html; charset=utf-8')
    return res.end(readFileSync(new URL('public/video.html',root)))
   }
   if(path==='/SmartSpend_Demo.webm'){
    const video=readFileSync(new URL('public/SmartSpend_Demo.webm',root))
    const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'')
    const start=range?Number(range[1]):0,end=range?.[2]?Math.min(Number(range[2]),video.length-1):video.length-1
    if(start>end){res.writeHead(416,{'Content-Range':'bytes */'+video.length});return res.end()}
    res.writeHead(range?206:200,{'Content-Type':'video/webm','Accept-Ranges':'bytes','Content-Length':end-start+1,...(range?{'Content-Range':'bytes '+start+'-'+end+'/'+video.length}:{})})
    return res.end(video.subarray(start,end+1))
   }
   const page=['/','/prototype','/demo'].includes(path)
   const file=page?'public/index.html':/^\/src\/(core|ledger|wallets|accounts|budgets|insights|reports|api)\.js$/.test(path)?path.slice(1):/^\/(app.js|style.css|tour.js|sample.csv)$/.test(path)?'public'+path:''
   if(!file){res.writeHead(404);return res.end('Not found')}
   res.setHeader('Content-Type',types[file.split('.').pop()]+'; charset=utf-8')
   res.end(readFileSync(new URL(file,root)))
  }catch(e){
   if(!e.expected)console.error(e.message)
   res.writeHead(e.expected?400:500,{'Content-Type':'application/json'})
   res.end(JSON.stringify({error:e.expected?e.message:'Request could not be saved.',field:e.field,fields:e.fields}))
  }
 })
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const port=Number(process.env.PORT||4173)
 mkdirSync(new URL('data/',root),{recursive:true})
 const db=connect(process.env.DB_PATH||fileURLToPath(new URL('data/smartspend.sqlite',root)))
 schedule(db)
 setInterval(()=>schedule(db),60000).unref()
 serve(db).listen(port,process.env.HOST||'127.0.0.1',()=>{
  const url='http://127.0.0.1:'+port
  console.log('SmartSpend • '+url+' • '+(globalThis.bcrypt?'bcrypt cost 12':'PBKDF2 demo fallback')+' • '+(send?'SMTP':'local mailbox'))
  if(process.argv.includes('--open')&&process.platform==='win32')execFile('explorer.exe',[url])
 })
}

