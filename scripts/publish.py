"""Portable Ledger Watch publisher. Python 3.10+, Node 22+. No account tokens."""
from pathlib import Path
import datetime as dt
import json, os, re, subprocess, sys, tempfile, time, urllib.request, urllib.parse
from zoneinfo import ZoneInfo
ROOT=Path(__file__).resolve().parents[1]
os.chdir(ROOT)
def js(*args):
    subprocess.run(['node','scripts/pages.mjs',*args],check=True)
def local(name):
    return json.loads(Path(name).read_text('utf-8'))
def get(url):
    req=urllib.request.Request(url, headers={'Cache-Control':'no-cache','Accept':'*/*'})
    with urllib.request.urlopen(req,timeout=16) as r:
        if r.status!=200 or r.url!=url: raise ValueError('Unexpected redirect or HTTP status')
        b=r.read(1000001)
        if len(b)>1000000: raise ValueError('Oversized response')
        return b.decode('utf-8')
def verify():
    base=Path('public-url.txt').read_text().strip()
    d=local('docs/feed.json')
    for i in range(9):
        try:
            for name in ['feed.json','widget.json','archive/'+d['date']+'.json','widget.js','tracker/','widget/','']:
                page=get(base+name+'?check='+str(time.time_ns()))
                src=Path('docs')/(name+'index.html' if not name or name.endswith('/') else name)
                if name.endswith('.json'):
                    if json.loads(page)!=local(src): raise ValueError('JSON mismatch at '+name)
                elif page!=src.read_text('utf8'): raise ValueError('Page mismatch at '+name)
            print('Verified public edition',d['checked_at'],d['coverage'],len(d['alerts']),'alerts',base)
            return
        except (ValueError,OSError) as e:
            if i==8: raise
            print('Waiting for Pages propagation',i+1,type(e).__name__,flush=True)
            time.sleep(min(45,5*(i+1)))
def sync(old):
    if not re.fullmatch(r'https://[a-zA-Z0-9.-]+\.chatgpt\.site/',old):
        raise ValueError('Provide only the former public dashboard root')
    remote=json.loads(get(old+'widget.json'))
    if remote.get('version')!=1: raise ValueError('Unexpected feed format')
    t=remote['tracker']
    dates=dict(t['days'])
    end=dt.date.fromisoformat(remote['date'])
    start=max([dt.date.fromisoformat(local('history.json')[-1]['date'])]+
              [dt.date.fromisoformat(f.stem) for f in Path('editions').glob('*.json')])
    if end<=start:
        print('Snapshot is already up to date')
        return
    if end>dt.datetime.now(ZoneInfo('Europe/London')).date(): raise ValueError('Future edition')
    imported=[]
    while start<end:
        start+=dt.timedelta(days=1)
        k=start.isoformat()
        raw=json.loads(get(old+'archive/'+k+'.json'))
        if raw['date']!=k: raise ValueError('Wrong archive day')
        d={key:raw[key] for key in 'date coverage headline summary alerts context metrics gaps checked_at'.split()}
        for item in d['alerts']+d['context']:
            for pair in item['sources']:
                if pair[1].startswith(old+'archive/'): pair[1]=pair[1].replace(old,'https://archive.invalid/',1)
        if k in dates:
            if k==remote['date'] and t.get('observed') and t.get('brief'):
                if d['checked_at']!=remote['checked_at']: raise ValueError('Archive changed during import')
                d['widget']={'observed':t['observed'],'brief':t['brief'],'activity':{
                    name:[a[j] for j in (0,3,4,2,6,7)] for name,a in
                    zip(('Solana','Ethereum','Tron','BNB Chain'),dates[k],strict=True)}}
            else:
                # The source publishes these ratios but no historical observation times.
                d['historyRows']=dates[k]
        imported.append(d)
    with tempfile.TemporaryDirectory() as dr:
        tmp=Path(dr)/'import.json'
        tmp.write_text(json.dumps(imported))
        js('import',str(tmp))
if __name__=='__main__':
    args=sys.argv[1:]
    if args==['verify']: verify()
    elif len(args)==2 and args[0]=='sync': sync(args[1])
    elif len(args)==1 and args[0] in ('test','build'): js(*args)
    elif len(args)==2 and args[0]=='init': js(*args)
    elif len(args)==1 and args[0].endswith('.json'): js('publish',args[0])
    else: sys.exit('Use init URL/, sync OLD_URL/, test, build, /path/to/edition.json or verify. See README.md.')

