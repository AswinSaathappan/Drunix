const API=location.protocol.startsWith('http')&&location.port==='8080'?location.origin:'http://127.0.0.1:8080';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const inr=n=>'₹'+Number(n||0).toLocaleString('en-IN',{maximumFractionDigits:2});
const LP='INSTITUTION_LP_DEFAULT';
const PROV={local:['','qwen3:8b'],groq:['https://api.groq.com/openai/v1','openai/gpt-oss-120b'],openai:['https://api.openai.com/v1','gpt-4o-mini'],gemini:['https://generativelanguage.googleapis.com/v1beta/openai','gemini-flash-latest'],openrouter:['https://openrouter.ai/api/v1','meta-llama/llama-3.3-70b-instruct']};
let S={invoices:[],upiTransactions:[],auditLogs:[]}, last='', tab=localStorage.lt_tab||'msme';


/* ---------- AI settings ---------- */
function loadCfg(){const c=JSON.parse(localStorage.lt_ai||'{}');$('#prov').value=c.prov||'local';$('#base').value=c.base??PROV[$('#prov').value][0];$('#model').value=c.model||PROV[$('#prov').value][1];$('#key').value=c.key||'';$('#pc').checked=!!c.pc}
function saveCfg(){localStorage.lt_ai=JSON.stringify({prov:$('#prov').value,base:$('#base').value,model:$('#model').value,key:$('#key').value,pc:$('#pc').checked})}
const cfg=()=>({apiKey:$('#key').value,baseUrl:$('#base').value,model:$('#model').value,preferCloud:$('#pc').checked});
if($('#prov'))$('#prov').onchange=e=>{const p=PROV[e.target.value];$('#base').value=p[0];$('#model').value=p[1];$('#pc').checked=e.target.value!=='local';saveCfg()};
['#base','#model','#key','#pc'].forEach(s=>$(s)&&$(s).addEventListener('change',saveCfg));

/* ---------- banners & api ---------- */
function banner(kind,title,lines=[]){
 const c={err:'#B3362F',warn:'#9A6A12',ok:'#1E7A55'}[kind];
 const d=document.createElement('div');d.className='toast card p-3 text-sm flex gap-3';d.style.borderLeft='5px solid '+c;
 d.innerHTML=`<span class="ico" style="background:${c}">${{err:"!",warn:"!",ok:"✓"}[kind]}</span><div class="flex-1"><b>${esc(title)}</b>${lines.filter(Boolean).map(l=>`<div class="text-[var(--mute)] mt-1">${esc(l)}</div>`).join('')}</div><button class="text-xs underline" aria-label="Dismiss">Dismiss</button>`;
 d.querySelector('button').onclick=()=>d.remove();$('#banners').prepend(d);
 if(kind==='ok')setTimeout(()=>d.remove(),6000);
}
async function api(path,opt={}){
 try{
  const r=await fetch(API+path,opt);let data=null;try{data=await r.json()}catch{}
  return{ok:r.ok,status:r.status,data};
 }catch(e){return{ok:false,status:0,data:{detail:'Cannot reach the gateway at '+API+'. Check that it is running and allows CORS.'}}}
}
const post=(p,b)=>api(p,{method:'POST',headers:{'Content-Type':'application/json'},body:b===undefined?undefined:JSON.stringify(b)});
function explain(r,ctx){
 const d=r.data?.detail??r.data;
 if(r.status===422&&d&&d.status==='QUARANTINED')return banner('err','Invoice quarantined by the AI risk gate',[...(d.reasons||[]),d.qwenExplanation]);
 if(r.status===409)return banner('warn',ctx==='buy'?'Purchase rejected: the pool changed or is oversubscribed':'Conflict: duplicate or stale state',[typeof d==='string'?d:d?.message||JSON.stringify(d),'Refresh and try a smaller ticket.']);
 if(Array.isArray(d))return banner('err',`${ctx||'Request'} failed (HTTP ${r.status})`,d.map(x=>(x.loc||[]).join('.')+': '+x.msg));
 banner('err',`${ctx||'Request'} failed${r.status?` (HTTP ${r.status})`:''}`,[typeof d==='string'?d:JSON.stringify(d)]);
}


