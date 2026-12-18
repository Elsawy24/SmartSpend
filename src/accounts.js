import {uid,check,clean,profile,findRow,today} from './core.js'
const bytes=new TextEncoder()
const hex=data=>Array.from(new Uint8Array(data),n=>n.toString(16).padStart(2,'0')).join('')
export const digest=async s=>hex(await crypto.subtle.digest('SHA-256',bytes.encode(s)))
async function derive(secret,salt){
 const key=await crypto.subtle.importKey('raw',bytes.encode(secret),'PBKDF2',false,['deriveBits'])
 return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt:bytes.encode(salt)},key,256))
}
export async function hashSecret(value,field='password'){
 check(typeof value==='string'&&value.length>=8&&bytes.encode(value).length<=72,'Use at least 8 characters and up to 72 bytes.',field)
 if(globalThis.bcrypt)return globalThis.bcrypt.hash(value,12)
 const salt=uid()
 return salt+':'+await derive(value,salt)
}
async function matches(user,pw){
 if(!user?.hash||typeof pw!=='string'||bytes.encode(pw).length>72)return false
 if(user.hash.startsWith('$2'))return Boolean(globalThis.bcrypt&&await globalThis.bcrypt.compare(pw,user.hash))
 const [salt,saved]=user.hash.split(':')
 const got=await derive(pw,salt)
 return [...got].reduce((v,c,i)=>v|(c.charCodeAt(0)^saved.charCodeAt(i)),0)===0
}
export function audit(db,user,action){
 db.audit.unshift({at:new Date().toISOString(),actor:user?.name||'System',user:user?.id||'',action})
 db.audit.length=Math.min(1500,db.audit.length)
}
export function backup(db,who){
 const copy=structuredClone(db.users)
 for(const u of copy)delete u.reset
 db.backups.unshift({id:uid(),time:new Date().toISOString(),users:copy})
 db.backups=db.backups.slice(0,7)
 audit(db,who,'Created backup')
}
function remove(db,user){
 db.users=db.users.filter(u=>u.id!==user.id)
 db.backups=[];db.mail=null
 for(const item of db.audit)if(item.user===user.id)item.actor='Deleted user'
}
export function current(db){
 if(Date.now()-db.seen>=1800000)db.active=null
 const u=db.users.find(u=>u.id===db.active&&!u.suspended)
 if(u)db.seen=Date.now()
 return u
}
export async function accounts(db,act,p,send){
 const email=String(p.email||'').trim().toLowerCase()
 let u=db.users.find(x=>x.email===email)
 if(act==='signout'){db.active=null;db.mail=null;return 'Signed out.'}
 if(act==='forgot'){
  db.mail=null
  if(u?.hash&&!u.suspended){
   const token=uid()+uid()
   u.reset={hash:await digest(token),expires:Date.now()+900000}
   if(send)await send(email,token)
   else db.mail={email,token,expires:u.reset.expires}
  }
  return 'If the account exists, its reset link is available for 15 minutes.'
 }
 if(act==='reset'){
  const token=await digest(String(p.token))
  u=db.users.find(x=>x.reset?.hash===token&&x.reset.expires>Date.now()&&!x.suspended)
  check(u,'This reset link is invalid or expired.')
  u.hash=await hashSecret(p.password)
  delete u.reset;db.active=null;db.mail=null;delete db.tries[u.email];audit(db,u,'Reset password')
  return 'Password updated. Sign in again.'
 }
 if(act==='signup'){
  check(/^[^\s@]{1,64}@[^\s@]+\.[^\s@]+$/.test(email)&&email.length<200&&!u,'Choose a valid, unused email.','email')
  u=profile(clean(p.name),email,await hashSecret(p.password))
  db.users.push(u)
 }else if(act==='demo'){
  u=db.users.find(x=>!x.hash&&x.role===p.role&&!x.suspended)
  check(u,'This sample profile is unavailable. Reset the sample data to start again.')
 }else if(act==='signin'){
  check(email.includes('@')&&email.length<=200,'Enter your email.','email')
  const t=db.tries[email]||{count:0,until:0}
  check(t.until<=Date.now(),'Too many attempts. Try again in five minutes.')
  if(!u||u.suspended||!await matches(u,p.password)){
   if(t.count>=5)t.count=0
   if(++t.count>=5)t.until=Date.now()+300000
   db.tries[email]=t
   return {error:'Incorrect credentials or unavailable account.',field:'password'}
  }
  delete db.tries[email]
 }else check(false,'Unknown action.')
 db.active=u.id;db.seen=Date.now();db.mail=null;audit(db,u,'Signed in')
 return 'Welcome, '+u.name+'.'
}
export async function settings(db,u,a,p){
 if(a==='profile'){
  u.name=clean(p.name)
  check(['EGP','USD','EUR','SAR','AED','GBP'].includes(p.currency),'Invalid currency.')
  u.currency=p.currency
 }else if(a==='preferences'){
  for(const [k,values] of Object.entries({theme:['Light','Dark'],lang:['English','العربية'],dateFormat:['DD/MM/YYYY','MM/DD/YYYY','YYYY-MM-DD']})){
   check(values.includes(p[k]),'Invalid preference.');u[k]=p[k]
  }
 }else if(a==='changePassword'){
  check(await matches(u,p.current),'Enter your current password. Sample accounts have no password.','current')
  u.hash=await hashSecret(p.password);delete u.reset
 }else if(a==='deleteSelf'){
  check(p.confirm&&u.role==='User','Confirmation required.')
  db.active=null;remove(db,u);return 'Account removed.'
 }else check(false,'Unknown preference.')
 audit(db,u,'Updated '+a)
 return 'Changes saved.'
}
export function administration(db,u,a,p){
 check(u.role==='Administrator','Administrator access required.')
 if(a==='backup')backup(db,u)
 else if(a==='restore'){
  check(p.confirm,'Confirm the restore.')
  const copy=findRow(db.backups,p.id)
  db.users=structuredClone(copy.users);db.mail=null;db.tries={}
  audit(db,u,'Restored '+copy.time)
 }else {
  const target=findRow(db.users,p.id)
  check(target.role==='User','This operation requires a user account.')
  if(a==='deleteUser'){check(p.confirm,'Confirm deletion.');remove(db,target)}
  else if(a==='suspend'||a==='activate')target.suspended=a==='suspend'
  else check(false,'Unknown administrator operation.')
  audit(db,u,a+' · '+(a==='deleteUser'?'Deleted user':target.name))
 }
 return 'Administrator action saved.'
}
