import base64, hashlib, json, os, secrets, sqlite3, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse
from pathlib import Path

ROOT=Path(__file__).parent
DEMO = os.getenv('HANDOFF_DEMO') == '1'
DB = ROOT / ('handoff-demo.db' if DEMO else 'handoff.db')
DEMO_RECORD_LIMIT = 100
MAX_BODY=7_000_000

def db():
    c=sqlite3.connect(DB, timeout=10); c.row_factory=sqlite3.Row; return c

def init():
    with db() as c: c.execute('CREATE TABLE IF NOT EXISTS records (id TEXT PRIMARY KEY, owner TEXT NOT NULL, customer TEXT NOT NULL, data TEXT NOT NULL)')

def digest(obj):
    raw=json.dumps(obj, sort_keys=True, separators=(',',':'), ensure_ascii=False).encode()
    return hashlib.sha256(raw).hexdigest()

def clean(v, limit=500): return str(v or '').strip()[:limit]
TYPES={'repair':('Repair', True, ['Received','In repair','Ready for collection']), 'loan':('Loan', True, ['With borrower','Ready for return']), 'rental':('Rental', True, ['With renter','Ready for return']), 'transfer':('Permanent transfer', False, []), 'other':('Other handoff', True, ['With recipient','Ready for return'])}

def handoff_fields(data, return_expected, existing_due=None):
    fields={k:clean(data.get(k),1000) for k in ['shop','customerName','item','issue','condition','accessories','due']}
    if any(not fields[k] for k in ['shop','customerName','item','issue','condition']): raise ValueError('Complete the required fields.')
    if not return_expected:
        fields['due'] = ''
    if fields['due'] and fields['due'] != existing_due:
        from datetime import date
        try: parsed=date.fromisoformat(fields['due'])
        except ValueError: raise ValueError('Enter a valid date.')
        if parsed < date.today(): raise ValueError('Choose today or a future date.')
    photos=data.get('photos',[])
    if DEMO and photos:
        raise ValueError('The public demo accepts fictional text details only. Remove the photos to continue.')
    if not isinstance(photos,list) or len(photos)>3: raise ValueError('Add at most three photos.')
    for p in photos:
        if not isinstance(p,str) or not p.startswith(('data:image/jpeg;base64,','data:image/png;base64,','data:image/webp;base64,')) or len(p)>1_600_000: raise ValueError('Invalid or oversized image.')
        image = base64.b64decode(p.split(',',1)[1],validate=True)
        if not image or len(image) > 1_000_000:
            raise ValueError('Each photo must be between 1 byte and 1 MB.')
    return {**fields, "photos": photos}

def workflow(snapshot):
    kind = snapshot.get('kind', 'repair')
    creator_side = snapshot.get('creatorSide')
    # Existing records retain their original return permissions.
    return_preparer = 'customer' if creator_side == 'giver' else 'owner'
    return {
        'returnExpected': snapshot.get('returnExpected', TYPES[kind][1]),
        'returnPreparer': return_preparer,
        'returnConfirmer': 'owner' if return_preparer == 'customer' else 'customer',
    }

def now(): return time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime())

