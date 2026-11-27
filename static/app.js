const app=document.querySelector('#app');
const TYPES={repair:{name:'Repair',roles:['Repairer or shop','Customer'],description:'Issue or requested repair',due:'Estimated collection',statuses:['Received','In repair','Ready for collection'],returns:true},loan:{name:'Loan',roles:['Lender','Borrower'],description:'Purpose or agreed terms',due:'Expected return date',statuses:['With borrower','Ready for return'],returns:true},rental:{name:'Rental',roles:['Owner or rental provider','Renter'],description:'Rental details or agreed terms',due:'Expected return date',statuses:['With renter','Ready for return'],returns:true},transfer:{name:'Permanent transfer',roles:['Person handing over','Person receiving'],description:'Transfer details or agreed terms',due:'Date (optional)',statuses:[],returns:false},other:{name:'Other handoff',roles:['Person handing over','Person receiving'],description:'Purpose or agreed terms',due:'Expected return date',statuses:['With recipient','Ready for return'],returns:true}};
const typeFor=i=>TYPES[i.kind||'repair']||TYPES.repair;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const saved=()=>{try{return JSON.parse(localStorage.getItem('handoffRecords')||'[]')}catch{return []}};
const date=s=>s?new Date(s).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'}):'—';
const api=async(url,body)=>{let r=await fetch(url,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{});let j=await r.json();if(!r.ok)throw Error(j.error||'Request failed');return j};
const toast=t=>{let x=document.querySelector('#toast');x.textContent=t;x.style.display='block';setTimeout(()=>x.style.display='none',2600)};
function dashboard(){let list=saved();app.innerHTML=`<div class="topline">Your workspace / Overview</div><div class="hero"><div><h1>A clearer way to<br>hand things over<span style="color:#9ac84e">.</span></h1><p>A shared record for the things that change hands.</p></div><a class="button" href="#new">＋ &nbsp; New handoff</a></div><div class="grid"><section class="card"><div class="card-head"><div><h2>Recent handoffs</h2><p class="muted">Records created in this browser. Keep a private copy of each management link.</p></div><span class="counter">${list.length} total</span></div>${list.length?`<div class="records">${list.map(x=>`<a class="record" href="${esc(x.link)}"><div><strong>${esc(x.item)}</strong><small>${esc(x.customer)} · ${esc(x.id)}</small></div><span class="status">Open record ↗</span></a>`).join('')}</div>`:`<div class="empty"><div class="empty-icon">▣</div><h3>Nothing handed off yet</h3><p>Create your first record to keep track of an item, its condition, and the people responsible.</p><a class="button secondary" href="#new">＋ &nbsp; Create a handoff</a></div>`}</section><aside class="side"><section class="card dark"><div class="eyebrow">A LITTLE MORE PEACE OF MIND</div><h2>Good handoffs start<br>with clear details.</h2><p class="muted">Document the condition together, so everyone knows what was agreed.</p></section><section class="card"><h2>How it works</h2><div class="steps"><div class="step"><span class="num">01</span><div><strong>Record the details</strong><p>Add the item, condition and photos.</p></div></div><div class="step"><span class="num">02</span><div><strong>Share for confirmation</strong><p>Let the other person review the handoff.</p></div></div><div class="step"><span class="num">03</span><div><strong>Follow the handoff</strong><p>Keep everyone on the same page.</p></div></div></div></section><div class="notice"><strong>Prototype mode.</strong> Records are stored on the server. Wallet anchoring is available on configured networks.</div></aside></div>`}
function form(){app.innerHTML=`<a class="back" href="#">← &nbsp; Back to workspace</a><h1 class="page-title">Create a handoff</h1><p class="muted intro">Record the item and the people involved.</p><div class="split"><form class="card" id="create"><div class="card-head"><div><h2>Handoff details</h2><p class="muted">Fields marked * are required.</p></div></div><div class="form-grid"><div class="field full"><label for="kind">Handoff type *</label><select id="kind" name="kind"><option value="repair">Send for repair</option><option value="loan">Lend or borrow</option><option value="rental">Rent out</option><option value="transfer">Permanent transfer</option><option value="other">Other handoff</option></select><span class="hint" id="type-hint"></span></div><div class="field full"><label for="creator-side">Your role at the handoff *</label><select id="creator-side" name="creatorSide"><option value="giver">I am handing over the item</option><option value="receiver">I am receiving the item</option></select></div><div class="field full" id="return-choice" hidden><label for="return-expected">Will the item be returned?</label><select id="return-expected" name="returnExpected"><option value="yes">Yes</option><option value="no">No</option></select></div><div class="field"><label for="party-one" id="role-one">Repairer or shop *</label><input id="party-one" name="shop" required maxlength="100" placeholder="Name of the person or business"></div><div class="field"><label for="party-two" id="role-two">Customer *</label><input id="party-two" name="customerName" required maxlength="100" placeholder="Name of the other person"></div><div class="field"><label for="create-item">Item *</label><input id="create-item" name="item" required maxlength="150" placeholder="e.g. Dell Latitude laptop"></div><div class="field" id="due-field"><label for="due" id="due-label">Estimated collection</label><input id="due" name="due" type="date"></div><div class="field full"><label for="create-issue" id="issue-label">Issue or requested repair *</label><textarea id="create-issue" name="issue" required maxlength="1000" placeholder="Describe the purpose and agreed details"></textarea></div><div class="field full"><label for="create-condition">Visible condition at handoff *</label><textarea id="create-condition" name="condition" required maxlength="1000" placeholder="e.g. Scratch on lid; screen intact"></textarea></div><div class="field full"><label for="create-accessories">Accessories included</label><input id="create-accessories" name="accessories" maxlength="500" placeholder="e.g. Charger, laptop bag — or none"></div><div class="field full" id="photo-field"><label for="create-photos">Condition photos</label><input id="create-photos" name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple><span class="hint">Up to 3 photos, 1 MB each. Avoid sensitive information in photos.</span><div class="photos" id="photo-preview"></div></div></div><p class="error" id="err"></p><div class="actions"><button type="submit">Create handoff &nbsp; →</button><a class="button secondary" href="#">Cancel</a></div></form><aside class="side"><div class="card dark"><div class="eyebrow">BEFORE YOU START</div><h2>Take a moment.<br>Get the details right.</h2><p class="muted">Review the item together. A specific description and clear photos help both sides know what was handed over.</p></div><div class="notice"><strong>Use fictional details.</strong> Anyone with a record link can access it.</div></aside></div>`;document.querySelector('#create').onsubmit=create;const picker=document.querySelector('#kind');const side=document.querySelector('#creator-side'), expected=document.querySelector('#return-expected');
function sync(){
    const t=TYPES[picker.value], other=picker.value==='other';
    const returns=t.returns&&(!other||expected.value==='yes');
    const creatorFirst=(side.value==='receiver')===(picker.value==='repair');
    document.querySelector('#return-choice').hidden=!other;
    document.querySelector('#due-field').hidden=!returns;
    document.querySelector('#due').disabled=!returns;document.querySelector('#role-one').textContent=t.roles[0]+(creatorFirst?' (you) *':' *');document.querySelector('#role-two').textContent=t.roles[1]+(!creatorFirst?' (you) *':' *');document.querySelector('#issue-label').textContent=t.description+' *';document.querySelector('#due-label').textContent=t.due;document.querySelector('#type-hint').textContent=returns?'The initial recipient records the return. The person receiving it back confirms.':'This handoff ends after the other party confirms.'}
for(const input of [picker,side,expected])input.onchange=sync;
const upload=document.querySelector('#create-photos');
upload.onchange=()=>{
    const preview=document.querySelector('#photo-preview');
    for(const image of preview.querySelectorAll('img')) URL.revokeObjectURL(image.src);
    preview.replaceChildren();
    const files=[...upload.files];
    const valid=files.length<=3&&files.every(file=>file.size>0&&file.size<=1_000_000);
    upload.setCustomValidity(valid?'':'Choose up to three nonempty photos, 1 MB each.');
    if(!valid){upload.reportValidity();return;}
    for(const file of files){
        const image=new Image();
        image.alt=file.name;
        image.src=URL.createObjectURL(file);
        image.onload=image.onerror=()=>URL.revokeObjectURL(image.src);
        preview.append(image);
    }
};
sync();}
function readFile(f){return new Promise((resolve,reject)=>{let r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(f)})}
async function create(e){e.preventDefault();let f=e.target,b=f.querySelector('button'),err=document.querySelector('#err');try{b.disabled=true;err.textContent='';let d=Object.fromEntries(new FormData(f));d.returnExpected=d.returnExpected==='yes';let files=[...f.photos.files];if(files.length>3||files.some(x=>x.size>1_000_000))throw Error('Choose up to three images, each under 1 MB.');d.photos=await Promise.all(files.map(readFile));let r=await api('/api/records',d);let records=saved();records.unshift({id:r.id,item:d.item,customer:((d.creatorSide==='receiver')===(d.kind==='repair'))?d.customerName:d.shop,link:r.ownerLink});localStorage.setItem('handoffRecords',JSON.stringify(records));location.hash=r.ownerLink.split('#')[1]}catch(e){err.textContent=e.message}finally{b.disabled=false}}
const detail=(label,value,full=false)=>`<div class="detail ${full?'full':''}"><small>${esc(label)}</small><p>${esc(value||'Not provided')}</p></div>`;
async function record(token){app.innerHTML='<div class="loading">Opening your handoff…</div>';try{let r=await api('/api/record/'+encodeURIComponent(token));let i=r.intake.snapshot,owner=r.role==='owner',rr=r.returnRecord,t=typeFor(i);
const repair=(i.kind||'repair')==='repair';
const giver=repair?i.customerName:i.shop, receiver=repair?i.shop:i.customerName;
const creator=i.creatorSide==='giver'?giver:i.creatorSide==='receiver'?receiver:i.shop;
const reviewer=i.creatorSide==='giver'?receiver:i.creatorSide==='receiver'?giver:i.customerName;
const {returnExpected,returnPreparer,returnConfirmer}=r.workflow;
const returned=Boolean(rr?.confirmedAt);
const custody=returned?giver:r.intake.confirmedAt?receiver:null;
const pendingAction=!r.intake.confirmedAt
    ? `${reviewer} reviews the handoff from ${giver} to ${receiver}.`
    : rr&&!returned
        ? `${returnConfirmer==='owner'?creator:reviewer} reviews the return from ${receiver} to ${giver}.`
        : returnExpected&&!rr
            ? `${returnPreparer==='owner'?creator:reviewer} records the return when the item changes hands again.`
            : 'Confirmation complete.';
app.innerHTML=`<a class="back" href="#">← &nbsp; Back to workspace</a><div class="hero"><div><div class="topline" style="margin-top:24px">Handoff / ${esc(r.id)}</div><h1 class="page-title">${esc(i.item)}</h1><p class="muted">${esc(giver)} → ${esc(receiver)}</p></div><span class="status">${esc(r.status)}</span></div><section class="custody card" aria-label="Handoff progress"><div><small>Recorded custody</small><strong>${custody===null?'Awaiting confirmation':esc(custody)}</strong></div><div><small>Created by</small><strong>${esc(creator)}</strong></div><div><small>Next step</small><strong>${esc(pendingAction)}</strong></div></section><div class="split"><div class="side"><section class="card"><div class="card-head"><div><h2>Handoff record</h2><p class="muted">${r.intake.confirmedAt?'Confirmed '+date(r.intake.confirmedAt):'Waiting for the other party to review'}</p></div><span class="counter">${r.intake.confirmedAt?'CONFIRMED':'PENDING'}</span></div><div class="details">${detail('Handoff type',t.name)}${detail(t.roles[0],i.shop)}${detail(t.roles[1],i.customerName)}${detail('Item',i.item)}${returnExpected?detail(t.due,i.due):detail('Return expected','No')}${detail(t.description,i.issue,true)}${detail('Condition at handoff',i.condition,true)}${detail('Accessories',i.accessories,true)}<div class="detail full"><small>Condition photos</small><div class="photos">${i.photos.length?i.photos.map(p=>`<img src="${esc(p)}" alt="Condition photo">`).join(''):'<span class="muted">No photos added</span>'}</div></div></div>${!owner&&!r.intake.confirmedAt?`<div class="divider"></div><label class="check"><input type="checkbox" id="agree"> I confirm the handoff from ${esc(giver)} to ${esc(receiver)} and the details above.</label><div class="actions"><button id="confirm-intake">Confirm handoff →</button></div>`:''}${r.intake.confirmedAt?`<div class="divider"></div><strong>Record fingerprint</strong><p class="hint">SHA-256 of the confirmed record. ${r.intake.matchesFingerprint?'Matches the stored record.':'Does not match the stored record.'} This local check alone does not establish a QIE anchor.</p><div class="hash">${esc(r.intake.fingerprint)}</div>`:''}</section>${rr?`<section class="card"><div class="card-head"><div><h2>Return record</h2><p class="muted">${rr.confirmedAt?'Confirmed '+date(rr.confirmedAt):'Waiting for the other party to review'}</p></div><span class="counter">${rr.confirmedAt?'CONFIRMED':'PENDING'}</span></div><div class="details">${detail('Condition on return',rr.snapshot.condition,true)}${detail('Return notes',rr.snapshot.notes,true)}</div>${r.role===returnConfirmer&&!rr.confirmedAt?`<div class="divider"></div><label class="check"><input type="checkbox" id="agree-return"> I confirm the return from ${esc(receiver)} to ${esc(giver)} and the details above.</label><div class="actions"><button id="confirm-return">Confirm return →</button></div>`:''}${rr.confirmedAt?`<div class="divider"></div><p class="hint">Local fingerprint ${rr.matchesFingerprint?'matches':'does not match'} the stored record. Use QIE verification below to check for an anchor.</p><div class="hash">${esc(rr.fingerprint)}</div>`:''}</section>`:''}</div><aside class="side">${owner?`<section class="card"><h2>Private review link</h2><p class="muted" style="font-size:13px;margin:8px 0 16px">Share this link with ${esc(reviewer)} to review the handoff.</p><div class="links hint" id="sharelink">${esc(location.origin+r.customerLink)}</div><div class="actions"><button class="secondary small" id="copy">Copy review link</button></div><p class="footer-note">Keep your own address bar link private: it controls this handoff.</p></section>`:`<div class="notice"><strong>Review view.</strong> This link is for ${esc(reviewer)}. Anyone with it can view the record and take the actions shown here.</div>`}<section class="card"><div class="card-head"><div><h2>Activity</h2><p class="muted">A shared handoff timeline.</p></div></div><div class="timeline">${r.events.slice().reverse().map(e=>`<div class="event"><div>${esc(e.text)}<small>${esc(date(e.at))}</small></div></div>`).join('')}</div></section>${owner&&r.intake.confirmedAt&&!rr&&returnExpected?`<section class="card"><h2>Manage handoff</h2><p class="hint">Updates are recorded as statements from the initiator.</p><form id="status-form"><label for="handoff-status">Status</label><div class="actions" style="margin-top:8px"><select id="handoff-status" name="status">${t.statuses.map(status=>`<option ${status===r.status?'selected':''}>${esc(status)}</option>`).join('')}</select><button class="secondary small">Update</button></div></form></section>`:''}${r.role===returnPreparer&&r.intake.confirmedAt&&!rr&&returnExpected?`<section class="card"><h2>Prepare return</h2><p class="hint">Record the condition at return from ${esc(receiver)} to ${esc(giver)}.</p><form id="return-form"><div class="field"><label for="return-condition">Condition on return *</label><textarea id="return-condition" name="condition" required maxlength="1000" placeholder="Describe the item's condition"></textarea></div><div class="field" style="margin-top:12px"><label for="return-notes">Notes</label><textarea id="return-notes" name="notes" maxlength="1000" placeholder="Describe any relevant return details"></textarea></div><div class="actions"><button class="small">Send for confirmation →</button></div></form></section>`:''}<div class="notice"><strong>Local prototype.</strong> This is not identity verification, a legal agreement, or proof of an on-chain anchor.</div></aside></div>`;
if(owner&&!r.intake.confirmedAt){
    const fields=[
        ['shop',t.roles[0]],['customerName',t.roles[1]],['item','Item'],
        ...(returnExpected?[['due',t.due]]:[]),
        ['issue',t.description],['condition','Visible condition'],['accessories','Accessories']
    ];
    app.querySelector('.split > .side').insertAdjacentHTML('beforeend', `<details class="card">
        <summary>Edit pending details</summary>
        <form id="edit-intake" class="form-grid">
            ${fields.map(([key,label])=>`<div class="field full">
                <label for="edit-${key}">${esc(label)}</label>
                ${['issue','condition'].includes(key)
                    ? `<textarea id="edit-${key}" name="${key}" required maxlength="1000">${esc(i[key])}</textarea>`
                    : `<input id="edit-${key}" name="${key}" type="${key==='due'?'date':'text'}" maxlength="1000" value="${esc(i[key])}" ${['shop','customerName','item'].includes(key)?'required':''}>`}
            </div>`).join('')}
            <button class="small">Save corrections</button>
        </form>
    </details>`);
}
if(r.intake.confirmedAt){const target=app.querySelector('.split > .side');target.insertAdjacentHTML('beforeend', qiePanel(r, owner));setupQie(r, owner);}
const act=async(action,body)=>{try{await api('/api/record/'+encodeURIComponent(token)+'/'+action,body);toast('Record updated');record(token)}catch(e){toast(e.message)}};
if(document.querySelector('#copy'))document.querySelector('#copy').onclick=()=>navigator.clipboard.writeText(location.origin+r.customerLink).then(()=>toast('Review link copied')).catch(()=>toast('Select and copy the link above'));
if(document.querySelector('#confirm-intake'))document.querySelector('#confirm-intake').onclick=()=>{if(!document.querySelector('#agree').checked)return toast('Please confirm that you have reviewed the details.');act('confirm-intake',{agree:true,reviewVersion:r.intake.reviewVersion})};
if(document.querySelector('#confirm-return'))document.querySelector('#confirm-return').onclick=()=>{if(!document.querySelector('#agree-return').checked)return toast('Please confirm that you have reviewed the return.');act('confirm-return',{agree:true})};
const editForm=document.querySelector('#edit-intake');
if(editForm)editForm.onsubmit=async e=>{
    e.preventDefault();
    const fields=Object.fromEntries(new FormData(editForm));
    const button=editForm.querySelector('button');
    button.disabled=true;
    try{
        await api('/api/record/'+encodeURIComponent(token)+'/edit-intake',{...fields,reviewVersion:r.intake.reviewVersion});
        const list=saved();
        const entry=list.find(entry=>entry.id===r.id);
        if(entry){
            entry.item=fields.item;
            entry.customer=i.creatorSide?((i.creatorSide==='receiver')===repair?fields.customerName:fields.shop):fields.customerName;
            try{localStorage.setItem('handoffRecords',JSON.stringify(list))}catch{}
        }
        toast('Corrections saved');
        record(token);
    }catch(error){toast(error.message)}
    finally{button.disabled=false}
};
if(document.querySelector('#status-form'))document.querySelector('#status-form').onsubmit=e=>{e.preventDefault();act('status',Object.fromEntries(new FormData(e.target)))};
if(document.querySelector('#return-form'))document.querySelector('#return-form').onsubmit=e=>{e.preventDefault();act('prepare-return',Object.fromEntries(new FormData(e.target)))};
}catch(e){app.innerHTML=`<section class="card"><h2>Couldn't open this handoff</h2><p class="muted">${esc(e.message)}</p><div class="actions"><a class="button secondary" href="#">Back to workspace</a></div></section>`}}
function route(){let p=location.hash.slice(1).split('/');if(p[0]==='new')return form();if(['owner','customer'].includes(p[0])&&p[1])return record(p[1]);dashboard()}window.addEventListener('hashchange',route);route();