function retailSold(i){const h=i.holdings||{};return Object.entries(h).filter(([k])=>k!==LP).reduce((s,[,v])=>s+v,0)}
function stepIdx(i){
 if(i.status==='QUARANTINED')return{n:2,bad:true};
 if(i.status==='SETTLED')return{n:5};
 if(i.status==='MINTED')return{n:retailSold(i)>0?4:3};
 return{n:i.status==='ACCEPTED'?2:1};
}
const badge=(txt,c)=>`<span class="pill" style="color:${c};border-color:${c}">${esc(txt)}</span>`;
function provBadge(p){if(!p)return'';const m={'local-ollama':'var(--grn)','cloud-api':'var(--ind)','offline-fallback':'#9A6A12'};return badge(p,m[p]||'var(--mute)')}
function tierBadge(t){const m={TIER_A:'var(--grn)',TIER_B:'#9A6A12',QUARANTINED:'var(--red)'};return t?badge(t.replace('_',' '),m[t]):''}

function card(i,role){
 const st=stepIdx(i),labels=['Registered','Buyer accepted','AI screened and minted','Retail funded','Settled'];
 const steps=labels.map((l,k)=>{const c=st.bad&&k===2?'bad':k<st.n?'done':k===st.n?'now':'';return`<div class="step ${c}"><i></i>${l}</div>`}).join('');
 const tot=i.totalTokens||0,lp=(i.holdings||{})[LP]||0,rs=retailSold(i),av=i.availableTokens??Math.max(0,tot-lp-rs),pc=x=>tot?(x/tot*100):0;
 const minted=['MINTED','SETTLED'].includes(i.status);
 let h=`<article class="card inv st-${esc(i.status)} p-4" id="c-${esc(i.invoiceId)}">
 <div class="flex flex-wrap items-start gap-2"><div class="mr-auto"><h3 class="font-bold">${esc(i.invoiceId)}</h3><div class="text-xs text-[var(--mute)]">${esc(i.sellerGstin)} → ${esc(i.buyerGstin)}</div></div>${tierBadge(i.riskTier)}${provBadge(i.llmProviderUsed)}${badge(i.status,i.status==='QUARANTINED'?'var(--red)':'var(--ind)')}</div>
 <div class="mt-3 flex items-baseline gap-2"><span class="disp amt mono">${inr(i.amountInr)}</span><span class="text-xs text-[var(--mute)]">receivable</span></div><div class="flex mt-4 mb-3">${steps}</div>
 <div class="grid grid-cols-3 gap-2 text-xs mono"><div><div class="text-[var(--mute)]">Tenor</div><b class="text-sm">${i.tenorDays||'-'} days</b></div><div><div class="text-[var(--mute)]">Due</div><b class="text-sm">${esc(i.dueDate||'-')}</b></div>
 ${i.velocityDeltaPct!=null?`<div><div class="text-[var(--mute)]">Velocity delta</div><b class="text-sm">${Number(i.velocityDeltaPct).toFixed(1)}%</b></div>`:''}
 ${i.fraudScore!=null?`<div><div class="text-[var(--mute)]">Fraud score</div><b class="text-sm">${Number(i.fraudScore).toFixed(3)}</b></div>`:''}
 ${i.annualDiscountPct?`<div><div class="text-[var(--mute)]">Discount p.a.</div><b class="text-sm">${i.annualDiscountPct}%</b></div>`:''}</div>`;
 if(i.lineItemDescription)h+=`<p class="text-xs text-[var(--mute)] mt-2">${esc(i.lineItemDescription)}</p>`;
 if(i.riskTier||i.qwenExplanation){
  h+=`<div class="mt-3 rounded-md p-2 text-xs" style="background:#F2F5F8;border:1px solid var(--line)"><div class="flex justify-between font-semibold mb-1"><span>AI audit</span><span style="color:${minted?'var(--grn)':'var(--mute)'}">${minted?'ECDSA P-256 attestation signed':i.status==='QUARANTINED'?'No attestation issued':'Attestation pending'}</span></div>
  ${(i.reasons||[]).map(r=>`<div>• ${esc(r)}</div>`).join('')}${i.qwenExplanation?`<div class="mt-1 text-[var(--mute)]">${esc(i.qwenExplanation)}</div>`:''}</div>`;
 }
 if(minted){
  h+=`<div class="mt-3"><div class="flex justify-between text-xs mb-1"><span>${tot-av} of ${tot} tokens subscribed</span><span class="mono">Face ${inr(i.tokenFaceValueInr||100)} · offer <b>${inr(i.tokenOfferPriceInr)}</b></span></div>
  <div class="bar" role="img" aria-label="Institution ${lp}, retail ${rs}, open ${av} tokens"><div style="width:${pc(lp)}%;background:var(--ind)"></div><div style="width:${pc(rs)}%;background:var(--saf)"></div></div>
  <div class="flex gap-3 text-[11px] mt-1 text-[var(--mute)]"><span><b style="color:var(--ind)">■</b> Institution LP ${lp}</span><span><b style="color:var(--saf)">■</b> Retail ${rs}</span><span>□ Open ${av}</span></div></div>`;
 }
 const p=i.payoutsInr||{};if(Object.keys(p).length)h+=`<table class="w-full text-xs mt-3 mono"><caption class="text-left font-semibold mb-1">Pro-rata payouts</caption>${Object.entries(p).map(([k,v])=>`<tr class="border-t border-[var(--line)]"><td class="py-1">${esc(k)}</td><td class="text-right">${(i.holdings||{})[k]||0} tokens</td><td class="text-right font-semibold">${inr(v)}</td></tr>`).join('')}</table>`;
 const id=esc(i.invoiceId);
 if(role==='msme'&&i.status==='ACCEPTED')h+=`<div class="flex gap-2 items-end mt-3"><label class="text-xs w-28">Discount % p.a.<input class="inp mt-0.5" id="d-${id}" type="number" value="12" step="0.5" min="0"></label><button class="btn" data-act="mint" data-id="${id}">Run AI screen and mint</button></div>`;
 if(role==='msme'&&i.status==='REGISTERED')h+=`<p class="text-xs mt-3 text-[var(--mute)]">Waiting for the anchor buyer to accept.</p>`;
 if(role==='buyer'&&i.status==='REGISTERED')h+=`<button class="btn mt-3" data-act="accept" data-id="${id}">Verify &amp; accept on-chain</button>`;
 if(role==='inv'&&i.status==='MINTED'&&av>0)h+=`<div class="flex gap-2 items-end mt-3"><label class="text-xs w-24">Tokens<input class="inp mt-0.5" id="n-${id}" type="number" min="1" max="${av}" value="1"></label><button class="btn" data-act="buy" data-id="${id}" data-p="${i.tokenOfferPriceInr}">Buy with UPI</button><span class="text-xs text-[var(--mute)] pb-2" id="t-${id}">${inr(i.tokenOfferPriceInr)}</span></div>`;
 if(role==='admin'&&i.status==='MINTED')h+=`<button class="btn mt-3" data-act="settle" data-id="${id}">Settle and pay out</button>`;
 return h+'</article>';
}

