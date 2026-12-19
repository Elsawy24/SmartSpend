import {check,cents,uid,findRow,sum,day,today,month} from './core.js'
export function usage(u,b){
 const spent=sum(u.entries.filter(e=>e.type==='Expense'&&e.date.startsWith(b.month)&&e.category===b.category))
 const left=b.limit-spent,ratio=spent/b.limit
 const days=Math.max(0,(Date.parse(month(1,b.month)+'-01')-Math.max(Date.parse(today()),Date.parse(b.month+'-01')))/86400000)
 return {spent,left,ratio,daily:days?Math.floor(Math.max(0,left)/days):0,color:ratio>1?'red':ratio>=.8?'orange':'green'}
}
export function notify(u){
 for(const b of u.budgets){
  const {ratio}=usage(u,b)
  for(const level of [80,100]){
   if((level===80?ratio>=.8:ratio>1)&&!b.sent.includes(level)&&!u.mute.includes(b.category)){
    b.sent.push(level)
    u.alerts.unshift({id:uid(),date:today(),text:b.category+' · '+b.month+(level===80?' reached 80% of budget.':' exceeded the budget.'),read:false})
   }
  }
 }
}
export function budgets(u,a,p){
 if(a==='budget'){
  check(u.categories.includes(p.category),'Choose a category.','category')
  day(p.month+'-01','month')
  check(!u.budgets.some(b=>b.category===p.category&&b.month===p.month&&p.id!==b.id),'Edit the existing budget for this month.','category')
  const b={category:p.category,month:p.month,limit:cents(p.limit,'limit')}
  if(p.id){
   const old=findRow(u.budgets,p.id)
   if(old.category!==b.category||old.month!==b.month)old.sent=[]
   Object.assign(old,b)
  }else u.budgets.push({...b,sent:[],id:uid()})
 }else if(a==='deleteBudget'){
  check(p.confirm,'Confirm deletion.');u.budgets=u.budgets.filter(x=>x.id!==p.id)
 }else if(a==='read')findRow(u.alerts,p.id).read=true
 else if(a==='clear')u.alerts=u.alerts.filter(x=>x.id!==p.id)
 else if(a==='mute'){
  check(u.categories.includes(p.category),'Invalid category.')
  u.mute=u.mute.includes(p.category)?u.mute.filter(x=>x!==p.category):[...u.mute,p.category]
 }else check(false,'Unknown operation.')
 return 'Budget preferences and alerts updated.'
}
