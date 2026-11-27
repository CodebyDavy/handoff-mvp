import json, subprocess, sys, time, urllib.request, urllib.error, os, tempfile, shutil
from pathlib import Path
from contextlib import closing
root=Path(__file__).resolve().parent
with tempfile.TemporaryDirectory() as tmp:
    shutil.copy(root/'server.py',tmp)
    existing_db = root/'handoff.db'
    if existing_db.exists():
        from sqlite3 import connect
        with closing(connect(existing_db.as_uri()+'?mode=ro', uri=True)) as source, closing(connect(Path(tmp)/'handoff.db')) as target:
            source.backup(target)
            existing = target.execute('SELECT owner, customer, data FROM records').fetchall()
    else:
        existing = []
    shutil.copytree(root/'static',Path(tmp)/'static')
    env={**os.environ,'PORT':'18993'}; p=subprocess.Popen([sys.executable,str(Path(tmp)/'server.py')],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    def call(path,data=None):
        req=urllib.request.Request('http://127.0.0.1:18993'+path, data=json.dumps(data).encode() if data is not None else None, headers={'Content-Type':'application/json'})
        with urllib.request.urlopen(req) as r:return json.load(r)
    try:
        for _ in range(40):
            try: call('/api/health'); break
            except OSError: time.sleep(.1)
        for owner, customer, stored in existing:
            expected = json.loads(stored)
            for token in (owner, customer):
                current = call('/api/record/'+token)
                for key in ('intake', 'returnRecord'):
                    section = current[key]
                    if section:
                        section.pop('reviewVersion', None)
                    if section and section['confirmedAt']:
                        assert section.pop('matchesFingerprint')
                    assert section == expected[key]
        new=call('/api/records',{'shop':'Shop','customerName':'A','item':'Laptop','issue':'Screen','condition':'Scratched','photos':[]})
        owner=new['ownerLink'].split('/')[-1]; customer=new['customerLink'].split('/')[-1]
        try: call('/api/record/'+customer+'/status',{'status':'In repair'}); raise AssertionError('customer was allowed to change status')
        except urllib.error.HTTPError as e: assert e.code==403
        call('/api/record/'+customer+'/confirm-intake',{'agree':True})
        assert call('/api/record/'+owner)['intake']['matchesFingerprint']
        call('/api/record/'+owner+'/status',{'status':'In repair'})
        call('/api/record/'+owner+'/prepare-return',{'condition':'Repaired','notes':'Charger returned'})
        call('/api/record/'+customer+'/confirm-return',{'agree':True})
        result=call('/api/record/'+owner); assert result['status']=='Returned' and result['returnRecord']['matchesFingerprint']
        assert 'customerLink' not in call('/api/record/'+customer)
        for kind, expected in [('loan','With borrower'),('rental','With renter'),('transfer','Completed'),('other','With recipient')]:
            new=call('/api/records',{'shop':'Person A','customerName':'Person B','item':'Camera','issue':'Agreement','condition':'Good','photos':[],'kind':kind})
            o=new['ownerLink'].split('/')[-1]; c=new['customerLink'].split('/')[-1]
            call('/api/record/'+c+'/confirm-intake',{'agree':True})
            result=call('/api/record/'+o)
            assert result['status']==expected and result['intake']['matchesFingerprint']
            if kind=='transfer':
                try: call('/api/record/'+o+'/prepare-return',{'condition':'Good'}); raise AssertionError('permanent transfer allowed return')
                except urllib.error.HTTPError as e: assert e.code==400
            else:
                call('/api/record/'+o+'/status',{'status':'Ready for return'})
                call('/api/record/'+o+'/prepare-return',{'condition':'Good'})
                call('/api/record/'+c+'/confirm-return',{'agree':True})
                assert call('/api/record/'+o)['status']=='Returned'
        try: call('/api/records',{'shop':'A','customerName':'B','item':'C','issue':'D','condition':'E','photos':[],'due':'2000-01-01'}); raise AssertionError('past date accepted')
        except urllib.error.HTTPError as e: assert e.code==400
        payload = {'shop':'Adé','customerName':'Míra','item':'Camera 📷',
                   'issue':'Weekend','condition':'Good','kind':'loan'}
        for side in ('giver', 'receiver'):
            new = call('/api/records', {**payload, 'creatorSide':side})
            owner, customer = [new[key].split('/')[-1] for key in ('ownerLink','customerLink')]
            prepare, confirm = (customer, owner) if side == 'giver' else (owner, customer)
            call(f'/api/record/{customer}/confirm-intake', {'agree':True})
            assert call(f'/api/record/{owner}')['intake']['matchesFingerprint']
            for token, action, body in (
                (confirm, 'prepare-return', {'condition':'Good'}),
                (prepare, 'confirm-return', {'agree':True}),
            ):
                try:
                    call(f'/api/record/{token}/{action}', body)
                    raise AssertionError(f'Wrong party could {action}')
                except urllib.error.HTTPError as e:
                    assert e.code == 403
            call(f'/api/record/{prepare}/prepare-return', {'condition':'Good'})
            call(f'/api/record/{confirm}/confirm-return', {'agree':True})
            assert call(f'/api/record/{owner}')['returnRecord']['matchesFingerprint']

        new = call('/api/records', {**payload, 'creatorSide':'giver'})
        owner, customer = [new[key].split('/')[-1] for key in ('ownerLink','customerLink')]
        old_version = call(f'/api/record/{customer}')['intake']['reviewVersion']
        call(f'/api/record/{owner}/edit-intake', {'item':'Corrected camera','reviewVersion':old_version})
        try:
            call(f'/api/record/{customer}/confirm-intake', {'agree':True,'reviewVersion':old_version})
            raise AssertionError('An older revision was accepted')
        except urllib.error.HTTPError as e:
            assert e.code == 409
        revised = call(f'/api/record/{customer}')['intake']
        assert revised['snapshot']['item'] == 'Corrected camera'
        call(f'/api/record/{customer}/confirm-intake', {'agree':True,'reviewVersion':revised['reviewVersion']})
        try:
            call(f'/api/record/{owner}/edit-intake', {'item':'Overwritten','reviewVersion':revised['reviewVersion']})
            raise AssertionError('A confirmed snapshot was edited')
        except urllib.error.HTTPError as e:
            assert e.code == 400
        confirmed = call(f'/api/record/{owner}')['intake']
        assert confirmed['fingerprint'] == revised['reviewVersion'] and confirmed['matchesFingerprint']

        new = call('/api/records', {**payload, 'kind':'other', 'creatorSide':'receiver',
                                    'returnExpected':False, 'due':'2000-01-01'})
        owner, customer = [new[key].split('/')[-1] for key in ('ownerLink','customerLink')]
        call(f'/api/record/{customer}/confirm-intake', {'agree':True})
        result = call(f'/api/record/{owner}')
        assert result['status'] == 'Completed' and result['workflow']['returnExpected'] is False
        assert result['intake']['snapshot']['due'] == ''
        try:
            call(f'/api/record/{owner}/prepare-return', {'condition':'Good'})
            raise AssertionError('Non-returnable handoff allowed a return')
        except urllib.error.HTTPError as e:
            assert e.code == 400
        print('PASS: saved links and fingerprints, all handoff types, return permissions, pending edits and dates')
    finally: p.terminate(); p.wait()
