import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
const text=f=>readFileSync(new URL(f,import.meta.url),'utf8').replace(/\r\n?/g,'\n')
const bundle=f=>text(f).replace(/^import .*$/gm,'').replace(/^export /gm,'')
const modules=['core','accounts','wallets','ledger','budgets','reports','insights','api'].map(k=>bundle('src/'+k+'.js')).join('\n')
const app=bundle('public/app.js').replace('const standalone=false','const standalone=true').split('\nif(film){')[0]
const script=modules+'\n'+app+'\nawait run("state")\n'
const out=text('public/index.html').replace('<link rel="stylesheet" href="./style.css">',()=>'<style>'+text('public/style.css')+'</style>').replace('<script type="module" src="./app.js"></script>',()=>'<script type="module">'+script.replace(/<\/script/gi,'<\\/script')+'</script>')
mkdirSync('dist',{recursive:true})
writeFileSync('dist/SmartSpend_Prototype.html',out)

