import {findRow,defaults,check,uid,day,clean,cents,sum,today} from './core.js'
export const saved=g=>sum(g.contributions)
export function balance(u,id){
 const w=findRow(u.wallets,id,'wallet')
 const delta=sum(u.entries.filter(e=>e.wallet===id),e=>e.type==='Income'?e.amount:-e.amount)
 return w.opening+delta-sum(u.goals.flatMap(g=>g.contributions).filter(e=>e.wallet===id))
}
export function walletActions(u,a,p){
 if(a==='wallet'){
  const w={name:clean(p.name),opening:cents(p.opening,'opening',true)}
  check(!u.wallets.some(x=>x.name.toLowerCase()===w.name.toLowerCase()&&x.id!==p.id),'Choose a different name.','name')
  if(p.id)Object.assign(findRow(u.wallets,p.id),w)
  else u.wallets.push({...w,id:uid()})
 }else if(a==='deleteWallet'){
  check(p.confirm&&u.wallets.length>1,'Keep at least one wallet.')
  check(![...u.entries,...u.rules,...u.goals.flatMap(g=>g.contributions)].some(x=>x.wallet===p.id),'This wallet is in use. Move its entries first.')
  u.wallets=u.wallets.filter(w=>w.id!==p.id)
 }else if(['category','deleteCategory'].includes(a)){
  const old=p.old
  check(!old||u.categories.includes(old)&&!defaults.includes(old),'Choose a custom category.')
  const next=a==='deleteCategory'?'Other':clean(p.name,'name',35)
  if(a==='category')check(!u.categories.some(x=>x!==old&&x.toLowerCase()===next.toLowerCase()),'Category names must be unique.','name')
  if(old){
   if(a==='deleteCategory'){
    check(p.confirm,'Confirm deletion.')
    u.categories.splice(u.categories.indexOf(old),1)
    u.budgets=u.budgets.filter(b=>b.category!==old)
   }else u.categories[u.categories.indexOf(old)]=next
   for(const x of [...u.entries,...u.rules,...u.budgets])if(x.category===old)x.category=next
   u.mute=u.mute.flatMap(x=>x!==old?[x]:a==='category'?[next]:[])
  }else if(a==='category')u.categories.push(next)
 }else if(a==='goal'){
  u.goals.push({id:uid(),name:clean(p.name),target:cents(p.target,'target'),due:day(p.due,'due'),contributions:[]})
 }else if(a==='contribute'){
  const g=findRow(u.goals,p.goal,'goal'),amount=cents(p.amount)
  check(balance(u,p.wallet)>=amount,'This wallet has insufficient funds.','wallet')
  g.contributions.unshift({date:today(),wallet:p.wallet,amount})
 }else check(false,'Unknown operation.')
 return 'Changes saved.'
}
