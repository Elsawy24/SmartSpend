# SmartSpend

n[Open the app](https://elsawy24.github.io/SmartSpend/app/) · [Try the prototype](https://elsawy24.github.io/SmartSpend/prototype/) · [Watch the demonstration](https://elsawy24.github.io/SmartSpend/video/)

SmartSpend is a CSE251 expense tracker for personal wallets, spending analysis, budgets and savings goals. Its user and administrator pages share a Node.js API and SQLite storage. Sample data is fictional. Use only classroom examples.

## Start the app

Install Node.js 24 or newer. Extract the project first. On Windows, double-click **Start_SmartSpend.cmd**. Alternatively, open the project folder in a terminal and run the following commands.

```sh
npm install --ignore-scripts
node server.js
```

Open [SmartSpend](http://127.0.0.1:4173/), the [clickable prototype](http://127.0.0.1:4173/prototype), the [live demonstration](http://127.0.0.1:4173/demo) or the [captioned video](http://127.0.0.1:4173/video). Use **User demo** or **Admin demo**. To test password login, register with a fictional email. The two demo buttons use seeded profiles without passwords. The live demonstration resets only its separate demonstration workspace.

The server starts without npm packages in offline demo mode. Installing the optional dependencies enables bcrypt at cost 12 and SMTP integration. The startup banner reports which password algorithm is active. With no bcrypt package, the classroom fallback uses salted PBKDF2-SHA256 with 600,000 iterations. Keep bcrypt installed when opening a database containing bcrypt hashes.

## Team and service branches

| Team member | Branch | Design responsibilities |
| --- | --- | --- |
| Abdelrahman Elsawy | team/abdelrahman-elsawy | S1 Authentication & Profile, S10 Administration & Audit |
| Ahmed Mahmoud | team/ahmed-mahmoud | S3 Transaction Management |
| Reem Waleed | team/reem-waleed | S5 Budget Management, S6 Notification Management |
| Ahmed Wael Magdy | team/ahmed-wael-magdy | S8 Smart Insights |
| Fady Ashamallah | team/fady-ashamallah | S7 Dashboard & Reporting |
| Mazen Essam | team/mazen-essam | S2 Category & Settings, S4 Wallet Management, S9 Savings Goals |

The branch names track the planned service assignments. The initial code and test fixtures were generated with AI assistance. The project builder created the initial commits. Team members can develop their own changes on these branches.

## Feature guide

| PM1 use cases | Where to try them | Main modules |
| --- | --- | --- |
| UC-1, UC-2 | Create account, password recovery, settings and account management | src/accounts.js, src/wallets.js |
| UC-3, UC-4 | Transactions, Recurring, Categories, Wallets | src/ledger.js, src/wallets.js |
| UC-5, UC-6 | Reports, Dashboard, Compare | src/reports.js |
| UC-7, UC-8 | Budgets and Alerts | src/budgets.js |
| UC-9 | Insights and transaction flags | src/insights.js |
| UC-10 | Goals and wallet contributions | src/wallets.js |
| UC-11 | Import, preview and history | src/ledger.js |
| UC-12 | Overview, Users, Activity, Backups | src/accounts.js, src/api.js |

The detailed PM1 use cases determine the numbering. The implementation uses service functions in place of the design model’s manager classes. It uses built-in SQLite and SVG charts. Monetary values are integer hundredths. A currency preference changes labels only. The anomaly threshold uses the population standard deviation of earlier same-category expenses. Monthly recurrences preserve the intended day across shorter months.

## Verify a change in SQLite

Add an expense named Course books for 850 on the Transactions page. Open `data/smartspend.sqlite` in a SQLite viewer. Refresh this query after editing the amount.

```sql
SELECT date, description, cents, category
FROM transactions
WHERE description = 'Course books';
```

The first value of cents should be 85000. A new browser receives a separate classroom workspace and its own demo administrator. Its opaque cookie selects one SQLite row with a revision and a JSON payload. Prepared statements read and update that row atomically. The accounts, transactions and wallets views expose the saved records for inspection. Balances derive from ledger entries and contributions. The admin pages only manage accounts within the same workspace.

## Tests and prototype

```sh
node --test tests/*.test.js
node build.js
```

The second command creates `dist/SmartSpend_Prototype.html`. Open this one file in a modern browser. It includes the screens and the shared rules. It stores changes locally, separately from the Node application. The captioned video is a rendered walkthrough of test-run states. The live tour runs actions against the API, including SQLite queries before and after an entry.

Use the CSV sample in Import. Upload columns named date, amount, category and description. Dates are YYYY-MM-DD. The optional type field accepts Income or Expense. Confirm only after reviewing the row-level results.

## Hosting and limitations

- The Node deployment uses `PORT` and `HOST`. Set `DB_PATH` to a writable persistent location for durable storage. The default path is `data/smartspend.sqlite`. A free ephemeral host may discard changes on restart.
- The live scheduler checks once per minute while the process runs and catches up due entries at startup. Backups are seven rotating workspace snapshots in the same database. They demonstrate recovery but do not provide independent disaster recovery.
- With SMTP_URL, MAIL_FROM and BASE_URL supplied as environment settings, the reset flow emails a link. Otherwise a local demo mailbox displays it. Use fictional data and never commit environment variables or database files.
- For a static host, install sql.js 1.13.0 and bcryptjs 3.0.3, then run `node pages.js`. Serve the docs directory. Its app uses a browser worker, SQLite WebAssembly and IndexedDB. It runs pending work when the app is active. The Node API and background scheduler run only on the server deployment. The separate standalone prototype uses local storage.
- The interface supports English and Arabic navigation, forms and right-to-left layout. Some generated notices and explanations remain English.
- This is a teaching demonstration. Shared access across devices, production identity management, availability targets, load testing and formal usability testing are outside the verified results.