function qiePanel(r,owner){return `<section class="card" id="qie-panel"><div class="card-head"><div><h2>QIE verification</h2><p class="muted">Anchor a fingerprint on QIE and check it later.</p></div><span class="counter">WALLET</span></div><p class="hint">A fingerprint reveals no record details directly. A matching anchor proves only that the fingerprint was submitted by a wallet at a block time; it does not verify who confirmed the handoff or whether the details are true.</p><div class="field"><label for="qie-net">Network</label><select id="qie-net"><option value="testnet">QIE testnet</option><option value="mainnet">QIE mainnet</option></select></div><div class="field" style="margin-top:12px"><label for="qie-record">Record to verify</label><select id="qie-record"><option value="intake">Handoff</option>${r.returnRecord?.confirmedAt?'<option value="returnRecord">Return</option>':''}</select></div><div class="actions"><button class="secondary small" id="qie-check">Check on QIE</button>${owner?'<button class="small" id="qie-anchor">Anchor on QIE →</button>':''}</div><p id="qie-result" class="hint" role="status" style="white-space:pre-wrap"></p></section>`}
function canonical(x){if(x===null||typeof x!=='object')return JSON.stringify(x);if(Array.isArray(x))return '['+x.map(canonical).join(',')+']';return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}'}
async function snapshotHash(snapshot){let bytes=new TextEncoder().encode(canonical(snapshot));let hash=await crypto.subtle.digest('SHA-256',bytes);return '0x'+Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')}
async function waitForAnchorReceipt(request, tx, chainId) {
    for (let attempt=0; attempt<20; attempt++) {
        if ((await request('eth_chainId')).toLowerCase()!==chainId) return null;
        const receipt=await request('eth_getTransactionReceipt',[tx]);
        if (receipt) return receipt;
        await new Promise(resolve=>setTimeout(resolve,1500));
    }
    return null;
}

function setupQie(r,owner) {
    const panel=document.querySelector('#qie-panel');
    const status=panel.querySelector('#qie-result');
    const controls=panel.querySelectorAll('button, select');
    function showTransaction(message, explorer) {
        const link=document.createElement('a');
        link.href=explorer;
        link.target='_blank';
        link.rel='noopener noreferrer';
        link.textContent='View transaction in explorer';
        status.replaceChildren(message+'\n',link);
    }
    async function run(write) {
        controls.forEach(control=>control.disabled=true);
        status.textContent='Checking the configured network and snapshot…';
        try {
            const wallet=window.ethereum;
            if (!wallet) throw Error('Open this record in a browser with an EVM wallet.');
            const request=(method,params)=>wallet.request({method,params});
            const network=window.HANDOFF_QIE[panel.querySelector('#qie-net').value];
            if (!/^0x[0-9a-fA-F]{40}$/.test(network.contract)) {
                throw Error('No contract address configured for '+network.name+'.');
            }
            async function checkChain() {
                if ((await request('eth_chainId')).toLowerCase()!==network.chainId) {
                    throw Error('Switch your wallet to '+network.name+' (chain '+parseInt(network.chainId,16)+').');
                }
            }
            const accounts=write?await request('eth_requestAccounts'):[];
            if (write&&!accounts.length) throw Error('Select a wallet account first.');
            await checkChain();
            const code=await request('eth_getCode',[network.contract,'latest']);
            if (!code||code==='0x') throw Error('No contract found at this address on '+network.name+'.');
            const selected=r[panel.querySelector('#qie-record').value];
            const hash=await snapshotHash(selected.snapshot);
            if (hash.slice(2)!==selected.fingerprint) throw Error('The snapshot differs from the stored confirmed fingerprint.');
            const lookup=async()=>BigInt(await request('eth_getStorageAt',[network.contract,hash,'latest']));
            const value=await lookup();
            await checkChain();
            if (write&&value===0n) {
                await checkChain();
                const transaction={from:accounts[0],to:network.contract,data:hash,value:'0x0'};
                const [gas,gasPrice]=await Promise.all([
                    request('eth_estimateGas',[transaction]),request('eth_gasPrice')
                ]);
                const estimatedWei=BigInt(gas)*BigInt(gasPrice);
                await checkChain();
                status.textContent='Review '+network.name+' in your wallet. Estimated fee: '+(Number(estimatedWei)/1e18).toPrecision(4)+' QIE.';
                const tx=await request('eth_sendTransaction',[transaction]);
                const explorer=network.explorer+'/tx/'+tx;
                showTransaction('Transaction pending on '+network.name, explorer);
                const receipt=await waitForAnchorReceipt(request,tx,network.chainId).catch(()=>null);
                if (!receipt) {
                    showTransaction('Confirmation pending. Check the explorer for the latest status.', explorer);
                    return;
                }
                if (BigInt(receipt.status)!==1n) {
                    showTransaction('Transaction failed on '+network.name, explorer);
                    return;
                }
                await checkChain();
                if (await lookup()===0n) throw Error('Transaction succeeded, but the anchor lookup is empty. '+explorer);
                showTransaction('Anchor confirmed on '+network.name+' in block '+BigInt(receipt.blockNumber), explorer);
                return;
            }
            if (value===0n) {
                status.textContent='No anchor found on '+network.name+' at '+network.contract+'.';
                return;
            }
            const timestamp=Number(value);
            if (!Number.isSafeInteger(timestamp)||timestamp<1||timestamp>4_102_444_800) {
                throw Error('Unexpected timestamp. Check the configured contract address.');
            }
            status.textContent='Matching anchor on '+network.name+'\nBlock time: '+new Date(timestamp*1000).toLocaleString()+'\nFingerprint: '+hash+'\nContract: '+network.contract;
        } catch (error) {
            status.textContent=error.code===4001?'Wallet request declined.':error.message||'Wallet request failed.';
        } finally {
            controls.forEach(control=>control.disabled=false);
        }
    }
    for (const select of panel.querySelectorAll('select')) select.onchange=()=>status.textContent='';
    panel.querySelector('#qie-check').onclick=()=>run(false);
    if (owner) panel.querySelector('#qie-anchor').onclick=()=>run(true);
}
