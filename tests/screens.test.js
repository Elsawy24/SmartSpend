import {test} from 'node:test'
import assert from 'node:assert/strict'
import '../build.js'
import {walk} from '../public/tour.js'
import {connect,serve} from '../server.js'
import {readFileSync,writeFileSync} from 'node:fs'
const html=readFileSync('dist/SmartSpend_Prototype.html','utf8')
const src=html.split('<script type="module">')[1].split('</script>')[0].split('await run("state")')[0]
function render(http=null){
 const app={innerHTML:'',addEventListener(){}}
 const document={body:{classList:{toggle(){}}},documentElement:{},querySelector:()=>app}
 const window={scrollTo(){}}
 const location={pathname:http?'/demo':'/prototype',hash:''}
 const bundle=src.replace('const standalone=true','const standalone='+!http)
 return new Function('document','window','location','fetch',bundle+';return {app,run,go,get:()=>U,getState:()=>S,setEdit:id=>{edit=id;draw()},authPage:(a,t="")=>{auth=a;startToken=t;draw()}}')(document,window,location,http)
}
test('Self-contained prototype renders and posts without HTTP',async()=>{
 const ctx=render()
 await ctx.run('state');assert.match(ctx.app.innerHTML,/Welcome back/)
 const r=await ctx.run('demo',{role:'User'})
 assert.ok(r.user);assert.match(ctx.app.innerHTML,/Cash flow/)
 for(const name of ['Transactions','Wallets','Categories','Import','Reports','Compare','Recurring','Goals','Budgets','Insights','Alerts','Settings']){
  ctx.go(name);assert.ok(ctx.app.innerHTML.includes('<h1>'+name+'</h1>'))
 }
})
test('Full walkthrough renders real HTTP responses and SQL changes',async t=>{
 const db=connect(),server=serve(db)
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 t.after(()=>{server.close();db.close()})
 let cookie=''
 const http=async(url,opts)=>{
  const r=await fetch('http://127.0.0.1:'+server.address().port+url,{...opts,headers:{...opts.headers,cookie}})
  cookie=r.headers.get('set-cookie').split(';')[0]
  return r
 }
 const ctx=render(http),frames=[]
 await walk(ctx,async scene=>{
  const screen=ctx.app.innerHTML
  assert.ok(screen.length>120&&!screen.includes('NaN'),scene.title)
  frames.push({...scene,html:screen})
 })
 const sql=frames.filter(x=>x.title.startsWith('SQLite'))
 assert.equal(sql.length,2)
 assert.doesNotMatch(sql[0].code,/Course books/)
 assert.match(sql[1].code,/Course books +85000/)
 assert.ok(frames.length>=38)
 writeFileSync('dist/frames.json',JSON.stringify(frames))
})

test('Web routes, all client modules and seekable video are served',async t=>{
 const db=connect(),server=serve(db)
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 t.after(()=>{server.close();db.close()})
 const url='http://127.0.0.1:'+server.address().port
 for(const path of ['/','/demo','/prototype','/video','/app.js','/tour.js','/style.css','/sample.csv',...['core','ledger','wallets','accounts','reports','api','insights','budgets'].map(k=>'/src/'+k+'.js')]){
  const r=await fetch(url+path);assert.equal(r.status,200,path);assert((await r.text()).length>60)
 }
 const r=await fetch(url+'/SmartSpend_Demo.webm',{headers:{range:'bytes=0-3'}})
 assert.equal(r.status,206)
 assert.equal(Buffer.from(await r.arrayBuffer()).toString('hex'),'1a45dfa3')
})
