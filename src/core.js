export const uid=()=>crypto.randomUUID()
export const today=()=>new Date().toISOString().slice(0,10)
export const month=(n=0,base=today().slice(0,7))=>{
 const [y,m]=base.split('-').map(Number)
 return new Date(Date.UTC(y,m-1+n,1)).toISOString().slice(0,7)
}
export const addDays=(day,n)=>new Date(Date.parse(day)+86400000*n).toISOString().slice(0,10)
export function check(ok,message,field=''){
 if(!ok)throw Object.assign(new Error(message),{field,expected:true})
}
export function clean(value,key='name',max=120){
 const s=String(value??'').trim()
 check(s.length&&s.length<=max,`Enter 1–${max} characters.`,key)
 return s
}
export function day(value,key='date'){
 check(/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&addDays(value,0)===value,'Choose a valid date.',key)
 return value
}
export function cents(v,field='amount',zero=false){
 const s=String(v??'').trim(),x=Math.round(Number(s)*100)
 check(/^\d{1,10}(\.\d{1,2})?$/.test(s)&&(zero?x>=0:x>0),zero?'Use zero or a positive amount.':'Use a positive amount with up to two decimals.',field)
 return x
}
export const sum=(a,f=x=>x.amount)=>a.reduce((total,x)=>total+f(x),0)
export function findRow(rows,id,key='id'){
 const r=rows.find(x=>x.id===id)
 check(r,'Choose an existing record.',key)
 return r
}
export const defaults=['Food','Transportation','Shopping','Entertainment','Bills','Health','Other']
export const empty=()=>({users:[],audit:[],backups:[],active:null,seen:0,mail:null,tries:{},created:Date.now()})
export function profile(name,email,hash,role='User'){
 return {id:uid(),role,name,email,hash,created:today(),suspended:false,theme:'Light',lang:'English',dateFormat:'DD/MM/YYYY',currency:'EGP',
 categories:[...defaults],wallets:[{id:uid(),name:'Cash',opening:0}],entries:[],rules:[],goals:[],budgets:[],alerts:[],mute:[],history:[],dismissed:[]}
}
export function seed(){
 const db=empty()
 const u=profile('Nour Sami','nour@example.test',null),admin=profile('Demo Admin','admin@example.test',null,'Administrator')
 db.users=[u,admin,profile('Omar Ali','omar@example.test',null)]
 u.wallets[0].opening=340000
 u.wallets.push({id:uid(),name:'Bank card',opening:900000})
 const add=(date,amount,category,description,type='Expense',i=0)=>u.entries.push({id:uid(),date,amount:amount*100,category,description,type,wallet:u.wallets[i].id})
 for(let n=5;n>=0;n--){
  const m=month(-n)
  add(m+'-01',7800+(5-n)*250,'Other','Salary','Income',1)
  for(let j=0;j<10;j++)add(m+'-'+String(j+1).padStart(2,'0'),65+(j*17+n*7)%73,'Food',['Market','Lunch','Groceries'][j%3])
  add(m+'-04',460+n*30,'Bills','Electricity','Expense',1)
  add(m+'-07',350+n*25,'Transportation','Metro pass')
  add(m+'-09',250+(5-n)*75,'Shopping','Supplies')
  add(m+'-11',330+n*21,'Entertainment','Cinema')
 }
 add(month()+'-12',1240,'Food','Family dinner','Expense',1)
 u.budgets=[['Food',2500],['Transportation',700],['Bills',1200]].map(([category,limit])=>({id:uid(),month:month(),category,limit:limit*100,sent:[]}))
 u.goals.push({id:uid(),name:'New laptop',target:2500000,due:month(4)+'-15',contributions:[{wallet:u.wallets[1].id,amount:750000,date:today()}]})
 return db
}
