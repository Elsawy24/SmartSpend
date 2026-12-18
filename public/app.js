import {execute} from './src/api.js'
import {today,month,addDays,sum,defaults} from './src/core.js'
import {balance,saved} from './src/wallets.js'
import {flags,insights} from './src/insights.js'
import {search} from './src/ledger.js'
import {usage} from './src/budgets.js'
import {interval,report,csv} from './src/reports.js'
const app=document.querySelector('#app')
const standalone=false
const prototype=standalone||location.pathname==='/prototype'
const film=location.pathname==='/demo'
let S={},U=null,M=month(),pageName='Dashboard',edit=null,auth='signin',filter={},period=interval(M),cmp=[month(-1),M],batch=null,pg=0,noticeTimer,query={},userSearch='',startToken=location.hash.startsWith('#reset/')?location.hash.slice(7):''
if(startToken)auth='reset'
let mem=null
async function request(action,p={}){
 if(prototype){
  let base=mem
  try{base=JSON.parse(localStorage.getItem('smartspend-prototype-1'))||base}catch{}
  try{
   const result=await execute(base,action,p)
   mem=result.db
   try{localStorage.setItem('smartspend-prototype-1',JSON.stringify(mem))}catch{}
   return result.response
  }catch(e){return {error:e.message,field:e.field,fields:e.fields}}
 }
 const r=await fetch(film?'/film-api':'/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,p})})
 return r.json()
}
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const paths={
 Dashboard:'M3 3h7v8H3zM14 3h7v5h-7zM3 15h7v6H3zM14 12h7v9h-7z',
 Transactions:'M3 7h17l-4-4m4 14H3l4 4m-4-4 4-4M20 7l-4 4',
 Wallets:'M20 8V5H5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h16V9H5a2 2 0 0 1-2-2m18 6h-6v4h6',
 Budgets:'M12 3v9h9a9 9 0 1 1-9-9ZM16 3v5h5a8 8 0 0 0-5-5Z',
 Goals:'M12 2a10 10 0 1 0 .01 0M12 6a6 6 0 1 0 .01 0M12 12l7-7',
 Reports:'M4 20V10h3v10zm7 0V4h3v16zm7 0v-7h3v7z',
 Insights:'M13 2l-2.5 7-7 2.5 7 2.5 2.5 7 2.5-7 6-2.5-6-2.5zM4 3v4m-2-2h4',
 Compare:'M3 3v18h18M6 15l4-5 4 3 6-8',Import:'M12 3v12m-5-5 5 5 5-5M3 15v6h18v-6',
 Categories:'M3 3h9l9 9-9 9-9-9ZM8 8h.1',Alerts:'M3 17h18l-2-4V9a7 7 0 0 0-14 0v4zm7 3h4',
 Settings:'M3 7h6m4 0h8M3 17h11m4 0h3M9 5h4v4H9zM14 15h4v4h-4z',
 Users:'M11 12a4 4 0 1 0-.01 0M3 21v-2a7 5 0 0 1 14 0v2M17 5q7 3 0 6m2 4q3 1 3 6',
 Activity:'M2 13h5l3-9 4 16 3-7h5',Backups:'M4 10a8 8 0 1 1 1 7M4 4v6h6M12 7v6l4 2',
 Recurring:'M4 9q5-10 15-3l2 3m0-5v5h-5M20 15q-5 10-15 3l-2-3m0 5v-5h5',
}
const icon=k=>`<svg aria-hidden="true" class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]||paths.Settings}"/></svg>`
const brand=`<div class="brand"><svg viewBox="0 0 40 40"><rect width="40" height="40" rx="13" fill="#d6f48b"/><path d="M29 10H16a6 6 0 0 0 0 12h8a4 4 0 0 1 0 8H10M20 6v5m0 19v4" stroke="#134536" stroke-width="4" stroke-linecap="round" fill="none"/></svg>SmartSpend</div>`
const money=n=>esc(U?.currency||'EGP')+' '+(n/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
function fmt(s){if(!s)return '—';const [y,m,d]=s.slice(0,10).split('-');return U?.dateFormat==='YYYY-MM-DD'?s.slice(0,10):U?.dateFormat==='MM/DD/YYYY'?m+'/'+d+'/'+y:d+'/'+m+'/'+y}
const labelMonth=m=>new Date(m+'-01T00:00:00Z').toLocaleString(U?.lang==='العربية'?'ar-EG':'en-GB',{month:'short',year:'numeric',timeZone:'UTC'})
const pct=x=>+(100*x).toFixed(1)+'%'
const button=(label,action,id='',cls='')=>`<button type="button" data-act="${action}" data-id="${esc(id)}" class="${cls}">${label}</button>`
const nav=(to,text=to,cls='text')=>button(text,'go',to,cls)
const control=(name,title,inner)=>`<label>${esc(title)}${inner}<span class="fieldErr" data-field="${name}"></span></label>`
const input=(name,title,type='text',value='',extra='')=>control(name,title,`<input name="${name}" type="${type}" value="${esc(value)}" ${extra}>`)
const select=(name,title,options,value='')=>control(name,title,`<select name="${name}">${options.map(x=>{const [v,t]=Array.isArray(x)?x:[x,x];return `<option value="${esc(v)}" ${v===value?'selected':''}>${esc(t)}</option>`}).join('')}</select>`)
const amount=(k,t,n)=>input(k,t,'number',n==null?'':(n/100).toFixed(2),'step="0.01" inputmode="decimal"')
const dateField=(k,t,d)=>input(k,t,'date',d)
const hidden=(k,v)=>`<input type="hidden" name="${k}" value="${esc(v)}">`
const form=(action,fields,submit,cls='fields')=>`<form data-form="${action}" class="${cls}" novalidate>${fields}<button class="primary">${submit}</button><span class="err" role="alert"></span></form>`
const panel=(title,content,cls='')=>`<article class="panel ${cls}">${title?'<h2>'+title+'</h2>':''}${content}</article>`
const table=(cols,rows,empty='No records yet.')=>rows.length?`<div class="scroll"><table><thead><tr>${cols.map(x=>'<th>'+x+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`:`<div class="empty">${empty}</div>`
const stat=(name,value,caption,feature=false)=>`<div class="stat ${feature?'feature':''}"><b>${name}</b><div class="num">${value}</div><small>${caption}</small></div>`
const row=(a,b)=>`<div class="line"><div>${a}</div><div class="flex">${b}</div></div>`
const bar=(x,color='green')=>`<div class="rail"><i class="${color}" style="width:${Math.max(0,Math.min(100,x*100))}%"></i></div>`
const colors=['#178163','#e7a044','#7f8eda','#e07055','#77c5b7','#a280be','#79954a','#4484ab']
const dot=(i,k)=>`<span><i class="dot" style="background:${colors[i%colors.length]}"></i>${esc(k)}</span>`
const actions=(id,del)=>button('Edit','edit',id,'sm')+button('Delete',del,id,'sm danger')
const formHeading=(a,b)=>`<div class="between"><h2>${edit?b:a}</h2>${edit?button('Cancel','cancel','','text'):''}</div>`
const wallets=()=>U.wallets.map(w=>[w.id,w.name])
const category=(v)=>select('category','Category',U.categories,v)
function login(){
 const signup=auth==='signup',forgot=auth==='forgot',reset=auth==='reset',normal=auth==='signin'
 const title={signin:'Welcome back',signup:'Create an account',forgot:'Reset your password',reset:'Choose a new password'}[auth]
 return `<div class="auth"><section class="cover">${brand}<div><h1>Every expense.<br><span>One clear view.</span></h1><p>Keep your wallets, monthly budgets and savings goals together. See where your money goes, one day at a time.</p></div>
 <svg class="art" viewBox="0 0 480 240" aria-hidden="true" fill="none"><defs><pattern id="dots" width="17" height="17" patternUnits="userSpaceOnUse"><circle cx="8" cy="8" r="1.15" fill="#689480"/></pattern></defs><rect width="480" height="240" fill="url(#dots)" opacity=".6"/><g transform="rotate(-8 190 120)"><rect x="37" y="33" width="281" height="163" rx="21" fill="#d8f68d"/><rect x="60" y="54" width="42" height="32" rx="7" fill="#91bf64"/><path d="M60 70H102M81 54V86" stroke="#d8f68d"/><path d="M61 152H135M61 169H165" stroke="#204d39" stroke-width="8" stroke-linecap="round"/><circle cx="267" cy="65" r="15" fill="#598f54"/><circle cx="285" cy="65" r="15" fill="#204d39"/></g><rect x="194" y="78" width="253" height="148" rx="20" fill="#fffef5"/><path d="M216 105H282" stroke="#173d33" stroke-width="8" stroke-linecap="round"/><path d="M215 199H426M215 163H426M215 127H426" stroke="#deeadf"/>${[27,53,38,63,49,89].map((v,i)=>`<rect x="${222+i*35}" y="${199-v}" width="19" height="${v}" rx="5" fill="${i===5?'#f1aa55':'#1f8667'}"/>`).join('')}<circle cx="421" cy="61" r="32" fill="#ffb35f"/><path d="M408 62l8 8 18-19" stroke="#153e33" stroke-width="5" stroke-linecap="round"/></svg>
 <small>SMARTSPEND &nbsp; / &nbsp; CSE251</small></section><div class="join stack">${brand}<div class="kicker">${prototype?'Interactive prototype':'Personal workspace'}</div><h1>${title}</h1>
 ${form(auth,(signup?input('name','Full name'):'')+(reset?hidden('token',startToken):input('email','Email address','email','','autocomplete="email"'))+(forgot?'':input('password',signup||reset?'Password · 8 or more characters':'Password','password')),{signin:'Sign in',signup:'Create account',forgot:'Send reset link',reset:'Save password'}[auth],'stack')}
 ${normal?`<div class="between">${button('Create account','auth','signup','text')}${button('Forgot password?','auth','forgot','text')}</div><div class="divider">Explore sample data</div><div class="flex">${button(icon('Wallets')+' User demo','demo','User','sub')}${button(icon('Users')+' Admin demo','demo','Administrator')}</div>`:button('Back to sign in','auth','signin','text')}
 ${S.mail?panel('Local demo mailbox','<p>'+esc(S.mail.email)+'</p>'+button('Open reset link','openReset','','text')):''}
 <small>Classroom demo · Use fictional information. This browser has its own workspace. ${prototype?'Changes stay in this browser.':'Data is saved in SQLite.'}</small>
 <div class="between">${button('Reset sample workspace','restart','','text sm')}${prototype?'':`<a href="./prototype">UI prototype ↗</a>`}</div></div></div>`
}
function chart(lineMode=false){
 const ms=Array.from({length:6},(_,i)=>month(i-5,M))
 const ds=ms.map(m=>report(U,interval(m)))
 const keys=lineMode?U.categories.filter(k=>ds.some(d=>d.groups.some(g=>g.cat===k))):['Income','Expenses']
 const values=keys.map((k,j)=>ds.map(d=>lineMode?(d.groups.find(g=>g.cat===k)?.amount||0):j?d.spent:d.income))
 const max=Math.max(100,...values.flat()),x=i=>73+i*82,y=n=>180-156*n/max
 const axis=[0,.25,.5,.75,1].map(v=>`<path d="M54 ${y(v*max)}H524" stroke="var(--edge)" stroke-dasharray="4 4"/><text x="46" y="${y(v*max)+4}" text-anchor="end">${new Intl.NumberFormat('en',{notation:'compact'}).format(v*max/100)}</text>`).join('')
 return `<svg class="chart" viewBox="0 0 535 216" dir="ltr" role="img" aria-label="Six month trend">${axis}${ms.map((m,i)=>`<text x="${x(i)+13}" y="205" text-anchor="middle">${labelMonth(m).split(' ')[0]}</text>`).join('')}${values.map((v,j)=>{
 const color=colors[j%colors.length]
 const curve=lineMode?`<polyline points="${v.map((n,i)=>[x(i)+13,y(n)].join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="2.6"/>`:''
 return curve+v.map((n,i)=>`<g fill="${color}"><title>${esc(keys[j])} · ${labelMonth(ms[i])} · ${money(n)}</title>${lineMode?`<circle cx="${x(i)+13}" cy="${y(n)}" r="4"/>`:`<rect x="${x(i)-5+j*20}" y="${y(n)}" width="16" rx="4" height="${180-y(n)}"/>`}</g>`).join('')
 }).join('')}</svg><div class="flex legend">${keys.map((k,i)=>dot(i,k)).join('')}</div>`
}
function donut(d){
 if(!d.spent)return '<p class="empty">No expenses this month.</p>'
 let prev=0
 const slices=d.groups.map((g,i)=>{const start=prev;prev+=g.amount/d.spent*100;return colors[i%colors.length]+' '+start+'% '+prev+'%'}).join(',')
 return `<div class="donut"><div role="img" aria-label="Expenses by category" class="ring" style="background:conic-gradient(${slices})"><div class="hole"><b>${d.groups.length}</b><small>Categories</small></div></div><div class="stack legend">${d.groups.map((g,i)=>`<div class="between">${dot(i,g.cat)}<b>${pct(g.amount/d.spent)}</b></div>`).join('')}</div></div>`
}
function ledgerTable(rows,manage=false){
 const flagged=new Set(flags(U).map(e=>e.id))
 return table(['Description','Date','Category','Wallet','Amount',...(manage?['Actions']:[])],rows.map(e=>[
 '<b>'+esc(e.description)+'</b>'+(flagged.has(e.id)?'<small class="down">'+(e.decision||'Unusual')+'</small>':''),
 fmt(e.date),esc(e.category),esc(U.wallets.find(w=>w.id===e.wallet)?.name),
 `<b class="${e.type==='Income'?'up':''}">${e.type==='Income'?'+':'−'} ${money(e.amount)}</b>`,...(manage?[actions(e.id,'deleteEntry')]:[])
 ]),'No transactions in this range.')
}
function stats(d){return '<div class="three">'+stat('Net balance',money(d.net),'Income less expenses',true)+stat('Income',money(d.income),'Total received')+stat('Expenses',money(d.spent),'Total spent')+'</div>'}
function dashboard(){
 const d=report(U,interval(M))
 return stats(d)+'<div class="split">'+panel('Cash flow',chart())+panel('Spending by category',donut(d))+'</div>'+panel('',`<div class="between"><h2>Recent transactions</h2>${nav('Transactions','View all →')}</div>${ledgerTable(d.rows.slice(0,5))}`,'stack')
}
function ledgerPage(){
 const r=U.entries.find(x=>x.id===edit)||{}
 const rows=search(U,filter)
 return panel('',formHeading('Add a transaction','Edit transaction')+form('entry',hidden('id',r.id)+select('type','Type',['Expense','Income'],r.type)+amount('amount','Amount',r.amount)+dateField('date','Date',r.date||today())+category(r.category)+select('wallet','Wallet',wallets(),r.wallet)+input('description','Description or source','text',r.description)+(edit?'':select('period','Repeat',['Once','Weekly','Monthly'])),edit?'Save changes':'Save entry'),'stack')+
 panel('',`<div class="between"><h2>All entries · ${rows.length}</h2>${button('Clear filters','resetFilter','','text')}</div>`+
 form('search',input('q','Keyword','search',filter.q)+dateField('from','From',filter.from)+dateField('to','To',filter.to)+select('category','Category',[['','All categories'],...U.categories],filter.category)+select('type','Type',[['','All types'],'Expense','Income'],filter.type)+select('wallet','Wallet',[['','All wallets'],...wallets()],filter.wallet)+select('sort','Sort by',['Date descending','Date ascending','Amount descending','Amount ascending'],filter.sort),'Apply filters')+ledgerTable(rows.slice(pg*15,pg*15+15),true)+pager(rows.length,15),'stack')
}
function pager(n,size){
 return n<=size?'':`<div class="between">${pg?button('← Previous','page',pg-1):'<span></span>'}<small>${pg+1} / ${Math.ceil(n/size)}</small>${(pg+1)*size<n?button('Next →','page',pg+1):'<span></span>'}</div>`
}
function walletPage(){
 const w=U.wallets.find(x=>x.id===edit)||{}
 return panel('',formHeading('Add a wallet','Edit wallet')+form('wallet',hidden('id',w.id)+input('name','Wallet name','text',w.name)+amount('opening','Opening balance',w.opening??0),'Save wallet'),'stack')+'<div class="three">'+U.wallets.map((x,i)=>panel('',stat(esc(x.name),money(balance(U,x.id)),'Opening balance · '+money(x.opening),i===0)+'<div class="flex">'+actions(x.id,'deleteWallet')+'</div>','stack')).join('')+'</div>'
}
function categoriesPage(){
 return panel('',formHeading('New category','Rename category')+form('category',hidden('old',edit)+input('name','Category name','text',edit),'Save category')+'<small>Deleting a custom category moves its entries to Other and removes its budget limits.</small>','stack')+panel('Categories',U.categories.map(x=>row(esc(x),defaults.includes(x)?'<small>Default</small>':actions(x,'deleteCategory'))).join(''))
}
function budgetPage(){
 const b=U.budgets.find(x=>x.id===edit)||{}
 return panel('',formHeading('New monthly budget','Edit budget')+form('budget',hidden('id',b.id)+category(b.category)+input('month','Month','month',b.month||M)+amount('limit','Monthly limit',b.limit),'Save budget'),'stack')+
 '<div class="grid">'+(U.budgets.filter(x=>x.month===M).map(x=>{
  const v=usage(U,x)
  return panel('',`<div class="between"><h2>${esc(x.category)}</h2><b>${pct(v.ratio)}</b></div>${bar(v.ratio,v.color)}<p>${money(v.spent)} / ${money(x.limit)}</p>${row('Remaining',money(v.left))}${row('Daily allowance',money(v.daily))}${row('',actions(x.id,'deleteBudget'))}`)
 }).join('')||'<p>No budgets this month.</p>')+'</div>'
}
function alertPage(){
 return '<div class="grid">'+panel('Notifications',U.alerts.map(x=>row(`<b>${esc(x.text)}</b><small>${fmt(x.date)}</small>`,(x.read?'<small>Read</small>':button('Mark read','read',x.id,'sub sm'))+button('Delete','clear',x.id,'sm'))).join('')||'<p>You have no notifications.</p>')+
 panel('Alert preferences',U.categories.map(x=>row(esc(x),button(U.mute.includes(x)?'Disabled':'Enabled','mute',x,U.mute.includes(x)?'sm':'sub sm'))).join(''))+'</div>'
}
function goalPage(){
 return panel('New goal',form('goal',input('name','Goal name')+amount('target','Target amount')+dateField('due','Target date',month(3)+'-01'),'Create goal'))+'<div class="grid">'+U.goals.map(x=>{
  const v=saved(x)
  return panel('',`<div class="between"><h2>${esc(x.name)}</h2><span class="chip">${v>=x.target?'Achieved':pct(v/x.target)}</span></div><small>${fmt(x.due)} · ${money(x.target)}</small>${bar(v/x.target)}${row('Saved',money(v))}${row('Remaining',money(Math.max(0,x.target-v)))}${v>=x.target?'':form('contribute',hidden('goal',x.id)+select('wallet','From wallet',wallets())+amount('amount','Contribution'),'Add contribution')}`,'stack')
 }).join('')+'</div>'
}
function compare(){
 const [a,b]=cmp.map(m=>report(U,interval(m)).spent)
 return panel('Compare two months',form('compare',input('first','First month','month',cmp[0])+input('second','Second month','month',cmp[1]),'Compare'))+'<div class="three">'+stat(labelMonth(cmp[0]),money(a),'Expenses')+stat(labelMonth(cmp[1]),money(b),'Expenses')+stat('Change',money(b-a),a?pct((b-a)/a):'No percentage with a zero baseline',true)+'</div>'+panel('Category trends · six months to '+labelMonth(M),chart(true))
}
function reportsPage(){
 const d=report(U,period)
 return panel('',`<div class="between"><h2>Report period</h2><div class="flex">${button('Last 7 days','week','','sm')}${button('Selected month','monthly','','sm')}</div></div>`+form('report',dateField('from','From',period.from)+dateField('to','To',period.to),'Preview report'),'stack')+
 (d.rows.length?stats(d)+'<div class="grid">'+panel('Spending by category',d.groups.map(g=>row(esc(g.cat),money(g.amount))).join('')||'<p>No expenses.</p>')+panel('Top three expenses',d.top.map(x=>row(esc(x.description),money(x.amount))).join('')||'<p>No expenses.</p>')+'</div>'+panel('',`<div class="between"><h2>Preview · ${d.rows.length} entries</h2>${button('Export CSV','export','','primary')}</div>`+ledgerTable(d.rows),'stack'):'<p>No transactions in the selected range.</p>')
}
function insightPage(){
 const v=insights(U,M),unusual=flags(U).filter(e=>e.date.startsWith(M))
 return (v.eligible?'<div class="grid">'+stat('Largest category',v.total?esc(v.top.cat):'—',pct(v.top.share)+' of monthly spending',true)+
 (v.tip?panel('Savings suggestion',`<p>A 10% reduction in ${esc(v.top.cat)} would save <b>${money(v.saving)}</b> per month or <b>${money(3*v.saving)}</b> over three months.</p>${button('Dismiss suggestion','dismissTip',M,'text')}`):panel('Suggestions','<p>No active suggestion.</p>'))+'</div>'+
 panel('Monthly breakdown',table(['Category','Spent','Share','Previous month','Change'],v.groups.map(x=>[esc(x.cat),money(x.amount),pct(x.share),money(x.old),money(x.delta)]))):panel('More data is needed','<p>Add at least 10 transactions in this month to see the breakdown.</p>'))+
 panel('Unusual expenses','<p>Each amount is compared with the mean plus two standard deviations of at least ten earlier expenses in the same category.</p>'+ (unusual.map(x=>row(`<b>${esc(x.description)} · ${money(x.amount)}</b><small>${x.n} earlier entries · threshold ${money(x.limit)}</small>`,x.decision||button('Confirm','confirmFlag',x.id,'sub sm')+button('Dismiss','dismissFlag',x.id,'sm'))).join('')||'<div class="empty">No unusual expenses.</div>'))
}
function importPage(){
 const rows=batch?.rows||[],n=k=>rows.filter(r=>r.status===k).length
 return panel('Upload transactions',`<p>Use date (YYYY-MM-DD), amount, category and description. An optional type column accepts Income or Expense. Each file goes into one wallet.</p>${button('Download sample CSV','example','','text')}`+form('preview',input('file','CSV file','file','','accept=".csv,text/csv"')+select('wallet','Wallet',wallets()),'Preview rows'),'stack')+
 (batch?panel('Preview · '+esc(batch.file),`<div class="between"><p>${n('Ready')} ready · ${n('Duplicate')} duplicates · ${n('Rejected')} rejected</p>${button('Confirm import','import','','primary')}</div>`+table(['Row','Description','Amount','Status','Reason'],rows.map(r=>[r.number,esc(r.item?.description||'—'),r.item?money(r.item.amount):'—',r.status,esc(r.reason)])),'stack'):'')+
 panel('Import history',table(['File','Date','Imported','Rejected','Duplicates'],U.history.map(h=>[esc(h.file),fmt(h.date),h.imported,h.rejected,h.duplicates])))
}
function settingsPage(){
 return '<div class="grid">'+panel('Profile',`<small>${esc(U.email)}</small>`+form('profile',input('name','Full name','text',U.name)+select('currency','Display currency',['EGP','USD','EUR','SAR','AED','GBP'],U.currency),'Save profile','stack')+'<small>The currency label changes without converting amounts.</small>','stack')+
 panel('Preferences',form('preferences',select('theme','Theme',['Light','Dark'],U.theme)+select('lang','Language',['English','العربية'],U.lang)+select('dateFormat','Date format',['DD/MM/YYYY','MM/DD/YYYY','YYYY-MM-DD'],U.dateFormat),'Save preferences','stack'))+
 panel('Change password',form('changePassword',input('current','Current password','password')+input('password','New password','password'),'Update password','stack'))+
 (U.role==='User'?panel('Delete account','<p>This permanently removes this account and its records from the demo workspace.</p>'+button('Delete my account','deleteSelf','','danger'),'stack'):'')+'</div>'
}
function usersPage(){
 const rows=S.users.filter(x=>(x.name+' '+x.email).toLowerCase().includes(userSearch.toLowerCase()))
 return panel('User accounts',form('users',input('q','Name or email','search',userSearch),'Search')+table(['Account','Role','Status','Actions'],rows.slice(pg*5,pg*5+5).map(x=>[esc(x.name)+'<small>'+esc(x.email)+'</small>',x.role,x.suspended?'Suspended':'Active',x.role==='User'?button(x.suspended?'Reactivate':'Suspend',x.suspended?'activate':'suspend',x.id,'sm')+button('Delete','deleteUser',x.id,'sm danger'):'—']))+pager(rows.length,5),'stack')
}
function adminPage(){
 const days=Array.from({length:7},(_,i)=>addDays(today(),i-6)),max=Math.max(1,...Object.values(S.daily))
 return '<div class="three">'+stat('Total accounts',S.users.length,'All roles',true)+stat('New accounts',S.users.filter(x=>x.created>=days[0]).length,'Last seven days')+stat('Transactions today',S.daily[today()]||0,'All personal accounts')+'</div>'+panel('Transactions by day',days.map(d=>row(fmt(d),'<div style="width:145px">'+bar((S.daily[d]||0)/max)+'</div><b>'+(S.daily[d]||0)+'</b>')).join(''))+panel('Latest activity',S.audit.slice(0,4).map(e=>row(esc(e.actor),esc(e.action))).join(''))
}
const pages={Dashboard:dashboard,Transactions:ledgerPage,Wallets:walletPage,Categories:categoriesPage,Budgets:budgetPage,Alerts:alertPage,Goals:goalPage,Compare:compare,Reports:reportsPage,Insights:insightPage,Import:importPage,Settings:settingsPage,
 Recurring:()=>panel('Recurring transactions',table(['Description','Schedule','Next date','Amount',''],U.rules.map(r=>[esc(r.description),r.period,fmt(r.due),money(r.amount),button('Stop','stop',r.id,'sm danger')]),'Choose Weekly or Monthly when adding a transaction.')+nav('Transactions','Add a transaction →')),
 Overview:adminPage,Users:usersPage,
 Activity:()=>panel('Audit history',form('audit',select('user','User',[['','All users'],...S.users.map(x=>[x.id,x.name])],query.user)+dateField('from','From',query.from)+dateField('to','To',query.to),'Filter log')+table(['Action','By','Date','UTC'],S.audit.filter(x=>(!query.user||query.user===x.user)&&(!query.from||x.at.slice(0,10)>=query.from)&&(!query.to||x.at.slice(0,10)<=query.to)).map(x=>[esc(x.action),esc(x.actor),fmt(x.at),x.at.slice(11,19)])),'stack'),
 Backups:()=>panel('Workspace backups','<p>Daily snapshots and manual copies retain the most recent seven versions. Restoring replaces the accounts and transactions in this workspace.</p><div>'+button('Create backup','backup','','primary')+'</div>'+table(['Snapshot (UTC)','Accounts','Recovery'],S.backups.map(x=>[esc(x.time.slice(0,19).replace('T',' ')),x.count,button('Restore','restore',x.id,'sm')])),'stack')
}
const translations={
'Dashboard':'لوحة التحكم','Transactions':'المعاملات','Wallets':'المحافظ','Categories':'الفئات','Budgets':'الميزانيات','Goals':'الأهداف','Recurring':'المعاملات المتكررة','Import':'استيراد','Alerts':'التنبيهات','Insights':'تحليل الإنفاق','Reports':'التقارير','Compare':'مقارنة','Settings':'الإعدادات','Sign out':'تسجيل الخروج','Overview':'نظرة عامة','Activity':'سجل النشاط','Backups':'النسخ الاحتياطية','Users':'المستخدمون','Administrator':'المسؤول','User':'مستخدم',
'Income':'الدخل','Expense':'مصروف','Expenses':'المصروفات','Net balance':'صافي الرصيد','Cash flow':'التدفق النقدي','Spending by category':'الإنفاق حسب الفئة','Recent transactions':'أحدث المعاملات','View all →':'عرض الكل','Total received':'إجمالي الدخل','Total spent':'إجمالي المصروفات','Income less expenses':'الدخل بعد المصروفات','Add entry':'إضافة معاملة','Personal workspace':'مساحة شخصية','Admin workspace':'مساحة الإدارة','Manage':'الإدارة','Explore':'التحليل','Preferences':'التفضيلات','Theme':'المظهر','Language':'اللغة','Date format':'تنسيق التاريخ','Save preferences':'حفظ التفضيلات','Save profile':'حفظ الملف الشخصي','Full name':'الاسم الكامل','Display currency':'عملة العرض','Profile':'الملف الشخصي','Light':'فاتح','Dark':'داكن',
'Update password':'تحديث كلمة المرور','Change password':'تغيير كلمة المرور','Current password':'كلمة المرور الحالية','New password':'كلمة المرور الجديدة','Delete account':'حذف الحساب','Delete my account':'حذف حسابي','Description':'الوصف','Date':'التاريخ','Category':'الفئة','Wallet':'المحفظة','Amount':'المبلغ','Actions':'الإجراءات','Type':'النوع','Add a transaction':'إضافة معاملة','Edit transaction':'تعديل المعاملة','Save entry':'حفظ المعاملة','Save changes':'حفظ التغييرات','Cancel':'إلغاء','Repeat':'التكرار','Once':'مرة واحدة','Weekly':'أسبوعياً','Monthly':'شهرياً','Description or source':'الوصف أو المصدر','Edit':'تعديل','Delete':'حذف','Keyword':'كلمة البحث','Apply filters':'تطبيق الفلاتر','Clear filters':'إزالة الفلاتر','From':'من','To':'إلى','All categories':'جميع الفئات','All types':'جميع الأنواع','All wallets':'كل المحافظ','Sort by':'ترتيب حسب','Date descending':'الأحدث','Date ascending':'الأقدم','Amount ascending':'الأقل مبلغاً','Amount descending':'الأكبر مبلغاً',
'Add a wallet':'إضافة محفظة','Edit wallet':'تعديل المحفظة','Wallet name':'اسم المحفظة','Opening balance':'الرصيد الافتتاحي','Save wallet':'حفظ المحفظة','New monthly budget':'ميزانية شهرية جديدة','Month':'الشهر','Monthly limit':'الحد الشهري','Save budget':'حفظ الميزانية','Remaining':'المتبقي','Daily allowance':'المتاح يوميًا','New goal':'هدف جديد','Target amount':'المبلغ المستهدف','Target date':'التاريخ المستهدف','Goal name':'اسم الهدف','Create goal':'إنشاء هدف','Add contribution':'إضافة مبلغ','Contribution':'المساهمة','Saved':'المدخر','From wallet':'من المحفظة','Achieved':'تم تحقيق الهدف','Notifications':'الإشعارات','Alert preferences':'تفضيلات التنبيهات','Enabled':'مفعّل','Disabled':'معطّل','Mark read':'تحديد كمقروء','Read':'مقروء','New category':'فئة جديدة','Category name':'اسم الفئة','Save category':'حفظ الفئة','Default':'افتراضي','Recurring transactions':'المعاملات المتكررة','Schedule':'التكرار','Next date':'التاريخ القادم','Stop':'إيقاف','Compare two months':'مقارنة شهرين','First month':'الشهر الأول','Second month':'الشهر الثاني','Change':'التغيير','Report period':'فترة التقرير','Preview report':'معاينة التقرير','Last 7 days':'آخر سبعة أيام','Selected month':'الشهر المختار','Top three expenses':'أكبر ثلاثة مصروفات','Export CSV':'تصدير CSV','Upload transactions':'رفع المعاملات','Download sample CSV':'تحميل نموذج CSV','CSV file':'ملف CSV','Preview rows':'معاينة الصفوف','Import history':'سجل الاستيراد','Imported':'تم استيرادها','Rejected':'مرفوضة','Duplicates':'مكررة','File':'الملف','No records yet.':'لا توجد سجلات بعد.','Unusual expenses':'مصروفات غير معتادة','Largest category':'أكبر فئة','Savings suggestion':'اقتراح للادخار','Dismiss suggestion':'إخفاء الاقتراح','Monthly breakdown':'التوزيع الشهري','Share':'النسبة','Spent':'المصروف','Previous month':'الشهر السابق','Confirm':'تأكيد','Dismiss':'إخفاء','Food':'الطعام','Transportation':'المواصلات','Health':'الصحة','Shopping':'التسوق','Bills':'الفواتير','Entertainment':'الترفيه','Other':'أخرى','Search':'البحث','Account':'الحساب','Role':'الدور','Suspend':'إيقاف','Reactivate':'تفعيل','Active':'نشط','Suspended':'موقوف','User accounts':'حسابات المستخدمين','Name or email':'الاسم أو البريد','Status':'الحالة','Total accounts':'إجمالي الحسابات','New accounts':'حسابات جديدة','Transactions today':'معاملات اليوم','Transactions by day':'المعاملات اليومية','Latest activity':'آخر نشاط','Audit history':'سجل المراجعة','Filter log':'تصفية','Action':'الإجراء','By':'بواسطة','All users':'جميع المستخدمين','Workspace backups':'نسخ مساحة العمل','Create backup':'نسخ احتياطي','Restore':'استعادة','Recovery':'استرداد','Accounts':'الحسابات'
}
function draw(){
 document.body.classList.toggle('dark',U?.theme==='Dark')
 document.documentElement.dir=U?.lang==='العربية'?'rtl':'ltr'
 document.documentElement.lang=U?.lang==='العربية'?'ar':'en'
 if(!U){app.innerHTML=login();return}
 const admin=U.role==='Administrator'
 const links=admin?['Overview','Users','Activity','Backups','Settings']:['Dashboard','Transactions','Wallets','Budgets','Goals','Recurring','Categories','Import','Reports','Compare','Insights','Alerts','Settings']
 if(!links.includes(pageName))pageName=links[0]
 const sections=links.map(k=>(k==='Reports'?'<small>Explore</small>':k==='Wallets'?'<small>Manage</small>':'')+nav(k,icon(k==='Overview'?'Dashboard':k)+' '+k+(k==='Alerts'&&U.alerts.some(x=>!x.read)?' <b class="chip">'+U.alerts.filter(x=>!x.read).length+'</b>':''),pageName===k?'selected':'')).join('')
 const monthPicker=['Dashboard','Budgets','Insights','Compare','Reports'].includes(pageName)?`<input aria-label="Month" type="month" id="month" class="mini" value="${M}">`:''
 app.innerHTML=`<aside>${brand}<nav>${sections}</nav><div class="bottom"><div><b>${esc(U.name)}</b><small>${U.role}</small></div>${button('Sign out','signout')}</div></aside>
 <main><section><header class="between"><div class="flex">${button('☰','menu','','mobile')}<div><div class="kicker">${prototype?'UI prototype':admin?'Admin workspace':'Personal workspace'}</div><h1>${pageName}</h1></div></div>
 <div class="flex">${monthPicker}${!admin&&pageName!=='Transactions'?nav('Transactions','<span>＋</span> Add entry','primary'):''}</div></header><div class="stack">${pages[pageName]()}</div></section></main>`
 if(U.lang==='العربية'){
  const walker=document.createTreeWalker(app,NodeFilter.SHOW_TEXT)
  while(walker.nextNode()){
   const n=walker.currentNode,v=n.nodeValue.trim()
   if(Object.hasOwn(translations,v))n.nodeValue=n.nodeValue.replace(v,translations[v])
  }
 }
}
function toast(message){
 if(film||!message)return
 const n=document.querySelector('#notice')
 n.textContent=message;n.hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>n.hidden=true,3600)
}
function download(text,file){
 const url=URL.createObjectURL(new Blob(['\ufeff',text],{type:'text/csv;charset=utf-8'}))
 const a=document.createElement('a');a.href=url;a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)
}
function go(k){pageName=k;edit=null;batch=null;pg=0;draw();window.scrollTo(0,0)}
async function run(a,p={},el){
 try{
  const r=await request(a,p)
  if(r.error){
   if(el){
    el.querySelector('.err').textContent=r.error
    el.querySelectorAll('.fieldErr').forEach(e=>{e.textContent=r.fields?.[e.dataset.field]||(r.field===e.dataset.field?r.error:'');el.elements.namedItem(e.dataset.field)?.classList.toggle('bad',!!e.textContent)})
   }else toast(r.error)
   if(r.error==='Sign in to continue.'){U=null;S={};draw()}
   return r
  }
  const prev=U?.id;S=r;U=r.user
  if(!U&&['reset','signout','deleteSelf','restart'].includes(a)){auth='signin';startToken='';if(location.hash)location.hash=''}
  if(prev!==U?.id){
   filter={};query={};userSearch='';M=month();period=interval(M);pg=0;batch=null;pageName=U?.role==='Administrator'?'Overview':'Dashboard'
  }
  if(a==='search'){filter=p;pg=0}
  if(a==='preview')batch={...p,rows:r.preview}
  if(a==='import')batch=null
  if(a==='report')period=p
  if(a==='budget')M=p.month
  if(a==='export'&&!film)download(r.csv,'SmartSpend_'+p.from+'_'+p.to+'.csv')
  if(a==='deleteEntry'||a==='deleteUser')pg=0
  if(a!=='inspect'){edit=null;draw();toast(r.message)}
  return r
 }catch(e){console.error(e);toast('Could not load this request. Please try again.');if(film)throw e}
}
app.addEventListener('change',e=>{
 if(e.target.id==='month'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(e.target.value)){
  M=e.target.value;period=interval(M);edit=null;draw()
 }
})
app.addEventListener('submit',async e=>{
 e.preventDefault()
 const f=e.target,p=Object.fromEntries(new FormData(f)),a=f.dataset.form
 if(a==='compare'){
  if(!p.first||!p.second)return toast('Choose two months.')
  cmp=[p.first,p.second];return draw()
 }
 if(a==='users'){userSearch=p.q;pg=0;return draw()}
 if(a==='audit'){query=p;return draw()}
 if(a==='preview'){
  if(!p.file?.size||p.file.size>500000)return toast('Choose a CSV file up to 500 KB.')
  p.csv=await p.file.text();p.file=p.file.name
 }
 const b=f.querySelector('button');b.disabled=true
 try{await run(a,p,f)}finally{b.disabled=false}
})
app.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-act]')
 if(!b){if(!e.target.closest('aside'))app.querySelector('aside')?.classList.remove('open');return}
 const {act:a,id}=b.dataset
 if(a==='menu')return app.querySelector('aside').classList.toggle('open')
 if(a==='go')return go(id)
 if(a==='auth'){auth=id;return draw()}
 if(a==='openReset'){auth='reset';startToken=S.mail.token;return draw()}
 if(a==='page'){pg=Number(id);return draw()}
 if(a==='edit'||a==='cancel'){edit=id||null;draw();return window.scrollTo(0,0)}
 if(a==='resetFilter'){filter={};pg=0;return draw()}
 if(a==='example')return download('date,amount,category,description\n'+today()+',28.50,Food,Snack\n'+today()+',28.50,Food,Snack\n'+today()+',-3,Bills,Invalid amount','SmartSpend_sample.csv')
 const confirmations={restart:'Erase this browser’s entire SmartSpend sample workspace, including registered accounts?',deleteSelf:'Permanently delete this account and its data?',deleteUser:'Permanently delete this user and their data?',restore:'Replace this workspace with the selected backup?',deleteCategory:'Move these entries to Other and remove the category and its budgets?',deleteWallet:'Delete this wallet?',deleteBudget:'Delete this monthly budget?',deleteEntry:'Delete this transaction and update its wallet?',stop:'Stop this rule and retain its past transactions?',import:'Import the valid, nonduplicate rows?'}
 if(confirmations[a]&&!confirm(confirmations[a]))return
 b.disabled=true
 try{
  if(a==='import'){const {rows,...payload}=batch;return await run(a,{...payload,confirm:true})}
  if(a==='week'||a==='monthly')return await run('report',a==='week'?{from:addDays(today(),-6),to:today()}:interval(M))
  if(a==='export')return await run('export',period)
  if(a==='confirmFlag'||a==='dismissFlag')return await run('flag',{id,action:a==='confirmFlag'?'Confirmed':'Dismissed'})
  await run(a,{id,role:id,category:id,old:id,month:M,confirm:!!confirmations[a]})
 }finally{b.disabled=false}
})
if(film){
 const {tour}=await import('./tour.js')
 await tour({run,go,app,get:()=>U,setEdit:id=>{edit=id;draw()},getState:()=>S,authPage:(a,t='')=>{auth=a;startToken=t;draw()}})
}else await run('state')