class Handler(BaseHTTPRequestHandler):
    def log_request(self, code='-', size='-'):
        path = urlparse(self.path).path
        if path.startswith('/api/record/'):
            path = '/api/record/[private]'
        self.log_message('%s %s %s %s', self.command, path, code, size)

    def end_headers(self):
        self.send_header('Referrer-Policy', 'no-referrer')
        self.send_header('X-Content-Type-Options', 'nosniff')
        super().end_headers()

    def sendjson(self, code, obj):
        b=json.dumps(obj,ensure_ascii=False).encode(); self.send_response(code); self.send_header('Content-Type','application/json; charset=utf-8'); self.send_header('Cache-Control','no-store'); self.send_header('Content-Length',str(len(b))); self.end_headers(); self.wfile.write(b)
    def body(self):
        n=int(self.headers.get('Content-Length','0'))
        if n<=0 or n>MAX_BODY: raise ValueError('Request too large or empty')
        v=json.loads(self.rfile.read(n));
        if not isinstance(v,dict): raise ValueError('Expected an object')
        return v
    def do_GET(self):
        path=urlparse(self.path).path
        if path=='/api/health': return self.sendjson(200,{'ok':True})
        if path.startswith('/api/record/'):
            token=path.split('/')[-1]
            with db() as c: row=c.execute('SELECT * FROM records WHERE owner=? OR customer=?',(token,token)).fetchone()
            if not row: return self.sendjson(404,{'error':'Link not found'})
            data=json.loads(row['data']); role='owner' if token==row['owner'] else 'customer'
            if role=='owner': data['customerLink']='/#customer/'+row['customer']
            if not data['intake']['confirmedAt']:
                data['intake']['reviewVersion']=digest(data['intake']['snapshot'])
            data['role']=role
            data['workflow']=workflow(data['intake']['snapshot'])
            for section in ('intake','returnRecord'):
                x=data.get(section)
                if x and x.get('confirmedAt'): x['matchesFingerprint']=digest(x['snapshot'])==x['fingerprint']
            return self.sendjson(200,data)
        if path=='/': path='/index.html'
        if path not in ['/index.html','/app.js','/style.css','/qie-config.js']: self.send_error(404); return
        f=ROOT/'static'/path.lstrip('/'); b=f.read_bytes()
        if DEMO and path=='/index.html':
            b=b.replace(b'Local MVP', b'Public demo').replace(
                b'<body>', b'<body class="public-demo"><p class="notice">Public demo. Use fictional details only. Records may be reset.</p>', 1)
        self.send_response(200); self.send_header('Content-Type',{'html':'text/html; charset=utf-8','js':'text/javascript; charset=utf-8','css':'text/css; charset=utf-8'}[f.suffix[1:]]); self.send_header('Content-Length',str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_POST(self):
        try:
            data=self.body(); path=urlparse(self.path).path
            if path=='/api/records':
                kind=data.get('kind','repair')
                if kind not in TYPES: raise ValueError('Invalid handoff type.')
                creator_side = data.get('creatorSide')
                if 'creatorSide' in data and creator_side not in ('giver', 'receiver'):
                    raise ValueError('Choose your role in the handoff.')
                return_expected = data.get('returnExpected', TYPES[kind][1]) if kind == 'other' else TYPES[kind][1]
                if type(return_expected) is not bool:
                    raise ValueError('Choose whether the item is expected back.')
                fields=handoff_fields(data, return_expected)
                rid=secrets.token_hex(5).upper(); owner=secrets.token_urlsafe(32); customer=secrets.token_urlsafe(32)
                snapshot={'id':rid,'createdAt':now(),**fields,'kind':kind}
                if creator_side is not None:
                    snapshot['creatorSide'] = creator_side
                if kind == 'other':
                    snapshot['returnExpected'] = return_expected
                record={'id':rid,'intake':{'snapshot':snapshot,'confirmedAt':None,'fingerprint':None},'status':'Awaiting confirmation','events':[{'at':now(),'text':'Handoff created by initiator'}],'returnRecord':None}
                with db() as c:
                    c.execute('BEGIN IMMEDIATE')
                    if DEMO and c.execute('SELECT COUNT(*) FROM records').fetchone()[0] >= DEMO_RECORD_LIMIT:
                        return self.sendjson(429, {'error':'The public demo has reached its record limit.'})
                    c.execute('INSERT INTO records VALUES (?,?,?,?)',
                              (rid,owner,customer,json.dumps(record,ensure_ascii=False)))
                return self.sendjson(201,{'ownerLink':'/#owner/'+owner,'customerLink':'/#customer/'+customer,'id':rid})
            parts=path.strip('/').split('/')
            if len(parts)!=4 or parts[:2]!=['api','record']: return self.sendjson(404,{'error':'Not found'})
            token,action=parts[2:]
            with db() as c:
                c.execute('BEGIN IMMEDIATE'); row=c.execute('SELECT * FROM records WHERE owner=? OR customer=?',(token,token)).fetchone()
                if not row: return self.sendjson(404,{'error':'Link not found'})
                record=json.loads(row['data']); role='owner' if token==row['owner'] else 'customer'; event=None
                kind=record['intake']['snapshot'].get('kind','repair')
                if kind not in TYPES: raise ValueError('Unknown handoff type.')
                permissions = workflow(record['intake']['snapshot'])
                return_expected = permissions['returnExpected']
                statuses = TYPES[kind][2]
                if action=='edit-intake' and role=='owner':
                    intake = record['intake']
                    if intake['confirmedAt']:
                        raise ValueError('A confirmed handoff cannot be edited.')
                    snapshot = intake['snapshot']
                    if data.get('reviewVersion') != digest(snapshot):
                        return self.sendjson(409, {'error':'The handoff changed. Reopen it before editing.'})
                    fields = handoff_fields({**snapshot, **data}, return_expected, snapshot.get('due'))
                    snapshot.update(fields)
                    intake['edited'] = True
                    event = 'Initiator corrected the pending handoff'
                elif action=='confirm-intake' and role=='customer':
                    if record['intake']['confirmedAt']: raise ValueError('Intake already confirmed.')
                    if data.get('agree') is not True: raise ValueError('Confirmation is required.')
                    version = digest(record['intake']['snapshot'])
                    if (record['intake'].get('edited') or 'reviewVersion' in data) and data.get('reviewVersion') != version:
                        return self.sendjson(409, {'error':'The handoff changed. Reopen it and review the current details.'})
                    record['intake']['fingerprint']=version; record['intake']['confirmedAt']=now(); record['status']=statuses[0] if return_expected else 'Completed'; event='Other party confirmed the handoff'
                elif action=='status' and role=='owner':
                    status=data.get('status')
                    if not record['intake']['confirmedAt'] or record['returnRecord'] or not return_expected or status not in statuses: raise ValueError('Status cannot be changed now.')
                    record['status']=status; event='Initiator updated status: '+status
                elif action=='prepare-return' and role==permissions['returnPreparer']:
                    if not return_expected or not record['intake']['confirmedAt'] or record['returnRecord']: raise ValueError('Return cannot be prepared now.')
                    condition=clean(data.get('condition'),1000); notes=clean(data.get('notes'),1000)
                    if not condition: raise ValueError('Add the return condition.')
                    record['returnRecord']={'snapshot':{'id':record['id'],'condition':condition,'notes':notes,'preparedAt':now()},'confirmedAt':None,'fingerprint':None}; record['status']='Awaiting return confirmation'; event='Return details submitted by '+('the initiator' if role=='owner' else 'the other party')
                elif action=='confirm-return' and role==permissions['returnConfirmer']:
                    rr=record['returnRecord']
                    if not rr or rr['confirmedAt'] or data.get('agree') is not True: raise ValueError('Return cannot be confirmed now.')
                    rr['fingerprint']=digest(rr['snapshot']); rr['confirmedAt']=now(); record['status']='Returned'; event='Return confirmed by '+('the initiator' if role=='owner' else 'the other party')
                else: return self.sendjson(403,{'error':'Action not permitted for this link.'})
                record['events'].append({'at':now(),'text':event}); c.execute('UPDATE records SET data=? WHERE id=?',(json.dumps(record,ensure_ascii=False),row['id']))
            self.sendjson(200,{'ok':True})
        except (ValueError,KeyError,TypeError,json.JSONDecodeError) as e: self.sendjson(400,{'error':str(e)})
        except Exception as e: print('Server error:',repr(e)); self.sendjson(500,{'error':'Something went wrong.'})

if __name__=='__main__':
    init(); host=os.getenv('HANDOFF_HOST','127.0.0.1'); port=int(os.getenv('PORT','8000')); print(f'HandOff running at http://{host}:{port}',flush=True); ThreadingHTTPServer((host,port),Handler).serve_forever()