/* ---------- identities & session ---------- */
const ROLES={
 msme:{role:'msme',label:'MSME Seller',msp:'Org1MSP',wallet:'drunix1msme98a7f3c5e1b9d204a6c8f7e3b1d533a1',id:'MSME-TN-01',vpa:'kaveri.msme@okicici',name:'Kaveri Textiles',desc:'Register receivables, run the AI risk gate and raise liquidity.'},
 buyer:{role:'buyer',label:'Anchor Corporate Buyer',msp:'Org2MSP',wallet:'drunix1byr44c2e7a90b3d51f6e8c2a4d7b0f188b9',id:'BUYER-CORP-01',vpa:'ap.treasury@hdfcbank',name:'Anchor Corp Treasury',desc:'Verify invoices addressed to you and track payables to maturity.'},
 investor:{role:'investor',label:'Retail / Institutional Investor',msp:'InvestorMSP',wallet:'drunix1inv71d9a5b2c84e30f9a6d1c7e52b84f152c4',id:'INVESTOR-RETAIL-01',vpa:'arjun.inv@okaxis',name:'Arjun',desc:'Buy fractional ₹100 tokens of AI-cleared receivables over UPI.'},
 admin:{role:'admin',label:'NPCI / UMI Network Regulator',msp:'AdminMSP',wallet:'drunix1adm00e1b6c93a74d20f8b5e1c3a96d799f0',id:'NPCI-ADMIN-01',vpa:'regulator@npci',name:'NPCI Regulator',desc:'Monitor TVL and fraud, settle at maturity, inspect UMI payloads.'},
 lp:{role:'investor',label:'Institution LP',msp:'InvestorMSP',wallet:'drunix1lp00c4e7b1a93d58f2e60b7c1d4a82e377d1',id:'INSTITUTION_LP_DEFAULT',vpa:'treasury.lp@yesbank',name:'Institutional LP'}};
