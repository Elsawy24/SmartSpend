import {sum,check,month,findRow} from './core.js'
export function flags(u){
 const buckets=new Map(),result=[]
 const rows=u.entries.filter(e=>e.type==='Expense').sort((a,b)=>a.date.localeCompare(b.date))
 for(const e of rows){
  if(!buckets.has(e.category))buckets.set(e.category,{n:0,mean:0,m2:0})
  const b=buckets.get(e.category)
  const limit=b.mean+2*Math.sqrt(b.m2/(b.n||1))
  if(b.n>=10&&e.amount>limit)result.push({...e,limit:Math.round(limit),n:b.n})
  const delta=e.amount-b.mean
  b.mean+=delta/++b.n
  b.m2+=delta*(e.amount-b.mean)
 }
 return result.reverse()
}
export function insights(u,m){
 const list=u.entries.filter(e=>e.date.startsWith(m)),prior=month(-1,m)
 const total=sum(list.filter(e=>e.type==='Expense'))
 const by=(cat,period)=>sum(u.entries.filter(x=>x.date.startsWith(period)&&x.category===cat&&x.type==='Expense'))
 const groups=u.categories.map(cat=>{
  const amount=by(cat,m),old=by(cat,prior)
  return {cat,amount,old,share:total?amount/total:0,delta:amount-old}
 }).sort((a,b)=>b.amount-a.amount)
 const top=groups[0],saving=Math.round(top.amount/10)
 return {eligible:list.length>=10,total,groups,top,saving,tip:!u.dismissed.includes(m)&&saving>0}
}
export function review(u,a,p){
 if(a==='dismissTip')u.dismissed.push(p.month)
 else{
  check(['Confirmed','Dismissed'].includes(p.action)&&flags(u).some(x=>x.id===p.id),'Choose an unusual expense.')
  findRow(u.entries,p.id).decision=p.action
 }
 return 'Review saved.'
}
