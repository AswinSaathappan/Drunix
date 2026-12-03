/* ---------- MSME form ---------- */
const FIELDS=[['invoiceId','Invoice ID'],['msmeId','MSME ID'],['buyerId','Buyer ID'],['sellerGstin','Seller GSTIN'],['buyerGstin','Buyer GSTIN'],['amountInr','Amount (₹)','number'],['tenorDays','Tenor (days)','number'],['dueDate','Due date','date'],['irn','IRN'],['lineItemDescription','Line item']];
$('#form').innerHTML=FIELDS.map(([k,l,t])=>`<label class="${['irn','lineItemDescription'].includes(k)?'col-span-2':''}">${l}<input class="inp mt-0.5" id="f-${k}" type="${t||'text'}"></label>`).join('');
const fv=k=>$('#f-'+k).value.trim();
function fill(o){for(const[k]of FIELDS)if(o[k]!=null&&o[k]!=='')$('#f-'+k).value=o[k]}
const hex=n=>[...crypto.getRandomValues(new Uint8Array(n))].map(b=>b.toString(16).padStart(2,'0')).join('');
function preset(p){
 const due=new Date(Date.now()+90*864e5).toISOString().slice(0,10),n=Math.floor(Math.random()*9000+1000);
 fill(p==='a'?{invoiceId:'INV-A-'+n,msmeId:SES.participantId,buyerId:'BUYER-CORP-01',sellerGstin:'33AABCU9603R1ZM',buyerGstin:'29AAACB1234C1Z5',amountInr:5000000,tenorDays:90,dueDate:due,irn:hex(32),lineItemDescription:'Industrial fasteners, bulk supply order'}
 :{invoiceId:'INV-X-'+n,msmeId:SES.participantId,buyerId:'BUYER-CORP-01',sellerGstin:'27AAACA8567B1Z2',buyerGstin:'29AAACB1234C1Z5',amountInr:950000,tenorDays:90,dueDate:due,irn:hex(32),lineItemDescription:'Consulting services, quarter-end'});
 banner('ok','Preset loaded',['Review the form, then register the invoice.']);
}
const bodyInv=()=>({invoiceId:fv('invoiceId'),msmeId:fv('msmeId'),buyerId:fv('buyerId'),sellerGstin:fv('sellerGstin'),buyerGstin:fv('buyerGstin'),amountInr:+fv('amountInr'),tenorDays:+fv('tenorDays'),dueDate:fv('dueDate'),irn:fv('irn'),lineItemDescription:fv('lineItemDescription')});

async function ocr(file){
 if(!file)return;$('#ocrst').textContent='Reading '+file.name+'…';
 const c=cfg(),fd=new FormData();fd.append('file',file);fd.append('apiKey',c.apiKey);fd.append('baseUrl',c.baseUrl);fd.append('model',c.model);fd.append('preferCloud',String(c.preferCloud));
 const r=await api('/ocr',{method:'POST',body:fd});
 if(!r.ok){$('#ocrst').textContent='';return explain(r,'Document read')}
 const d=r.data;$('#raw').textContent=d.ocrRawText||'';$('#rawbox').hidden=false;
 const s=d.structuredInvoice||{};fill(s);
 if(!fv('msmeId'))fill({msmeId:SES.participantId});if(!fv('buyerId'))fill({buyerId:'BUYER-CORP-01'});
 $('#ocrst').innerHTML=`Fields filled from ${esc(d.filename)} using ${provBadge(d.llmProviderUsed)}. Check them before registering.`;
}
$('#file').onchange=e=>ocr(e.target.files[0]);
const dz=$('#drop');['dragover','dragenter'].forEach(ev=>dz.addEventListener(ev,e=>{e.preventDefault();dz.style.background='#EEF1FB'}));
['dragleave','drop'].forEach(ev=>dz.addEventListener(ev,e=>{e.preventDefault();dz.style.background=''}));
dz.addEventListener('drop',e=>ocr(e.dataTransfer.files[0]));



function onRoleReady(){$('#f-msmeId').value=SES.participantId;$('#f-msmeId').readOnly=true;if(!fv('buyerId'))fill({buyerId:'BUYER-CORP-01'})}
$('#reg').onclick=async()=>{
 const b=bodyInv();b.msmeId=SES.participantId;
 const miss=FIELDS.filter(([k])=>!(k==='msmeId'||fv(k))).map(f=>f[1]);
 if(miss.length)return banner('warn','Complete the form first',['Missing: '+miss.join(', ')]);
 const r=await post('/invoices/upload',b);
 if(r.ok){banner('ok','Invoice registered',[b.invoiceId+' is now waiting for buyer verification.']);refresh(true);location.hash='#/msme/receivables'}else explain(r,'Register invoice');
};