const trunc=a=>a.length>20?a.slice(0,12)+'...'+a.slice(-4):a;
let SES=null;try{SES=JSON.parse(localStorage.lt_ses||'null')}catch{}
if(SES&&(!SES.loginAt||Date.now()-SES.loginAt>8*36e5)){SES=null;localStorage.removeItem('lt_ses')}
async function copy(t,m){try{await navigator.clipboard.writeText(t);banner('ok',m||'Copied',[trunc(t.length>60?t.slice(0,60):t)])}catch{banner('warn','Copy blocked by the browser')}}

const PAGES={
 msme:[['overview','Overview','Your liquidity at a glance'],['register','Register invoice','Upload a document or load a preset, then submit it to the ledger'],['receivables','My receivables','Track every invoice through the pipeline']],
 buyer:[['overview','Overview','Your payables at a glance'],['pending','Pending verification','Invoices addressed to you that need on-chain acceptance'],['payables','Verified payables','Accepted invoices and the settlement queue']],
 investor:[['overview','Overview','Your portfolio at a glance'],['market','Marketplace','Subscribe to AI-cleared receivables in fractional ₹100 tokens'],['portfolio','My portfolio','Holdings and expected maturity payouts']],
 admin:[['overview','Overview','Network health at a glance'],['fraud','Fraud alerts','Invoices quarantined by the AI risk gate'],['ledgers','UPI and audit ledger','Live escrow transactions and state transitions'],['settle','Settlement','Settle minted invoices at maturity'],['umi','UMI payload inspector','Export the DvP payload for an invoice']]};
