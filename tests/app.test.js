import {test} from 'node:test'
import assert from 'node:assert/strict'
import {connect,serve,schedule} from '../server.js'
import {balance,saved} from '../src/wallets.js'
import {today,month,addDays,uid,seed} from '../src/core.js'
import {nextDue,recurring} from '../src/ledger.js'
import {notify,usage} from '../src/budgets.js'
import {insights,flags} from '../src/insights.js'
import {interval,report} from '../src/reports.js'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
function local(t,file){
 const db=connect(file),server=serve(db)
 const start=new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 t.after(()=>{server.close();db.close()})
 const client=()=>{
  let cookie=''
  return async (action,p={},expect=200)=>{
   await start
   const r=await fetch('http://127.0.0.1:'+server.address().port+'/api',{method:'POST',headers:{'Content-Type':'application/json',cookie},body:JSON.stringify({action,p})})
   cookie=r.headers.get('set-cookie')?.split(';')[0]||cookie
   const result=await r.json();assert.equal(r.status,expect,action+' '+(result.error||''))
   return result
  }
 }
 return {db,call:client(),client}
}
const entryFor=(u,extra={})=>({amount:'28.70',type:'Expense',date:today(),description:'Bus pass',category:'Transportation',wallet:u.wallets[0].id,...extra})
const demo=async call=>(await call('demo',{role:'User'})).user
test('Registration, seven defaults, password change, reset and idle session',async t=>{
 const {db,call}=local(t),email='new@example.test',password=uid(),p={name:'Salma',email,password}
 const u=(await call('signup',p)).user
 assert.equal(u.categories.length,7);assert(!('hash' in u))
 await call('signup',p,400)
 await call('changePassword',{current:'wrong',password},400)
 await call('changePassword',{current:password,password:uid()})
 await call('signout')
 const {mail}=await call('forgot',{email})
 await call('reset',{token:mail.token,password})
 await call('reset',{token:mail.token,password},400)
 assert.equal((await call('signin',p)).user.name,'Salma')
 db.prepare("UPDATE workspaces SET payload=json_set(payload,'$.seen',0)").run()
 assert.equal((await call('state')).user,null)
 assert(!db.prepare('SELECT payload FROM workspaces').get().payload.includes(password))
})
test('Rate limit repeated failed logins',async t=>{
 const {call}=local(t)
 for(let i=0;i<5;i++)assert((await call('signin',{email:'test@example.test',password:'bad'})).error)
 assert.match((await call('signin',{email:'test@example.test'} ,400)).error,/many attempts/)
})
test('Real SQLite storage, isolated sessions and rejected wallet updates',async t=>{
 const file=join(mkdtempSync(join(tmpdir(),'ss-test-')),'test.sqlite')
 const {db,call,client}=local(t,file)
 let u=await demo(call)
 const p=entryFor(u),n=balance(u,p.wallet),foreign=await demo(client())
 await call('entry',{...p,wallet:foreign.wallets[0].id},400)
 assert.equal(balance((await call('state')).user,p.wallet),n)
 u=(await call('entry',p)).user
 assert.equal(balance(u,p.wallet),n-2870)
 const second=connect(file)
 assert.equal(second.prepare('SELECT cents FROM transactions WHERE description=?').get('Bus pass').cents,2870);second.close()
 const id=u.entries.at(-1).id
 u=(await call('entry',{...p,id,type:'Income',amount:'13'})).user
 assert.equal(balance(u,p.wallet),n+1300)
 const invalid=await call('entry',{...p,amount:'-2',date:'2026-02-31',description:''},400)
 assert.equal(Object.keys(invalid.fields).length,3)
 await call('deleteEntry',{id},400)
 u=(await call('deleteEntry',{id,confirm:true})).user
 assert.equal(balance(u,p.wallet),n)
 assert.equal(db.prepare('SELECT count(*) AS n FROM transactions WHERE description=?').get('Bus pass').n,0)
})
test('Category removal, wallet CRUD, profile and preferences',async t=>{
 const {call}=local(t)
 let u=await demo(call)
 await call('wallet',{name:'Test',opening:'12.50'})
 u=(await call('state')).user
 const w=u.wallets.at(-1)
 await call('wallet',{id:w.id,name:'Other cash',opening:50})
 await call('deleteWallet',{id:w.id,confirm:true})
 await call('category',{name:'Travel'})
 await call('category',{name:'TRAVEL'},400)
 await call('entry',entryFor(u,{category:'Travel'}))
 await call('category',{old:'Travel',name:'Traveling'})
 u=(await call('deleteCategory',{old:'Traveling',confirm:true})).user
 assert.equal(u.entries.at(-1).category,'Other')
 await call('profile',{name:'New name',currency:'EUR'})
 await call('preferences',{lang:'العربية',theme:'Dark',dateFormat:'YYYY-MM-DD'})
 await call('signout')
 u=await demo(call);assert.equal(u.theme,'Dark');assert.equal(u.currency,'EUR')
})
test('Recurring monthly anchors, weekly catch-up and stopping preserve history',async t=>{
 const {call,db}=local(t)
 let u=await demo(call)
 assert.equal(nextDue({period:'Monthly',anchor:31},'2028-01-31'),'2028-02-29')
 u=(await call('entry',entryFor(u,{period:'Weekly',date:addDays(today(),-14)}))).user
 const id=u.rules[0].id
 schedule(db);schedule(db)
 u=(await call('stop',{id,confirm:true})).user
 assert.equal(u.entries.filter(x=>x.rule===id).length,3);assert(!u.rules.length)
})
test('CSV preview, quoted comma, duplicate and invalid row, confirmation and history',async t=>{
 const {call}=local(t)
 let u=await demo(call)
 const csv='date,amount,category,description\n'+today()+',19,Food,"Meal, lunch"\n'+today()+',19,Food,"Meal, lunch"\nwrong,-1,Bills,No'
 const p={csv,wallet:u.wallets[0].id,file:'test.csv'}
 const preview=await call('preview',p)
 assert.deepEqual(preview.preview.map(x=>x.status),['Ready','Duplicate','Rejected'])
 assert.equal(preview.preview[2].number,4);assert.equal(preview.user.entries.length,u.entries.length)
 await call('import',p,400)
 const r=await call('import',{...p,confirm:true})
 assert.equal(r.user.history[0].imported,1)
 assert.equal((await call('preview',p)).preview[0].status,'Duplicate')
 const q=await call('search',{q:'meal,',type:'Expense',category:'Food',sort:'Amount ascending'})
 assert.equal(q.rows.length,1)
 assert((await call('export',interval(month()))).csv.includes('"Meal, lunch"'))
 await call('export',interval('2001-01'),400)
})
test('Budget alerts at 80%, strictly beyond 100%, preferences and no duplicates',async t=>{
 const {call}=local(t)
 let u=await demo(call)
 const p={month:month(),category:'Health',limit:'100'}
 await call('budget',p);await call('budget',p,400)
 for(const [amount,count,color] of [[80,1,'orange'],[20,1,'orange'],[1,2,'red'],[4,2,'red']]){
  u=(await call('entry',entryFor(u,{category:'Health',amount}))).user
  assert.equal(usage(u,u.budgets.at(-1)).color,color)
  assert.equal(u.alerts.filter(n=>n.text.includes('Health')).length,count)
 }
 const id=u.alerts[0].id
 await call('read',{id});await call('clear',{id})
 u=(await call('mute',{category:'Health'})).user
 assert.equal(u.alerts.filter(n=>n.text.includes('Health')).length,1)
})
test('Insufficient history, strict anomaly threshold, decision and tip projection',async t=>{
 const u=seed().users[0]
 u.entries=Array.from({length:10},(_,i)=>({date:month()+'-01',type:'Expense',amount:1000,category:'Food',id:String(i)}))
 assert.equal(flags(u).length,0)
 u.entries.push({...u.entries[0],id:'last',amount:1001})
 assert.equal(flags(u)[0].id,'last')
 u.entries.length=9
 assert(!insights(u,month()).eligible)
 const {call}=local(t),person=await demo(call),flag=flags(person)[0]
 assert.equal((await call('flag',{id:flag.id,action:'Confirmed'})).user.entries.find(x=>x.id===flag.id).decision,'Confirmed')
 const view=insights(person,month());assert.equal(view.saving,Math.round(view.top.amount*.1))
 assert.equal(report(person,interval(month())).top.length,3)
})
test('Goal and wallet update in one commit, insufficient funds leave balances intact',async t=>{
 const {call}=local(t)
 await demo(call)
 let u=(await call('goal',{name:'Book',target:90,due:today()})).user
 const wallet=u.wallets[1].id,goal=u.goals.at(-1).id,n=balance(u,wallet)
 await call('contribute',{goal,wallet,amount:9999999},400)
 u=(await call('contribute',{goal,wallet,amount:90})).user
 assert.equal(balance(u,wallet),n-9000);assert.equal(saved(u.goals.at(-1)),9000)
})
test('Access checks, audit, suspension and snapshot restoration',async t=>{
 const {call}=local(t)
 const u=await demo(call)
 await call('backup',{},400);await call('signout')
 const admin=await call('demo',{role:'Administrator'})
 const b=(await call('backup')).backups[0]
 await call('suspend',{id:u.id})
 assert((await call('state')).users.find(x=>x.id===u.id).suspended)
 await call('restore',{id:b.id,confirm:true})
 const s=await call('state')
 assert(!s.users.find(x=>x.id===u.id).suspended)
 assert(s.audit.some(x=>x.action.startsWith('Restored')))
 assert.equal(s.user.role,'Administrator');assert(!JSON.stringify(s).includes('"hash"'))
})

