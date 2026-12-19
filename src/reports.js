import {sum,check,month,addDays,day} from './core.js'
import {search} from './ledger.js'
export const interval=m=>({from:m+'-01',to:addDays(month(1,m)+'-01',-1)})
export function report(u,p){
 day(p.from,'from');day(p.to,'to')
 check(p.from<=p.to,'End date must follow start date.','to')
 const rows=search(u,p),expenses=rows.filter(e=>e.type==='Expense')
 const income=sum(rows.filter(e=>e.type==='Income')),spent=sum(expenses)
 const groups=u.categories.map(cat=>({cat,amount:sum(expenses.filter(e=>e.category===cat))})).filter(x=>x.amount).sort((a,b)=>b.amount-a.amount)
 return {income,spent,net:income-spent,rows,groups,top:expenses.sort((a,b)=>b.amount-a.amount).slice(0,3)}
}
export function csv(u,p){
 const data=report(u,p)
 check(data.rows.length,'No transactions in the selected range.')
 const safe=s=>'"'+String(s).replace(/^[=+@\-\t\r]/,v=>"'"+v).replaceAll('"','""')+'"'
 return ['date,amount,category,description,type,wallet',...data.rows.map(e=>[e.date,(e.amount/100).toFixed(2),e.category,e.description,e.type,u.wallets.find(w=>w.id===e.wallet)?.name].map(safe).join(','))].join('\r\n')
}
