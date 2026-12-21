// Ledger Watch for GitHub Pages. Node 22+, no packages, keys or remote calls.
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {london,day,valid,validWidget,peers,makeDay,shiftDay,page,trackerPage} from './views.mjs'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const [mode,arg]=process.argv.slice(2)
const read=p=>fs.readFileSync(p,'utf8')
const json=p=>JSON.parse(read(p))
const exists=fs.existsSync
const now=Date.now(),today=day(now), encode=x=>JSON.stringify(x)+'\n'
const checkDate=x=>/^\d{4}-\d\d-\d\d$/.test(x)&&shiftDay(x,0)===x
function check(d){
 const {checked_at,widget,historyRows,...news}=d
 if(historyRows){
   assert(!widget&&Array.isArray(historyRows)&&historyRows.length===4)
   const base=makeDay(d)[1]
   historyRows.forEach((r,i)=>{
     assert(Array.isArray(r)&&r.length===9&&r.every(n=>n===null||Number.isFinite(n)&&n>=0))
     for(const k of [1,5,8])assert.equal(r[k],base[i][k])
   })
 }
 const stamp=Date.parse(checked_at)
 assert(checkDate(d.date)&&d.date<=today&&Number.isFinite(stamp)&&/Z$/.test(checked_at)&&day(stamp)===d.date&&stamp<=now+120000,'Date or time mismatch')
 assert(valid(news),'Invalid news fields, lengths or links. See MORNING.md')
 assert(!widget||validWidget(widget,news),'Check widget length, observation time, four chains and field order')
 const seen=new Set()
 for (const [name,,,url] of d.metrics){
   assert(peers.includes(name)&&!seen.has(name),'Unknown or duplicate chain')
   assert(url==='https://defillama.com/chain/'+['solana','ethereum','tron','bsc'][peers.indexOf(name)],'Wrong chain source')
   seen.add(name)
 }
 if(d.coverage==='complete')assert.equal(seen.size,4,'Incomplete metrics require partial coverage and gaps')
 for(const item of [...d.alerts,...d.context]){
   assert(checkDate(item.date)&&item.date<=d.date,'Invalid event date')
   for(const [,s] of item.sources){
     const u=new URL(s)
     assert(!u.username&&!u.password&&u.protocol==='https:','Only public, secure sources')
   }
 }
 return d
}
const baseURL=x=>{
 const u=new URL(x)
 assert(/^https:\/\/[a-z0-9.-]+\/(?:[\w.-]+\/)*$/i.test(x)&&u.href===x,'Use the canonical HTTPS Pages root, including the repository path and trailing slash')
 return x
}
function publicFeed(d,base){
 const {widget,historyRows,...f}=d
 for(const a of [...f.alerts,...f.context])for(const pair of a.sources)
   if(pair[1].startsWith('https://archive.invalid/archive/'))pair[1]=base+pair[1].slice('https://archive.invalid/'.length)
 const status=d.alerts.length?'alert':d.coverage==='partial'?'partial':'quiet'
 return {version:1,status,stale:false,checked_local:london(Date.parse(d.checked_at))+' UK',url:base,...f,
   comparison:d.metrics.map(([network,revenue_usd,active_addresses,source])=>({network,revenue_usd,active_addresses,usd_per_active_address:+(revenue_usd/active_addresses).toFixed(6),source})),
   metric_note:'24h chain revenue in USD divided by active addresses. Addresses can include bots and multiple wallets per person. Check date and checked_at against London time. Static status reflects the publication time.'}
}
// Static JSON has no live clock. The web pages and Scriptable both check age locally.
function freshness(){
 function check(){
   const box=document.getElementById('lw-freshness')
   const d=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/London'}).format(Date.now())
   const h=+new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(Date.now()).replace(':','')
   const gap=(Date.parse(d)-Date.parse(box.dataset.date))/86400000
   if(gap===0)return
   const note=gap===1&&h<715?'Awaiting today’s edition':'Update overdue'
   box.textContent=note+' · Showing the '+box.dataset.date+' edition'
   box.hidden=false
   const label=document.querySelector('.topline')
   if(label)label.textContent=note+' · Previous report'
   const preview=document.getElementById('brief')
   if(preview)preview.textContent='Previous report only. Check the publication date.'
 }
 check();window.addEventListener('pageshow',check);setInterval(check,60000)
}
function render(editions,base){
 const out=new Map(),d=editions.at(-1)
 const feed=publicFeed(d,base)
 const tracker={brief:d.widget?.brief||[],observed:d.widget?.observed||null,days:editions.filter(x=>x.date>=shiftDay(d.date,-59)).map(x=>x.historyRows?[x.date,x.historyRows]:makeDay(x))}
 const phone=read('widget/Ledger-Watch.js').replace('https://ledger-watch.invalid/',base)
 assert(phone.includes('const HOME = "'+base+'"')&&!phone.includes('ledger-watch.invalid'))
 const html=h=>h.replaceAll('href="/tracker"','href="'+base+'tracker/"')
    .replaceAll('href="/widget"','href="'+base+'widget/"')
    .replaceAll('href="/','href="'+base)
    .replace('<body>','<body><div id="lw-freshness" data-date="'+d.date+'" role="status" style="background:#ffedbe;color:#573609;padding:14px;text-align:center;font-weight:600" hidden></div>')
    .replace('</body>','<script>('+freshness.toString()+')()</script></body>')
 out.set('index.html',html(page(feed)))
 out.set('widget/index.html',html(trackerPage(feed,tracker,true,phone)))
 out.set('tracker/index.html',html(trackerPage(feed,tracker,false,'')))
 out.set('widget.js',phone)
 out.set('feed.json',encode(feed))
 out.set('widget.json',encode({...feed,tracker}))
 out.set('.nojekyll','')
 for(const e of editions)out.set('archive/'+e.date+'.json',encode(publicFeed(e,base)))
 assert(out.get('widget.json').length<=180000)
 assert.equal(out.get('archive/'+d.date+'.json'),out.get('feed.json'))
 assert(out.get('tracker/index.html').includes(base+'widget/'))
 assert(!out.get('index.html').includes('href="/'))
 return out
}
function write(path,value){
 fs.mkdirSync(path.slice(0,path.lastIndexOf('/'))||'.',{recursive:true})
 fs.writeFileSync(path+'.tmp',value)
 fs.renameSync(path+'.tmp',path)
}
const editions=json('history.json').map(check)
if(exists('editions'))for(const file of fs.readdirSync('editions').filter(n=>n.endsWith('.json')).sort()){
 const v=check(json('editions/'+file))
 assert(file===v.date+'.json'&&v.date>editions.at(-1).date,'Check edition chronology')
 editions.push(v)
}
if(mode==='test'){
 const base='https://demo.github.io/ledger-watch/'
 const snap=render(structuredClone(editions),base)
 const panel=JSON.parse(snap.get('widget.json'))
 assert.equal(panel.tracker.days.at(-1)[0],editions.at(-1).date)
 assert.equal(panel.tracker.days.at(-1)[1].length,4)
 for(const v of panel.comparison)assert(Math.abs(v.revenue_usd/v.active_addresses-v.usd_per_active_address)<=0.000000501)
 const x=structuredClone(editions.find(e=>e.coverage==='complete'&&e.widget&&e.metrics.length===4))
 x.alerts=[];x.widget.brief=[['Daily review','See the full report.']]
 assert(publicFeed(check(x),base).status==='quiet')
 x.metrics.pop()
 assert.throws(()=>check(x))
 x.coverage='partial';x.gaps=['Missing metric']
 assert.equal(publicFeed(check(x),base).status,'partial')
 x.widget.brief[0][0]='X'.repeat(41)
 assert.throws(()=>check(x))
 console.log('PASS · history, dates, ratios, subpaths, quiet, gaps and malformed data')
 process.exit(0)
}
assert(['init','publish','import','build'].includes(mode),'Expected init, import, build, publish or test')
const base=baseURL(mode==='init'?arg:read('public-url.txt').trim())
if(exists('public-url.txt')&&mode==='init')assert.equal(read('public-url.txt').trim(),base,'Refusing to repoint a live site')
const added=[]
if(mode==='publish'||mode==='import'){
 const records=mode==='publish'?[json(arg)]:json(arg)
 for(const input of records){
   if(mode==='publish'){
     assert(input.date===today&&input.widget&&!('historyRows' in input)&&!('checked_at' in input),'Use today’s dated widget edition with no checked_at')
     input.checked_at=new Date(now).toISOString()
   }
   const d=check(input)
   assert(d.date>editions.at(-1).date,'Already covered or older. Do not overwrite or re-alert.')
   added.push(d);editions.push(d)
 }
}
const files=render(structuredClone(editions),base)
if(mode==='init')fs.writeFileSync('public-url.txt',base+'\n')
for(const d of added)write('editions/'+d.date+'.json',encode(d))
for(const [name,value] of files)write('docs/'+name,value)
const d=editions.at(-1)
console.log('Built locally · '+d.date+' · '+d.coverage+' · '+d.alerts.length+' alerts · '+editions.length+' archived. Push and verify separately.')

