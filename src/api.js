import {check,seed,today,addDays} from './core.js'
import {current,accounts,administration,settings,backup} from './accounts.js'
import {ledger,recurring,search} from './ledger.js'
import {walletActions} from './wallets.js'
import {budgets,notify} from './budgets.js'
import {review} from './insights.js'
import {csv,report} from './reports.js'

export function tick(db){
 for(const user of db.users)if(!user.suspended&&user.role==='User'){recurring(user);notify(user)}
 if(!db.backups.length||Date.now()-Date.parse(db.backups[0].time)>=86400000)backup(db,null)
 if(db.mail?.expires<Date.now())db.mail=null
}
export function view(db){
 const user=current(db)
 if(!user)return {user:null,mail:db.mail}
 const {hash,reset,...account}=user
 if(user.role==='User')return {user:account}
 const users=db.users.map(({id,name,email,created,role,suspended})=>({id,name,email,created,role,suspended}))
 const daily={}
 for(const u of db.users)for(const e of u.entries)daily[e.date]=(daily[e.date]||0)+1
 return {user:account,users,daily,audit:db.audit,backups:db.backups.map(({id,time,users})=>({id,time,count:users.length}))}
}
export async function execute(state,a,p={},send){
 let db=state?structuredClone(state):seed()
 tick(db)
 const u=current(db)
 let result=''
 if(a==='state'){}
 else if(a==='restart'){check(p.confirm,'Confirm sample reset.');db=seed()}
 else if(['signup','signin','forgot','reset','demo','signout'].includes(a))result=await accounts(db,a,p,send)
 else{
  check(u,'Sign in to continue.')
  if(['activate','suspend','deleteUser','backup','restore'].includes(a))result=administration(db,u,a,p)
  else if(['preferences','profile','changePassword','deleteSelf'].includes(a))result=await settings(db,u,a,p)
  else{
   check(u.role==='User','Select a personal account.')
   if(['wallet','deleteWallet','goal','contribute','category','deleteCategory'].includes(a))result=walletActions(u,a,p)
   else if(['entry','deleteEntry','stop','preview','import'].includes(a))result=ledger(u,a,p)
   else if(['budget','deleteBudget','mute','clear','read'].includes(a))result=budgets(u,a,p)
   else if(['dismissTip','flag'].includes(a))result=review(u,a,p)
   else if(a==='export')result={csv:csv(u,p)}
   else if(a==='report')result={report:report(u,p)}
   else if(a==='search')result={rows:search(u,p)}
   else check(false,'Unknown action.')
  }
 }
 tick(db)
 return {db,response:{...view(db),...(typeof result==='string'?{message:result}:result)}}
}
