import {month,today,uid,addDays} from '../src/core.js'
import {flags} from '../src/insights.js'
import {interval} from '../src/reports.js'
export async function walk({run,go,get,getState,setEdit,authPage},scene){
 const act=async(a,p)=>{const r=await run(a,p);if(!r||r.error)throw Error(a+' '+r?.error);return r}
 const show=(page,title,caption,code='',seconds=6)=>{if(page)go(page);return scene({title,caption,code,seconds,page:page||get()?.role||'Sign in'})}
 await act('restart',{confirm:true})
 await show('','SmartSpend · from entry to report','This demonstration uses a separate sample workspace. We will register a user, record expenses, inspect SQLite and sign in as an administrator.')
 authPage('signup')
 await show('','Create a personal workspace','Registration checks a unique email, hashes a password and creates seven default categories. A session ends after 30 idle minutes.')
 const email='student@example.test',password=uid()
 await act('signup',{name:'Demo Student',email,password})
 await show('Dashboard','An empty ledger','A new user starts with a Cash wallet. A dashboard with no expenses shows zero totals and no category percentages.')
 await act('signout');authPage('forgot')
 await act('forgot',{email})
 await show('','Reset a password','The local mailbox shows a test link. With SMTP configured, the server sends the link by email. It expires in 15 minutes and is accepted once.')
 const next=uid()
 if(getState().mail){
  authPage('reset',getState().mail.token)
  await show('','Complete account recovery','The reset endpoint checks the stored token digest and expiry before replacing the password. The old session ends.')
  await act('reset',{token:getState().mail.token,password:next})
  await act('signin',{email,password:next})
 }else await act('signin',{email,password})
 await act('signout')
 await act('demo',{role:'User'})
 await show('Dashboard','Personal dashboard','The sample account has six months of entries. The selected month controls totals and category shares. Paired bars show monthly income and expenses.')
 await show('Wallets','Wallet balances','Each wallet starts with its opening balance. The service adds income, subtracts expenses and deducts contributions to savings goals.')
 await act('wallet',{name:'College cash',opening:2000})
 const wallet=get().wallets.at(-1).id
 await show('Wallets','A second source of funds','College cash opens with EGP 2,000. Entries can only use wallets belonging to the current user.')
 await act('category',{name:'Education'})
 await show('Categories','Custom categories','Education is a new category. Default categories stay available. Deleting a custom category moves its transactions to Other.')
 await act('budget',{month:month(),category:'Education',limit:1000})
 await show('Budgets','Set a monthly limit','A category can have one positive limit per month. Education has a limit of EGP 1,000. Usage starts at zero.')
 await show('Transactions','Record a purchase','The entry form checks amount, date, category, wallet and description. Income uses the same workflow with a source and a positive signed effect.')
 const item={wallet,type:'Expense',category:'Education',amount:'850',date:today(),description:'Course books'}
 const sql=async()=>{const r=await act('inspect')
 return 'SELECT description, cents, category FROM transactions\nWHERE workspace = ? AND account = ?\n\n'+r.sql.map(x=>x.description.padEnd(25)+String(x.cents).padStart(9)+'    '+x.category).join('\n')}
 await show('','SQLite before the purchase','Here are the latest rows read directly from the transactions view. The new purchase is absent. Amounts use integer cents.',await sql(),7)
 await act('entry',item)
 const id=get().entries.at(-1).id
 await show('Transactions','Post the transaction','The server verifies the active user and wallet before committing an EGP 850 expense. The ledger now includes Course books.')
 await show('','SQLite after the purchase','The same query now returns Course books for 85,000 cents. The database view reads the saved workspace after the write.',await sql(),8)
 await show('','Inside the backend','The Node server reads an isolated workspace and runs a domain action. The revision check prevents two simultaneous writes from silently overwriting each other.','server.js  /  dispatch()\n\nconst result = await execute(state, action, p, send)\nUPDATE workspaces SET payload = ?,\n    revision = revision + 1\nWHERE id = ? AND revision = ?',8)
 await show('Wallets','A linked balance','The balance is now EGP 1,150. The wallet calculation uses each stored entry exactly once, so edits and deletions also change the displayed balance.')
 await show('Budgets','Track a threshold','EGP 850 uses 85% of the limit. The indicator turns orange. A unique budget, month and threshold key prevents duplicate alerts.')
 await show('Alerts','Read and control alerts','The most recent alert appears first. Marking it read reduces the unread count. A category can also be muted.')
 await act('read',{id:get().alerts[0].id});await act('mute',{category:'Bills'})
 await show('Alerts','Keep track of decisions','The Education notification is now read. Bills alerts are disabled. An alert can also be removed without resetting its threshold key.')
 go('Transactions');setEdit(id)
 await show('','Edit a saved record','Change the price to EGP 1,010. Editing reuses the transaction ID and recalculates the balance.')
 await act('entry',{...item,id,amount:1010})
 await show('Budgets','Go over the limit','Usage is now 101%. The red bar and negative remaining amount show the overspend. This creates a second alert, distinct from the 80% alert.')
 await act('entry',{...item,type:'Income',description:'Tutoring',amount:250,period:'Weekly'})
 const rule=get().rules.at(-1)
 await show('Recurring','Recurring income','The weekly rule stores the next due date. The scheduler checks the rule and due date before inserting. Stopping it preserves previous income.')
 await act('stop',{id:rule.id,confirm:true})
 await act('search',{q:'Tutoring',sort:'Amount descending'})
 await show('Transactions','Find a specific entry','The query supports dates, category, wallet, type and keyword. Sorting by amount isolates the tutoring income retained after the rule stopped.')
 await act('deleteEntry',{id:get().entries.at(-1).id,confirm:true});await act('search',{})
 await show('Import','Review a CSV file','The parser maps column names and handles quoted text. The chosen wallet applies to this batch. It makes no ledger changes during preview.')
 const p={wallet,file:'campus.csv',csv:'date,amount,category,description\n'+today()+',25,Food,Campus snack\n'+today()+',25,Food,Campus snack\n'+today()+',-3,Health,Invalid amount'}
 go('Import');await act('preview',p)
 await show('','Validate before saving','The first row is valid, the second repeats it and the last has a negative amount. The row numbers refer to the original CSV file.')
 await act('import',{...p,confirm:true})
 await show('Import','Check import history','Confirmation validates the file again. The import history records the filename, date and counts for imported, rejected and duplicate rows.')
 await act('goal',{name:'Study supplies',target:500,due:month(3)+'-01'})
 const goal=get().goals.at(-1).id
 await act('contribute',{goal,wallet,amount:500})
 await show('Goals','Reach a savings goal','The contribution debits College cash and adds EGP 500 to Study supplies in the same update. The goal is now achieved.')
 await show('Compare','Compare spending periods','Two months determine the difference and percentage. When the baseline is zero the percentage is omitted. Each line represents a category over six months.')
 await show('Insights','Identify unusual expenses','Monthly shares require ten transactions. A 10% cut to the largest category gives a monthly estimate and a three-month projection.')
 await show('','How an unusual expense is detected','The expense is tested against earlier entries in its own category. The running mean and sum of squared deviations are updated only after the check.','src/insights.js  /  flags()\n\nconst limit = b.mean + 2 * Math.sqrt(b.m2 / (b.n || 1))\nif (b.n >= 10 && e.amount > limit) {\n  result.push({ ...e, limit, n: b.n })\n}',8)
 const flag=flags(get()).find(e=>e.date.startsWith(month()))
 if(flag)await act('flag',{id:flag.id,action:'Confirmed'})
 await act('dismissTip',{month:month()})
 await show('Insights','Save a review','The largest-category suggestion is dismissed. Confirming an unusual record retains the purchase and stores a decision in the transaction list.')
 await act('report',{from:addDays(today(),-6),to:today()})
 await show('Reports','Preview a weekly report','The last seven days include weekly totals, category totals and the three highest expenses. A custom range can also be selected.')
 await act('report',interval(month()))
 const out=await act('export',interval(month()))
 await show('Reports','Monthly report and CSV','The report previews income, expenses and net balance. The CSV encoder quotes text and blocks an empty export.',out.csv.split('\r\n').slice(0,5).join('\n'),7)
 await act('preferences',{lang:'English',theme:'Dark',dateFormat:'YYYY-MM-DD'})
 await show('Settings','Personal preferences','Profile controls store a display currency, language, date format and theme. The password form checks the current password. Deleting an account requires confirmation.')
 await act('signout')
 await show('','Switch roles','Signing out ends the personal session. The administrator has separate pages for usage, accounts, activity and backups.')
 await act('demo',{role:'Administrator'})
 await show('Overview','Administrator dashboard','The API checks the role. Administrators receive account counts, new registrations, transactions per day and audit events.')
 await show('Users','User administration','The administrator can search by name or email and page through users. Suspension and reactivation preserve the user’s records.')
 const target=getState().users.find(x=>x.email===email)
 await act('suspend',{id:target.id})
 await show('Users','Suspend an account','The student account is now suspended. The account cannot sign in again until it is reactivated.')
 await act('activate',{id:target.id})
 await show('Activity','Inspect the audit trail','Login and administration events include an actor and UTC timestamp. The filters narrow the log to a user and date range.')
 await act('backup')
 await show('Backups','Create a recovery point','The scheduler takes a snapshot at least once per day while the server runs. An administrator may also make a manual backup.')
 await act('restore',{id:getState().backups[0].id,confirm:true})
 await show('Activity','Verify recovery','The confirmed restore reads the selected snapshot. The activity log preserves the recovery event and the administrator who initiated it.')
 await show('Settings','SmartSpend · end of demonstration','The user experience and administration pages share a backend and SQLite store. The clickable prototype uses separate sample data.')
}
export async function tour(ctx){
 const sleep=ms=>new Promise(r=>setTimeout(r,ms))
 document.body.insertAdjacentHTML('beforeend','<style>#app{height:calc(100vh - 162px);overflow:auto}aside{bottom:162px}.auth{min-height:calc(100vh - 162px)}#caption{position:fixed;inset:auto 0 0;background:#0b332c;color:white;z-index:20;padding:20px 4%;height:162px;border-top:4px solid #dcf793}#caption h2{font-size:24px;color:#dcf793}#caption p{color:white;font-size:19px;max-width:1300px;margin-top:7px}#code{position:fixed;z-index:18;left:17%;top:13%;width:72%;padding:36px;background:#102e26;color:#e2ffd0;white-space:pre-wrap;border:2px solid #71ab95;border-radius:18px;box-shadow:0 0 0 100vmax #0c322877;font:21px/1.6 monospace}</style><section id="caption"><h2>SmartSpend</h2><p>The live walkthrough uses separate sample data.</p></section><pre hidden id="code"></pre>')
 await fetch('/film-start');await sleep(2400)
 await walk(ctx,async({title,caption,code,seconds})=>{
  document.querySelector('#caption h2').textContent=title
  document.querySelector('#caption p').textContent=caption
  const pre=document.querySelector('#code');pre.hidden=!code;pre.textContent=code
  ctx.app.scrollTop=0
  if(title==='Save a review'||title==='Find a specific entry')ctx.app.scrollTop=ctx.app.scrollHeight
  await sleep(seconds*1000)
 })
 await fetch('/film-complete')
 document.querySelector('#caption p').innerHTML='<a style="color:white" href="/">Open SmartSpend →</a>'
}

