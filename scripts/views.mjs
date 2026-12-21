const london=t=>new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',dateStyle:'medium',timeStyle:'short',hourCycle:'h23'}).format(new Date(t))
const day=t=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/London'}).format(t)
const str=(s,n)=>typeof s==='string'&&s.trim().length>0&&s.length<=n
const arr=(a,n,fn)=>Array.isArray(a)&&a.length<=n&&a.every(fn)
const only=(obj,keys)=>Object.keys(obj).sort().join()==keys.split(' ').sort().join()
const link=([label,url])=>str(label,65)&&str(url,650)&&/^https:\/\/[-a-z0-9.]+\//i.test(url)
const story=a=>only(a,'topic title effect date fact why sources')&&str(a.topic,45)&&str(a.title,110)&&['Strengthened','Weakened','Mixed','Watching'].includes(a.effect)&&/^\d{4}-\d\d-\d\d$/.test(a.date)&&a.date<=day(Date.now())&&str(a.fact,470)&&str(a.why,480)&&arr(a.sources,5,l=>Array.isArray(l)&&l.length===2&&link(l))&&a.sources.length
const valid=d=>only(d,'date headline coverage summary alerts context metrics gaps')&&d.date<=day(Date.now())&&str(d.headline,105)&&str(d.summary,320)&&['complete','partial'].includes(d.coverage)&&arr(d.alerts,10,story)&&arr(d.context,10,story)&&arr(d.gaps,8,s=>str(s,245))&&(d.coverage==='partial'?d.gaps.length:!d.gaps.length)&&arr(d.metrics,10,m=>Array.isArray(m)&&m.length===4&&link([m[0],m[3]])&&Number.isFinite(m[1])&&m[1]>=0&&Number.isInteger(m[2])&&m[2]>0)
const peers=['Solana','Ethereum','Tron','BNB Chain']
const numeric=x=>x===null||Number.isFinite(x)&&x>=0&&x<=Number.MAX_SAFE_INTEGER
function validWidget(w,edition){
 return w&&only(w,'brief activity observed')&&
   str(w.observed,32)&&/Z$/.test(w.observed)&&Number.isFinite(Date.parse(w.observed))&&day(Date.parse(w.observed))===edition.date&&Date.parse(w.observed)<=Date.now()+120000&&
   arr(w.brief,2,a=>Array.isArray(a)&&a.length===2&&str(a[0],40)&&str(a[1],56)&&!a.some(x=>/[\r\n<>]/.test(x)))&&
   w.brief.length===Math.min(2,edition.alerts.length||1)&&
   w.activity&&typeof w.activity==='object'&&Object.keys(w.activity).length===4&&peers.every(n=>{
    const a=w.activity[n]
    return Array.isArray(a)&&a.length===6&&a.every(numeric)&&(a[0]===null||Number.isSafeInteger(a[0]))
   })
}
function makeDay(d) {
 return [d.date,peers.map(n=>{
  const a=d.widget?.activity[n]??[],v=d.metrics.find(r=>r[0]===n)
  return [a[0]??null,v?.[2]??null,a[3]??null,a[1]??null,a[2]??null,v?v[1]/v[2]:null,a[4]??null,a[5]??null,v?.[1]??null]
 })]
}
const shiftDay=(date,n)=>new Date(Date.parse(date+'T00:00:00Z')+86400000*n).toISOString().slice(0,10)
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')
const fmt=s=>new Date(s+'T12:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})
const href=([title,url])=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(title)+'</a>'
const storyHTML=a=>`<article><div class="meta"><b>${esc(a.topic)}</b><span>${fmt(a.date)}</span></div><h3>${esc(a.title)}</h3><p>${esc(a.fact)}</p><p class="why"><strong class="${a.effect}">${a.effect}</strong> ${esc(a.why)}</p><div class="sources">${a.sources.map(href).join('')}</div></article>`
function page(d){
const top=Math.max(...d.comparison.map(m=>m.usd_per_active_address),0.000001)
const label=d.stale?'Update overdue':d.alerts.length?d.alerts.length+' new alert'+(d.alerts.length===1?'':'s'):d.coverage==='partial'?'Partial review':'No material change'
return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Ledger Watch | Daily brief</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f5f7f9;color:#122339;font:1rem/1.55 system-ui,-apple-system,sans-serif}header,.hero{background:#0b2235;color:#fff}header>div,main,.wrap,footer{width:min(1110px,91%);margin:auto}header>div,.meta,.sources,.row,footer,.brand,.right{display:flex;align-items:center;justify-content:space-between;gap:12px}header>div{padding:21px 0;border-bottom:1px solid #ffffff22}a,button{font:inherit;color:#066854;text-underline-offset:4px;font-weight:600}button{background:none;border:0;cursor:pointer;padding:0}button:hover,a:hover{text-decoration:underline;text-decoration-thickness:2px}a:focus-visible,button:focus-visible,summary:focus-visible{outline:3px solid #4ea6f7;outline-offset:3px}header a,header button{color:#d9e6ed;text-decoration:none;font-size:.9rem}.brand{font-size:1.25rem;letter-spacing:-.04em;font-weight:720;gap:9px}.right{gap:24px}.wrap{padding:38px 0 42px;position:relative;isolation:isolate}.topline,.meta,h2,.stamp{font-size:.875rem}.topline,h2,.meta b{font-weight:700;letter-spacing:.075em;text-transform:uppercase}.topline{color:#74edc3;display:flex;gap:15px;align-items:center;flex-wrap:wrap}.stamp{color:#b1c6d4;letter-spacing:normal;font-weight:500;text-transform:none}h1{font-size:clamp(2rem,3.3vw,2.92rem);letter-spacing:-.046em;line-height:1.09;margin:17px 0;width:min(800px,84%);text-wrap:balance}.wrap p{color:#d1dee8;font-size:1.09rem;max-width:730px;margin:0}.art{position:absolute;right:0;top:50%;transform:translateY(-50%);z-index:-1;width:26%;opacity:.8}main{display:grid;grid-template-columns:1.36fr 1fr;gap:4%;padding:30px 0 60px}h2{margin:0 0 13px;letter-spacing:.09em;color:#496079}article,.panel,details{border:1px solid #dce3e8;background:white;border-radius:15px;padding:23px;margin-bottom:23px}.meta{color:#56697b;flex-wrap:wrap;gap:5px}.meta b{color:#06735b}h3{font-size:1.35rem;letter-spacing:-.03em;line-height:1.25;margin:12px 0}p{margin:10px 0}article p,.panel p,details p{color:#394c5e}.why{padding-left:16px;border-left:3px solid #b5e7d9;margin:17px 0}.why strong{color:#096858;margin-right:4px}.why .Weakened{color:#ac3838}.why .Mixed,.why .Watching{color:#975015}.sources{justify-content:flex-start;flex-wrap:wrap;font-size:.9rem;gap:8px 19px}.panel h3{margin-top:0}.panel p,.panel summary,.muted,footer{font-size:.9rem;color:#536679}.row{margin:17px 0 6px}.row b,td{font-variant-numeric:tabular-nums}.row a{text-decoration:none;color:#1a3047}.row a:hover{text-decoration:underline}.track{background:#edf1f4;border-radius:6px;height:9px;overflow:hidden}.track div{height:100%;border-radius:6px;background:#6488a6}.track .sol{background:#07866b}details{padding:16px 20px}summary{font-weight:650;cursor:pointer}details[open] summary{margin-bottom:15px}.panel details{margin:20px 0 0;border:0;border-top:1px solid #dce3e8;border-radius:0;padding:12px 0 0}table{border-collapse:collapse;width:100%;font-size:.875rem}td,th{text-align:right;padding:6px 0}td:first-child,th:first-child{text-align:left}.warn{background:#fff4d9;color:#743900;padding:14px 5%}footer{border-top:1px solid #dce3e8;padding:18px 0 30px;flex-wrap:wrap}dialog{max-width:min(90%,540px);border:none;border-radius:16px;padding:24px;color:inherit}dialog::backdrop{background:#061826aa}textarea{font:inherit;width:100%;padding:12px;height:14rem;margin:10px 0 16px;border:1px solid #a7b9c7;border-radius:10px;resize:vertical}#copy{background:#076850;color:white;padding:9px 18px;border-radius:9px}
@media(max-width:840px){main{display:flex;flex-direction:column;gap:0}.art{display:none}h1{width:100%}.wrap{padding:28px 0}main{padding:23px 0}.right{gap:13px}.meta b{font-size:.8rem}article,.panel{padding:18px}.topline{gap:8px 16px}.brand{font-size:1.1rem}.wrap p{font-size:1rem}.right a{display:none}header>div{padding:15px 0}.right button{font-size:.875rem}.context{order:3}.maincol{display:contents}.panel{margin-bottom:18px}.side{order:2}.lead{order:1}}
</style></head><body>
<header><div><div class="brand"><svg width="29" height="29" viewBox="0 0 32 32" fill="none" stroke="#74edc3" stroke-width="2.6" stroke-linejoin="round"><path d="M2 10L16 3L30 10L16 17Z M2 16L16 23L30 16 M2 22L16 29L30 22"/></svg>Ledger Watch</div><div class="right"><a style="display:inline" href="/tracker">Tracker</a><a style="display:inline" href="/widget">Widget</a></div></div></header>
${d.stale?'<div class="warn">Today’s review is overdue. This is the last saved edition.</div>':''}
${d.gaps.length?'<div class="warn">Partial review. '+d.gaps.map(esc).join(' ')+'</div>':''}
<div class="hero"><div class="wrap"><svg class="art" viewBox="0 0 320 230" aria-hidden="true">${Array.from({length:17},(_,i)=>`<path fill="none" stroke="#62e3c2" stroke-opacity="${.2+i/34}" d="M5 ${158+i*3} Q75 ${175-i*6} 136 ${122+i*3} T235 ${65+i*6} T319 ${8+i*5}"/>`).join('')}</svg><div class="topline">${label}<span class="stamp">Checked ${d.checked_local}</span></div><h1>${esc(d.headline)}</h1><p>${esc(d.summary)}</p></div></div>
<main><div class="maincol"><section class="lead"><h2>${d.alerts.length?'What changed':'Daily review'}</h2>${d.alerts.map(storyHTML).join('')||'<article>'+(d.coverage==='partial'?'Some checks are incomplete. See the coverage note above.':'No new evidence materially changed the case for Bitcoin or Solana in this review.')+'</article>'}</section>
<section class="context">${d.context.length?'<h2>Background to watch</h2>'+d.context.map(storyHTML).join(''):''}</section></div>
<aside class="side"><h2>Network economics</h2><div class="panel"><h3>Revenue per active address</h3><p>24 hours · USD · ${fmt(d.date)}</p>${d.comparison.length?d.comparison.slice().sort((a,b)=>b.usd_per_active_address-a.usd_per_active_address).map(m=>`<div class="row">${href([m.network,m.source])}<b>$${m.usd_per_active_address.toFixed(4)}</b></div><div class="track"><div class="${m.network==='Solana'?'sol':''}" style="width:${100*m.usd_per_active_address/top}%"></div></div>`).join(''):'Comparable data unavailable.'}
<details><summary>Source figures and method</summary><table><tr><th>Chain</th><th>Revenue</th><th>Addresses</th></tr>${d.metrics.map(([n,r,a])=>`<tr><td>${esc(n)}</td><td>$${r.toLocaleString('en-US')}</td><td>${a.toLocaleString('en-US')}</td></tr>`).join('')}</table><p>${esc(d.metric_note)} Source figures may be rounded. Each network name links to its data.</p></details>
<p style="margin:18px 0 0">One person can use many addresses, and bots also count. A low figure can reflect cheap transactions. Look for sustained changes alongside repeat usage.</p></div>
<details><summary>What triggers an alert?</summary><p>Evidence that changes Bitcoin’s ability to preserve value, the risk of cryptographic attacks, or Solana’s use in payments and settlement. The review covers regulation, security incidents and sustained changes in network economics.</p><p>Routine price swings and repeated headlines stay out. A missing source is flagged separately.</p></details></aside></main>
<footer><span>Ledger Watch · London time</span><a href="/feed.json">JSON feed</a><a href="/widget">Widget</a></footer></body></html>`}
// Browser companion to the native widget. All data stays on the current origin.
function trackerPage(feed,tracker,install,source) {
 const docTitle=install?'iPhone widget':'Network activity'
 const data={tracker,install,date:feed.date,stamp:feed.checked_local,alerts:feed.alerts.map(x=>x.effect),status:feed.status,partial:feed.coverage!=='complete',headline:feed.headline}
 const safe=JSON.stringify(data).replace(/</g,'\\u003c')
 return `<!doctype html><html lang="en-GB"><head><meta charset="utf-8">
 <meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#0b1d32">
 <title>${docTitle} | Ledger Watch</title>
 <style>
 *{box-sizing:border-box}
 :root{--ink:#112d40;--line:#d9e3e8;--green:#006854;--navy:#0a1325;--muted:#4c6373;--mint:#7bd4b1;--sky:#95bdfc}
 body{margin:0;font:1rem/1.5 system-ui,-apple-system,sans-serif;background:#f4f7f9;color:var(--ink);-webkit-text-size-adjust:100%}
 a,button,summary{font:inherit;cursor:pointer;font-weight:620;text-underline-offset:.2em;color:var(--green)}
 button{border:none;background:none;padding:0}a:focus-visible,button:focus-visible,summary:focus-visible{outline:3px solid #2b91f3;outline-offset:2px}
 header{color:#fff;background:#0b1d32}nav,main{width:min(96%,1000px);margin:auto;padding:0 15px}
 nav,nav a,.row,.actions,.tabs,.lead,.end,.panelhead{display:flex;align-items:center;justify-content:space-between;gap:12px}
 nav{padding-block:17px}nav a{color:#fff;text-decoration:none;font-size:.91rem}nav a:first-child{font-size:1.13rem;letter-spacing:-.035em;gap:8px}
 h1,h2,p{margin:0}main{padding-block:30px 52px}h1{font-size:clamp(1.85rem,5vw,2.8rem);letter-spacing:-.045em;line-height:1.1}h2{font-size:1.25rem;letter-spacing:-.025em}
 .meta,.lede,.fine,.method{color:var(--muted)}.meta{font-size:.9rem;margin-top:8px}.lede{font-size:1.06rem;margin:14px 0 18px;max-width:46ch}
 .setup{display:grid;grid-template-columns:1fr 420px;gap:42px;align-items:start}.setup h1{max-width:16ch}
 #copy{background:#006652;color:white;border-radius:13px;display:flex;align-items:center;justify-content:center;gap:12px;padding:14px 24px;font-weight:680;font-size:1.04rem;width:100%;max-width:400px;box-shadow:0 3px 0 #004b3c}
 #copy:active{transform:translateY(2px)}#result{font-size:.91rem;color:#006652;min-height:1.75em;margin-top:7px}ol{margin:0 0 16px;padding:0 0 0 1.4rem}li{margin-bottom:10px;padding-left:3px}li::marker{font-weight:700;color:var(--green)}
 details{margin-top:18px}summary{font-size:.95rem}textarea{width:100%;min-height:160px;background:#fff;border:1px solid #ced8df;font:1rem/1.35 monospace;resize:vertical;padding:12px;border-radius:12px;margin-top:12px}
 .widget{background:var(--navy);color:#f5f8ff;border-radius:32px;padding:20px;box-shadow:0 15px 36px #09233c1a;font-variant-numeric:tabular-nums}
 .widget .when{color:#a9bad3;font-weight:500;font-size:.86rem}.logo{display:flex;align-items:center;gap:8px;font-weight:720;letter-spacing:-.02em}
 .news{border-bottom:1px solid #293e59;padding:9px 0 14px;margin-bottom:13px}
 .blurb{font-size:1rem;line-height:1.22;border-left:3px solid var(--accent);margin-top:12px;padding-left:10px;letter-spacing:-.02em}
 .blurb p{font-size:.895rem;color:#c7d4e9;margin-top:3px;letter-spacing:0}.blurb strong{font-weight:680}.symbol{color:var(--accent);float:right;font-size:.8rem}
 .widget .sub{font-weight:650;font-size:.93rem}.widget .sub small,.end,.widget .hdr{font-size:.8rem;color:#a9bad3;font-weight:500}
 .grid{font-variant-numeric:tabular-nums;display:grid;grid-template-columns:minmax(0,1.65fr) repeat(2,minmax(0,1fr)) minmax(0,.9fr) minmax(0,.8fr);gap:4px;text-align:right;align-items:center}
 .grid span:first-child,.grid button:first-child{text-align:left}.grid>span{min-width:0}.widget .grid{font-size:.875rem;letter-spacing:-.025em;padding:3px 0}.widget .hdr{padding-top:8px}
 .widget .grid span:nth-child(2){color:var(--mint)}.widget .grid span:nth-child(3){color:var(--sky)}
 .end{margin-top:10px}.spark{display:block;width:100%;height:18px}.fine{font-size:.9rem;margin-top:14px}.fine a{white-space:nowrap}
 .tabs{display:inline-flex;padding:4px;border:1px solid var(--line);background:#e8eff2;border-radius:13px;gap:2px}
 .tabs button{color:#415869;font-weight:600;font-size:.95rem;border-radius:9px;padding:7px 14px}
 .tabs button[aria-pressed=true]{background:white;box-shadow:0 1px 5px #122a4521;color:#0d3249}
 .panelhead{margin-top:24px;flex-wrap:wrap;gap:12px}.panelhead p{color:var(--muted);font-size:.92rem}
 .board{background:white;border:1px solid var(--line);border-radius:18px;padding:14px 22px;margin:15px 0 24px}
 #rows .grid{border-top:1px solid #e4ecef;padding:12px 0;width:100%;font-size:1rem;color:var(--ink);font-weight:500}
 #rows button.grid:hover,#rows button[aria-pressed=true]{background:#f0f8f7}
 #rows .hdr{border:none;padding:4px 0 10px;color:var(--muted);font-size:.91rem}
 #rows .grid span:first-child{padding-left:6px;font-weight:640}
 #rows .grid span:last-child{padding-right:6px}#rows .grid span:nth-child(2){color:#006854;font-weight:660}
 .chart{background:#10273e;color:white;padding:22px 26px;border-radius:18px}.chart p,.chart .end{color:#cad7e6;font-size:.94rem}
 .chart h2{margin-bottom:6px}.chart .end{font-variant-numeric:tabular-nums}.plot svg{width:100%;height:115px;display:block;margin-top:10px}
 .plot .none{padding:22px 0;color:var(--mint)}.method{margin-top:24px}.method p{margin-top:12px}.method a{display:inline-block;margin-right:12px}
 .flag{border-left:4px solid #da9d39;padding:9px 14px;margin:15px 0;background:#fff5dc;color:#543a11}
 @media(max-width:810px){.setup{grid-template-columns:1fr;gap:24px}.setup h1{max-width:none}.setup>div{width:100%;min-width:0}.widget{max-width:440px;margin:auto}.setup{max-width:540px}main{padding-block:24px}#copy{max-width:none}.panelhead{display:block}.panelhead p{margin-top:9px}.lead{display:block}.lead a{display:inline-block;margin-top:10px}}
 @media(max-width:540px){nav,main{width:100%;padding-inline:16px}nav{gap:8px}nav a{font-size:.88rem}nav a:first-child{font-size:1rem}.board{margin-inline:-9px;padding:10px 6px}#rows .grid{font-size:clamp(.78rem,3.53vw,.94rem);gap:2px}#rows .hdr{font-size:.83rem}.chart{padding:16px}.tabs{width:100%}.tabs button{padding-inline:6px;flex:auto}.widget{padding:15px;border-radius:25px}.widget .grid{font-size:clamp(.74rem,3.43vw,.925rem);gap:2px}.widget .sub{font-size:.87rem}.blurb{font-size:.92rem}.blurb p{font-size:.835rem}.widget .when{font-size:.8rem}.widget .sub small,.end{font-size:.75rem}}
 </style></head><body>
 <header><nav><a href="/"><svg width="23" height="23" viewBox="0 0 25 25" aria-hidden="true" fill="none" stroke-width="4" stroke-linecap="round"><path stroke="#95bdfc" d="M4 20v-7m16 7V10"/><path stroke="#7bd4b1" d="M12 20V4"/></svg>Ledger Watch</a><a href="${install?'/tracker':'/widget'}">${install?'Activity tracker':'iPhone widget'}</a><a href="/">Full report</a></nav></header>
 <main class="${install?'setup':''}">
 ${install?`
 <div><h1>Update your Ledger Watch widget</h1><p class="lede">Keep your Home Screen widget. Replace the script once for shorter headlines and a daily comparison of Solana and Ethereum.</p>
 <button type="button" id="copy"><svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="13" height="13" rx="3"/><path d="M16 5V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h1"/></svg><span>Copy Scriptable code</span></button>
 <p id="result" role="status" aria-live="polite"></p>
 <ol><li>Open <b>Scriptable</b> and tap the <b>•••</b> on Ledger Watch.</li><li>In the editor, tap the code, choose <b>Select All</b>, then <b>Paste</b>.</li><li>Press <b>▶</b> to preview, then close the preview and tap <b>Done</b>. Keep the same script name.</li></ol>
 <p class="fine">Tap a headline for the full report or the table for longer trends. iOS controls the exact refresh time.</p>
 <details id="details"><summary>View or copy the code manually</summary><textarea id="code" readonly spellcheck="false" aria-label="Scriptable source">${esc(source)}</textarea><p class="fine">If copying is blocked, tap inside the code, choose Select All, then Copy. You can also <a href="/widget.js">open plain text</a>.</p></details></div>
 <div><div class="widget"><div class="row"><div class="logo">Ledger Watch</div><span class="when" id="stamp"></span></div><div id="brief" class="news"></div>
 <div class="row sub">Solana vs Ethereum <small id="caps"></small></div><div id="mini"></div><div class="end"><span id="pub"></span><span>7d · ratio trend</span></div></div>
 <p class="fine">Preview with the latest data. Each line tracks the SOL/ETH ratio over up to seven days. A dash means too few readings. <a href="/tracker">Explore the numbers</a></p></div>`:`
 <div class="lead"><div><h1>Network activity</h1><p class="meta" id="stamp"></p></div><a href="/">Read today’s news</a></div>
 <div id="status"></div>
 <div class="panelhead"><div class="tabs" id="peers" aria-label="Compare Solana with"></div><p>Solana divided by the selected base chain</p></div>
 <div class="board" id="rows"></div>
 <div class="row"><h2>Relative activity</h2><div class="tabs" id="period" style="width:auto"><button data-n="7">7 days</button><button data-n="30">30 days</button></div></div>
 <p class="fine" style="margin:6px 0 12px">Choose a metric above to see how the ratio has changed.</p>
 <div class="chart"><h2 id="metric"></h2><p id="caption"></p><div id="plot" class="plot"></div></div>
 <section class="method"><h2>How to read this</h2>
 <p>Transactions, activity and revenue cover 24 hours. A ratio of 2× means Solana recorded twice the figure of the selected chain. A higher count can reflect cheap transactions or automated traffic. It does not by itself imply more people, more value or a better investment.</p>
 <p><b>Transactions and addresses.</b> Reported base-layer counts exclude separate Ethereum rollups. Counting rules, failed transactions, votes and bots can differ. An address need not represent one person.</p>
 <p><b>Applications.</b> DEX volume measures trading through decentralised exchanges. App fees measure what users pay to tracked apps. App revenue measures the portion retained under the provider’s definitions. These figures measure economic activity. They cannot tell us how many people used the apps.</p>
 <p><b>Chain economics.</b> Revenue per active address divides chain revenue by active addresses. It is separate from app revenue. Stablecoins and native-token market caps are balances at a point in time. Market cap does not measure usage. All money figures are in US dollars.</p>
 <p id="observed"></p><p id="links"></p></section>`}
 </main><script>const data=${safe};(${client.toString()})(data)</script></body></html>`
}

function client({tracker,install,date,stamp,alerts,status,partial,headline}){
 const by=k=>document.getElementById(k), el=(tag,text='',klass='')=>{
  const e=document.createElement(tag); e.textContent=text;e.className=klass;return e
 }
 const format=(d,year=false)=>new Date(d+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:year?'numeric':undefined,timeZone:'UTC'})
 const dateAt=i=>new Date(Date.parse(date+'T00:00:00Z')+86400000*i).toISOString().slice(0,10)
 const names=['Solana','Ethereum','Tron','BNB Chain'], ticker=['SOL','ETH','TRX','BNB']
 const labels=['Transactions','Active addrs','DEX volume','App fees','App revenue','Rev / addr','Stablecoins','Market cap','Chain rev']
 const long=['Transactions','Active addresses','Decentralised exchange volume','App fees','App revenue','Chain revenue per active address','Stablecoin market cap','Native-token market cap','Chain revenue']
 const days=Object.fromEntries(tracker.days), current=days[date]
 let peer=1,k=1,n=7
 const valid=Number.isFinite
 const ratio=(x,y)=>valid(x)&&y>0?x/y:null
 const fmt=(x,i)=>{
   if(!valid(x))return '–'
   if(i===5)return x>0&&x<.00005?'<$0.0001':'$'+x.toFixed(4)
   const m=x>=1e9?1e9:x>=1e6?1e6:x>=1e3?1e3:1
   return (i>=2?'$':'')+(x/m).toFixed(x/m>=100||m===1?0:x/m>=10?1:2)+(m===1e9?'B':m===1e6?'M':m===1e3?'K':'')
 }
 const mult=x=>!valid(x)?'–':x>0&&x<.01?'<.01×':x.toFixed(x>=10?1:2)+'×'
 function series(i){return Array.from({length:n},(_,j)=>{
   const d=dateAt(j+1-n),a=days[d]
   return {d,r:a?ratio(a[0][i],a[peer][i]):null}
 })}
 function svg(points,small) {
   const vals=points.map(p=>p.r).filter(valid)
   if(vals.length<2)return el('span','–')
   const min=Math.min(...vals),max=Math.max(...vals),W=small?64:600,H=small?18:115
   const make=(name,attrs)=>{const x=document.createElementNS('http://www.w3.org/2000/svg',name)
     for(const a in attrs)x.setAttribute(a,attrs[a]);return x}
   const frame=make('svg',{viewBox:[0,0,W,H].join(' '),preserveAspectRatio:'none','aria-label':'Ratio from '+mult(vals[0])+' to '+mult(vals.at(-1)),role:'img'})
   if(small)frame.setAttribute('class','spark')
   const stroke=small?(install?'#95bdfc':'#217d77'):'#7be3be'
   let prev=null
   if(!small)for(const y of [8,H/2,H-8])frame.append(make('path',{d:'M0 '+y+'H'+W,stroke:'#30475b','stroke-dasharray':'3 4'}))
   points.forEach((p,j)=>{
     if(!valid(p.r)){prev=null;return}
     const inset=small?2:8,x=inset+j*(W-inset*2)/(points.length-1)
     const y=min===max?H/2:H-inset-(p.r-min)*(H-inset*2)/(max-min)
     if(prev)frame.append(make('path',{d:'M'+prev+'L'+x+','+y,stroke,fill:'none','stroke-width':small?1.6:2.8,'vector-effect':'non-scaling-stroke'}))
     prev=x+','+y
     const point=make('circle',{cx:x,cy:y,r:small?(j===points.length-1?2:1):4,fill:stroke})
     const title=make('title',{});title.textContent=format(p.d)+' · '+mult(p.r);point.append(title);frame.append(point)
   })
   return frame
 }
 function drawTable(){
   const table=by(install?'mini':'rows');table.replaceChildren()
   const head=el('div','','grid hdr')
   for(const v of ['24h · L1','SOL',ticker[peer],'SOL/'+ticker[peer],n+'d'])head.append(el('span',v))
   table.append(head)
   for(const i of (install?[0,1,2,3,4,5]:[0,1,2,3,4,5,8,6,7])){
    const a=current[0][i],b=current[peer][i]
    const r=el(install?'div':'button','','grid')
    for(const s of [labels[i],fmt(a,i),fmt(b,i),mult(ratio(a,b))])r.append(el('span',s))
    const end=el('span');end.append(svg(series(i),true));r.append(end)
    if(!install){
      r.setAttribute('aria-pressed',String(i===k));r.title=long[i]
      r.onclick=()=>{k=i;drawTable();drawChart();by('rows').querySelector('[aria-pressed=true]').focus({preventScroll:true})}
    }
    table.append(r)
   }
 }
 function drawChart(){
   const p=series(k),a=p.filter(x=>valid(x.r)),container=by('plot')
   container.replaceChildren()
   by('metric').textContent=long[k]+' · SOL/'+ticker[peer]
   by('caption').textContent='Latest '+mult(p.at(-1).r)+' · '+a.length+' of '+n+' daily readings'
   if(a.length<2){container.append(el('p',a.length?'First observation recorded on '+format(a[0].d)+'. A second reading is needed to plot the trend.':'No comparable readings for this period.','none'));return}
   const ends=el('div','','end')
   ends.append(el('span',format(a[0].d)+' · '+mult(a[0].r)),el('span',format(a.at(-1).d)+' · '+mult(a.at(-1).r)))
   container.append(svg(p,false),ends)
   const readings=el('details'),title=el('summary','Daily ratios')
   title.style.color='#9fe4d6';readings.append(title)
   for(const v of [...a].reverse()){
    const r=el('div','','end');r.append(el('span',format(v.d)),el('span',fmt(days[v.d][0][k],k)+' / '+fmt(days[v.d][peer][k],k)),el('span',mult(v.r)));readings.append(r)
   }
   container.append(readings)
 }
 const warn=status==='stale'?'Last edition only. Today’s review is overdue.':partial?'Incomplete review. Check the full report for gaps.':''
 if(install){
   const copy=by('copy'),box=by('code')
   copy.onclick=async()=>{
     let ok=false
     try{if(!box.value.startsWith('// Variables used by Scriptable.')||box.value.length<10000)throw Error();await navigator.clipboard.writeText(box.value);ok=true}catch(_){
       by('details').open=true;box.focus();box.select();box.setSelectionRange(0,box.value.length)
       try{ok=document.execCommand('copy')}catch(_){}
     }
     by('result').textContent=ok?'Copied. Open Scriptable and paste into Ledger Watch.':'Select all the code below, then choose Copy.'
     if(ok)copy.querySelector('span').textContent='Copied'
   }
   by('stamp').textContent=alerts.length+' alert'+(alerts.length===1?'':'s')+' · '+format(date)
   if(warn)by('brief').append(el('strong',warn))
   else{
    const brief=tracker.brief.length?tracker.brief:[[headline,'Open the report for details.']]
    if(!alerts.length)by('brief').append(el('strong','No material changes'))
    brief.forEach(([t,note],i)=>{
      const block=el('div','','blurb'),effect=alerts[i]||'Watching'
      const [mark,c]={Strengthened:['▲','#7bd4b1'],Weakened:['▼','#fe9495'],Watching:['•','#95bdfc'],Mixed:['◆','#f5c36a']}[effect]
      block.style.setProperty('--accent',c)
      const sign=el('span',mark,'symbol');sign.title=effect;sign.setAttribute('aria-label',effect)
      block.append(sign,el('strong',t),el('p',note))
      by('brief').append(block)
    })
   }
   const cap=ratio(current[1][7],current[0][7])
   by('caps').textContent=valid(cap)?'ETH cap '+cap.toFixed(1)+'× SOL':'Base layers'
   by('pub').textContent='Published '+stamp.split(', ').at(-1)
   drawTable()
 }else{
   by('stamp').textContent='Morning edition · '+stamp
   if(warn)by('status').append(el('div',warn,'flag'))
   for(let j=1;j<=3;j++){
     const b=el('button',names[j]);by('peers').append(b)
     b.onclick=()=>{peer=j;update()}
   }
   function update(){
     Array.from(by('peers').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i+1===peer)))
     Array.from(by('period').children).forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.n)===n)))
     drawTable();drawChart()
   }
   for(const b of by('period').children)b.onclick=()=>{n=Number(b.dataset.n);update()}
   by('observed').textContent='Address and chain revenue data come from the '+stamp+' edition. '+
     (tracker.observed?'Additional data checked '+new Date(tracker.observed).toLocaleString('en-GB',{timeZone:'Europe/London',dateStyle:'medium',timeStyle:'short'})+' UK. ':'')+
     'Rolling windows may overlap. Dashes indicate missing data or an undefined ratio. Lines show the ratio by day, with gaps left blank. Each row has its own scale.'
   for(const [j,slug] of ['solana','ethereum','tron','bsc'].entries()){
    const l=el('a',names[j]);l.href='https://defillama.com/chain/'+slug;by('links').append(l)
   }
   by('links').prepend('Source · DefiLlama  ')
   update()
 }
}

export {london,day,valid,validWidget,peers,makeDay,shiftDay,page,trackerPage}