const okHash=()=>{const m=location.hash.match(/^#\/(\w+)\/(\w+)$/);return !!m&&m[1]===SES.role&&PAGES[SES.role].some(q=>q[0]===m[2])};
const curPg=()=>okHash()?location.hash.split('/')[2]:PAGES[SES.role][0][0];
function buildNav(){$('#snav').innerHTML=PAGES[SES.role].map(q=>`<a class="nl" href="#/${SES.role}/${q[0]}" data-pl="${q[0]}">${q[1]}</a>`).join('')}
function route(){
 if(!SES)return;
 if(!okHash())history.replaceState(null,'','#/'+SES.role+'/'+PAGES[SES.role][0][0]);
 const pg=curPg(),sec=$('#v-'+(SES.role==='investor'?'inv':SES.role));
 sec.querySelectorAll('[data-pg]').forEach(e=>e.style.display=e.dataset.pg===pg?'':'none');
 document.querySelectorAll('.nl').forEach(a=>a.dataset.pl===pg?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
 const P=PAGES[SES.role].find(q=>q[0]===pg);$('#pt').textContent=P[1];$('#ps').textContent=P[2];
 $('#ovl').innerHTML=pg==='overview'?PAGES[SES.role].slice(1).map(q=>`<a href="#/${SES.role}/${q[0]}" class="card p-4 block hover:border-[var(--ind)]"><b>${q[1]}</b><div class="text-xs text-[var(--mute)] mt-1">${q[2]}</div><div class="text-sm font-semibold mt-3" style="color:var(--ind)">Open →</div></a>`).join(''):'';
 window.scrollTo(0,0);
}
window.addEventListener('hashchange',route);


/* ---------- shell: guard, header, boot ---------- */
const HOME={msme:'msme.html',buyer:'buyer.html',investor:'investor.html',admin:'admin.html'};
function tick(){const el=$('#blk');if(el)el.innerHTML=`<span style="color:#34D399">●</span> Block #${(1284500+Math.floor(Date.now()/3000)%900000).toLocaleString('en-IN')} · ledger synced`}
setInterval(tick,3000);
function guard(){
 if(!SES){location.replace('login.html');return false}
 if(window.PAGE_ROLE&&SES.role!==window.PAGE_ROLE){location.replace(HOME[SES.role]||'login.html');return false}
 return true;
}
function enter(){
 $('#whoami').textContent=`${SES.displayName} · ${ROLES[SES.role]?.label||SES.role}`;
 $('#wp').innerHTML=`<span class="pill">${esc(SES.mspId)}</span><button data-copy="wallet" title="Copy wallet address" class="mono">${esc(trunc(SES.walletAddress))}</button><span>${esc(SES.upiVpa)}</span><span id="blk" class="text-slate-200"></span>`;
 tick();updSum();buildNav();route();
 if(typeof onRoleReady==='function')onRoleReady();
 refresh(true);
}
function out(){localStorage.removeItem('lt_ses');location.replace('login.html')}
function boot(){if(!guard())return;loadCfg();$('#logout').onclick=out;enter()}

/* ---------- state ---------- */
async function refresh(force){
 if(!SES)return;
 const r=await api('/state'),g=$('#gw');
 if(!r.ok){g.className='off';g.textContent='Gateway unreachable at '+API;if(force)explain(r,'Load state');return}
 g.className='on';g.textContent='Gateway connected · '+new Date().toLocaleTimeString();
 const j=JSON.stringify(r.data);if(j===last&&!force)return;
 const a=document.activeElement;if(!force&&a&&a.closest('.card')&&['INPUT','SELECT'].includes(a.tagName))return;
 last=j;S=r.data;render();
}
const stat=(l,v,c)=>`<div class="stat"><span class="text-xs font-semibold text-[var(--mute)]">${l}</span><b class="mono"${c?` style="color:${c}"`:''}>${v}</b></div>`;
const list=(a,role,empty)=>a.length?a.map(i=>card(i,role)).join(''):`<div class="empty">${empty}</div>`;
const sum=(a,f)=>a.reduce((s,i)=>s+(f(i)||0),0);
const sold=i=>['MINTED','SETTLED'].includes(i.status)?((i.totalTokens||0)-(i.availableTokens??i.totalTokens??0))*(i.tokenOfferPriceInr||0):0;
function render(){
 const I=S.invoices||[],pid=SES.participantId;
 if(SES.role==='msme'){
  const m=I.filter(i=>i.msmeId===pid);
  $('#s-msme').innerHTML=stat('My receivables',m.length)+stat('Face value',inr(sum(m,i=>i.amountInr)))+stat('Liquidity raised',inr(sum(m,sold)),'var(--grn)')+stat('Quarantined',m.filter(i=>i.status==='QUARANTINED').length,'var(--red)');
  $('#l-msme').innerHTML=list(m,'msme','You have not registered any invoices yet. Upload a document or load a preset.');
 }
 if(SES.role==='buyer'){
  const m=I.filter(i=>i.buyerId===pid),p=m.filter(i=>i.status==='REGISTERED'),q=m.filter(i=>i.status!=='REGISTERED');
  $('#s-buyer').innerHTML=stat('Awaiting verification',p.length,'#9A6A12')+stat('Value to verify',inr(sum(p,i=>i.amountInr)))+stat('Payables outstanding',inr(sum(m.filter(i=>i.status==='MINTED'),i=>i.amountInr)))+stat('Settled',m.filter(i=>i.status==='SETTLED').length,'var(--grn)');
  $('#l-buyer').innerHTML=list(p,'buyer','No invoices are waiting for your verification.');
  $('#l-buyer2').innerHTML=list(q,'x','Verified payables will appear here.');
 }
 if(SES.role==='investor'){
  const mk=I.filter(i=>i.status==='MINTED'),mine=I.filter(i=>(i.holdings||{})[pid]>0);
  const cost=sum(mine,i=>i.holdings[pid]*(i.tokenOfferPriceInr||0)),mat=sum(mine,i=>i.holdings[pid]*(i.tokenFaceValueInr||100));
  $('#s-inv').innerHTML=stat('Open offers',mk.length)+stat('Tokens held',sum(mine,i=>i.holdings[pid]))+stat('Invested',inr(cost))+stat('Expected maturity payout',inr(mat),'var(--grn)');
  $('#l-inv').innerHTML=list(mk,'inv','No minted receivables are open for subscription yet.');
  $('#portfolio').innerHTML=mine.length?`<table class="w-full text-sm mono"><tr><th>Invoice</th><th>Tier</th><th>Tokens</th><th>Cost</th><th>Maturity payout</th><th>Due</th><th>Status</th><th>Paid out</th></tr>${mine.map(i=>{const n=i.holdings[pid];return`<tr><td>${esc(i.invoiceId)}</td><td>${tierBadge(i.riskTier)}</td><td>${n}</td><td>${inr(n*i.tokenOfferPriceInr)}</td><td><b>${inr(n*(i.tokenFaceValueInr||100))}</b></td><td>${esc(i.dueDate)}</td><td>${esc(i.status)}</td><td>${(i.payoutsInr||{})[pid]!=null?inr(i.payoutsInr[pid]):'-'}</td></tr>`}).join('')}</table>`:'<div class="empty" style="border:0">You hold no tokens yet. Buy fractional tokens from the marketplace above.</div>';
 }
 if(SES.role==='admin'){
  const mn=I.filter(i=>i.status==='MINTED'),qu=I.filter(i=>i.status==='QUARANTINED');
  $('#s-admin').innerHTML=stat('Network TVL',inr(sum(mn,i=>i.amountInr)),'var(--ind)')+stat('Invoices on ledger',I.length)+stat('Fraud alerts',qu.length,'var(--red)')+stat('UPI transactions',(S.upiTransactions||[]).length);
  $('#l-fraud').innerHTML=qu.length?qu.map(i=>`<div class="card p-3 text-xs" style="border-left:5px solid var(--red)"><div class="flex justify-between"><b class="text-sm">${esc(i.invoiceId)}</b>${provBadge(i.llmProviderUsed)}</div><div class="text-[var(--mute)]">${esc(i.sellerGstin)} · ${inr(i.amountInr)} · velocity ${i.velocityDeltaPct!=null?Number(i.velocityDeltaPct).toFixed(1)+'%':'n/a'} · Isolation Forest score ${i.fraudScore!=null?Number(i.fraudScore).toFixed(3):'n/a'}</div>${(i.reasons||[]).map(r=>`<div>• ${esc(r)}</div>`).join('')}${i.qwenExplanation?`<div class="mt-1 text-[var(--mute)]">${esc(i.qwenExplanation)}</div>`:''}</div>`).join(''):'<div class="empty">No fraud alerts. The risk gate has not quarantined anything.</div>';
  const rows=(a,fn)=>a.length?a.slice().reverse().map(fn).join(''):'<p class="text-[var(--mute)]">Nothing recorded yet.</p>';
  $('#upi').innerHTML=rows(S.upiTransactions||[],t=>`<div class="py-1.5 border-t border-[var(--line)] first:border-0 mono">${esc(Object.entries(t).map(([k,v])=>k+': '+(typeof v==='object'?JSON.stringify(v):v)).join(' · '))}</div>`);
  $('#audit').innerHTML=rows(S.auditLogs||[],l=>`<div class="py-1.5 border-t border-[var(--line)] first:border-0"><span class="mono text-[var(--mute)]">${esc(l.ts)}</span> <span class="chip">${esc(l.type)}</span><div class="mt-0.5">${esc(l.detail)}</div></div>`);
  $('#l-admin').innerHTML=list(mn,'admin','No minted invoices are awaiting settlement.');
  const sel=$('#umiSel'),cur=sel.value,ex=I.filter(i=>['MINTED','SETTLED'].includes(i.status));
  sel.innerHTML=ex.map(i=>`<option>${esc(i.invoiceId)}</option>`).join('');if(ex.some(i=>i.invoiceId===cur))sel.value=cur;
 }
}

/* ---------- actions ---------- */
async function umi(id){
 if(!id)return banner('warn','Pick an invoice first');
 const r=await api('/umi/export/'+encodeURIComponent(id));
 if(!r.ok)return explain(r,'UMI export');
 const d=r.data,u=d.isUBCCompliant??d.payload?.isUBCCompliant;
 $('#umiOut').textContent=JSON.stringify(d,null,2);
 $('#umiBadge').innerHTML=u===true?badge('isUBCCompliant: true','var(--grn)'):u===false?badge('isUBCCompliant: false','var(--red)'):badge('UBC flag not present','var(--mute)');
}
if($('#umiCopy'))$('#umiCopy').onclick=()=>copy($('#umiOut').textContent,'DvP payload copied');
document.addEventListener('click',async e=>{
 const L=e.target.closest('[data-login]');if(L)return askPw(L.dataset.login);
 if(!SES)return;
 const cp=e.target.closest('[data-copy]');if(cp)return copy(SES.walletAddress,'Wallet address copied');
 const p=e.target.closest('[data-preset]');if(p)return preset(p.dataset.preset);
 const b=e.target.closest('[data-act]');if(!b)return;
 if(b.dataset.act==='umi')return umi($('#umiSel').value);
 const id=b.dataset.id,enc=encodeURIComponent(id);b.disabled=true;
 try{
  if(b.dataset.act==='accept'){
   const r=await post(`/invoices/${enc}/accept`,{buyerId:SES.participantId});
   r.ok?banner('ok','Invoice verified and accepted on-chain',[id]):explain(r,'Accept');
  }else if(b.dataset.act==='mint'){
   const r=await post(`/invoices/${enc}/screen-and-mint`,{annualDiscountPct:+$('#d-'+id).value||12,llmConfig:cfg()});
   r.ok?banner('ok','Screened and minted',[`${id} cleared the AI risk gate.`]):explain(r,'Screen and mint');
  }else if(b.dataset.act==='buy'){
   const n=parseInt($('#n-'+id).value,10);if(!(n>0)){banner('warn','Enter a token count of 1 or more');return}
   const r=await post(`/invoices/${enc}/purchase`,{investorId:SES.participantId,upiVpa:SES.upiVpa,tokenCount:n});
   r.ok?banner('ok','UPI payment successful',[`Bought ${r.data.tokensBought} tokens for ${inr(r.data.paidInr)}. ${r.data.remainingTokens} tokens remain.`]):explain(r,'buy');
  }else if(b.dataset.act==='settle'){
   const r=await post(`/invoices/${enc}/settle`);
   r.ok?banner('ok','Settled',[`${r.data.totalHolders} holders paid pro-rata.`]):explain(r,'Settle');
  }
 }finally{b.disabled=false;refresh(true)}
});
document.addEventListener('input',e=>{if(e.target.id?.startsWith('n-')){const id=e.target.id.slice(2),b=document.querySelector(`[data-act=buy][data-id="${CSS.escape(id)}"]`);if(b)$('#t-'+CSS.escape(id)).textContent=inr((+e.target.value||0)*b.dataset.p)}});

setInterval(()=>refresh(),3000);
function updSum(){if(!$('#aisum'))return;$('#aisum').textContent='AI engine · '+$('#prov').selectedOptions[0].text+($('#pc').checked?' · cloud preferred':'')}
if($('#aibar'))$('#aibar').addEventListener('change',updSum);
