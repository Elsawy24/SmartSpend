import {check,uid,clean,day,findRow,cents,addDays,month,today} from './core.js'
export function entry(u,p){
 const fields={}
 function read(k,fn){try{return fn()}catch(e){fields[k]=e.message}}
 const row={
  date:read('date',()=>day(p.date)),amount:read('amount',()=>cents(p.amount)),
  description:read('description',()=>clean(p.description,'description',240)),
  category:p.category,type:p.type,wallet:p.wallet
 }
 if(!u.categories.includes(row.category))fields.category='Choose a valid category.'
 if(!['Income','Expense'].includes(p.type))fields.type='Choose a transaction type.'
 if(!u.wallets.some(w=>w.id===p.wallet))fields.wallet='Choose one of your wallets.'
 if(Object.keys(fields).length)throw Object.assign(new Error('Check the highlighted fields.'),{fields,expected:true})
 return row
}
export function nextDue(r,date){
 if(r.period==='Weekly')return addDays(date,7)
 const m=month(1,date.slice(0,7)),last=Number(addDays(month(1,m)+'-01',-1).slice(-2))
 return m+'-'+String(Math.min(last,r.anchor)).padStart(2,'0')
}
export function recurring(u,now=today()){
 for(const r of u.rules)while(r.due<=now){
  if(!u.entries.some(e=>e.rule===r.id&&e.due===r.due)){
   const {period,due,anchor,id,...row}=r
   u.entries.push({...row,date:due,id:uid(),rule:id,due})
  }
  r.due=nextDue(r,r.due)
 }
}
export function parseCSV(text){
 check(typeof text==='string'&&text.length<=500000,'CSV files can have up to 500,000 characters.')
 text=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
 const rows=[];let quoted=false,word='',row=[],start=1,line=1
 for(let i=0;i<=text.length;i++){
  const c=text[i]??'\n'
  if(c==='"'){
   if(quoted&&text[i+1]==='"'){word+='"';i++}
   else quoted=!quoted
  }else if(!quoted&&(c===','||c==='\n')){
   row.push(word.trim());word=''
   if(c==='\n'){if(row.some(Boolean))rows.push({start,row});row=[];start=line+1}
  }else word+=c
  if(c==='\n')line++
 }
 check(!quoted&&rows.length>1&&rows.length<=5001,'Include a header and between 1 and 5,000 complete rows.')
 const head=rows.shift().row.map(k=>k.toLowerCase())
 check(['date','amount','category','description'].every(x=>head.includes(x)),'Headers must include date, amount, category and description.')
 return rows.map(({row,start})=>({number:start,bad:row.length!==head.length,data:Object.fromEntries(head.map((k,i)=>[k,row[i]]))}))
}
export function preview(u,p){
 findRow(u.wallets,p.wallet,'wallet')
 const key=x=>JSON.stringify([x.date,x.amount,x.category,x.description.toLowerCase(),x.type,x.wallet])
 const seen=new Set(u.entries.map(key))
 return parseCSV(p.csv).map(({number,bad,data})=>{
  try{
   check(!bad,'Column count differs from header.')
   const item=entry(u,{...data,type:data.type||'Expense',wallet:p.wallet})
   const k=key(item),duplicate=seen.has(k);seen.add(k)
   return {number,item,status:duplicate?'Duplicate':'Ready',reason:duplicate?'Already recorded or repeated in file':''}
  }catch(e){return {number,status:'Rejected',reason:e.fields?Object.entries(e.fields).map(([k,v])=>k+' — '+v).join(' '):e.message}}
 })
}
export function ledger(u,a,p){
 if(a==='entry'){
  const data=entry(u,p)
  if(p.id)Object.assign(findRow(u.entries,p.id),data)
  else{
   const id=uid(),e={...data,id}
   if(['Weekly','Monthly'].includes(p.period)){
    check(data.date>=month(-120)+'-01','Choose a more recent recurring date.','date')
    const rule={...data,id:uid(),period:p.period,anchor:Number(data.date.slice(-2))}
    rule.due=nextDue(rule,data.date);u.rules.push(rule)
    e.rule=rule.id;e.due=data.date
   }
   u.entries.push(e)
  }
 }else if(a==='deleteEntry'||a==='stop'){
  check(p.confirm,'Confirmation required.')
  const k=a==='stop'?'rules':'entries'
  findRow(u[k],p.id);u[k]=u[k].filter(x=>x.id!==p.id)
 }else if(a==='preview'||a==='import'){
  const rows=preview(u,p)
  if(a==='preview')return {preview:rows}
  check(p.confirm,'Please confirm the import.')
  const count=k=>rows.filter(r=>r.status===k).length
  for(const r of rows)if(r.status==='Ready')u.entries.push({...r.item,id:uid()})
  u.history.unshift({date:today(),file:clean(p.file,'file',255),imported:count('Ready'),rejected:count('Rejected'),duplicates:count('Duplicate')})
  return count('Ready')+' entries imported.'
 }else check(false,'Unknown ledger operation.')
 return 'Ledger updated.'
}
export function search(u,p={}){
 const q=String(p.q||'').toLowerCase(),key=p.sort?.startsWith('Amount')?'amount':'date'
 const sign=p.sort?.endsWith('ascending')?1:-1
 return u.entries.filter(e=>(!p.from||e.date>=p.from)&&(!p.to||e.date<=p.to)&&(!p.category||e.category===p.category)&&(!p.type||e.type===p.type)&&(!p.wallet||p.wallet===e.wallet)&&e.description.toLowerCase().includes(q))
 .sort((a,b)=>sign*(key==='amount'?a.amount-b.amount:a.date.localeCompare(b.date)))
}
