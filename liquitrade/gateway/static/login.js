function login(R){
 SES={role:R.role,mspId:R.msp,walletAddress:R.wallet,participantId:R.id,upiVpa:R.vpa,displayName:R.name,loginAt:Date.now()};
 localStorage.lt_ses=JSON.stringify(SES);location.href=HOME[SES.role];
}
const AV={msme:['M','#E8A33D'],buyer:['B','#2B3A8C'],investor:['I','#1E7A55'],admin:['N','#0F1B2D']};
$('#roles').innerHTML=['msme','buyer','investor','admin'].map(k=>{const R=ROLES[k];return`<div class="rrow"><div class="rav" style="background:${AV[k][1]}">${AV[k][0]}</div><div class="flex-1 min-w-0"><div class="flex items-center gap-2 flex-wrap"><b>${R.label}</b><span class="pill" style="color:var(--ind);border-color:var(--ind)">${R.msp}</span></div><div class="text-xs text-[var(--mute)] mt-0.5">${R.desc}</div><div class="text-[11px] mono text-[var(--mute)] mt-1">${trunc(R.wallet)} · ${R.id}</div>${k==='investor'?'<button class="lnk" data-login="lp">Sign in as Institution LP</button>':''}</div><button class="btn" data-login="${k}">Sign in</button></div>`}).join('');
const MSP={msme:'Org1MSP',buyer:'Org2MSP',investor:'InvestorMSP',admin:'AdminMSP'};
$('#c-go').onclick=async()=>{
 const w=$('#c-wallet').value.trim(),id=$('#c-id').value.trim(),v=$('#c-vpa').value.trim(),r=$('#c-role').value;
 if(!/^drunix1\w{8,}$/.test(w))return banner('warn','Wallet address must start with drunix1 and be at least 16 characters');
 if(!id)return banner('warn','Enter a participant ID');
 if(r!=='admin'&&!/^[\w.-]+@[\w-]+$/.test(v))return banner('warn','Enter a valid UPI VPA, for example name@bank');
 {const m=await verify(r,$('#c-pw').value);if(m)return banner('err','Sign-in failed',[m])}
 login({role:r,msp:MSP[r],wallet:w,id,vpa:v||'regulator@npci',name:$('#c-name').value.trim()||id});
};
const CRED={
 msme:['93daad9817eb06c3de81e6ae9f417c67','8d29d13acc8c680943f33df8084e36d488b54213357f11a811a0369445f565f0'],
 buyer:['46c88dd768dc33b508ae825417678122','6ebb3c3f59ee800a03b38775491b1c59bf9ea22a079018c75addafbf86474602'],
 investor:['73cd5f07fa4c6b7124d369b5fcb23d03','71173b9aeb48d652b3484c1f5a4f85a56a4fb690d1494f899f3435efe73eaa14'],
 lp:['985ee3faf8270563af1e6d8232234f24','eb1a86da28cfe78b615b9cfde1ae914ac8c8e5f8b8b4b5b04cdf9a49d60bd289'],
 admin:['9b5dc4654a0b9ca7eda4d3ede9831902','97dd0a0deee1b63c7500679c49da0baa0714b61fcf440b16de0b451ba7ae9807']};
const fromHex=h=>Uint8Array.from(h.match(/../g),b=>parseInt(b,16));
const toHex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
async function verify(k,pw){
 const f=JSON.parse(localStorage.lt_fail||'{}');
 if(f.until>Date.now())return `Too many attempts. Try again in ${Math.ceil((f.until-Date.now())/1000)} s.`;
 if(!crypto.subtle)return 'Sign-in needs a secure origin (localhost, 127.0.0.1 or https).';
 const c=CRED[k];if(!c)return 'Unknown account.';
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(pw),'PBKDF2',false,['deriveBits']);
 const h=toHex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:fromHex(c[0]),iterations:100000},key,256));
 let d=h.length^c[1].length;for(let i=0;i<h.length;i++)d|=h.charCodeAt(i)^c[1].charCodeAt(i);
 if(d===0){localStorage.removeItem('lt_fail');return''}
 const n=(f.n||0)+1;localStorage.lt_fail=JSON.stringify(n>=5?{n:0,until:Date.now()+30000}:{n});
 return n>=5?'Too many attempts. Locked for 30 seconds.':`Incorrect password (${5-n} attempts left).`;
}
let PWK='';
function askPw(k){PWK=k;const R=ROLES[k];$('#pwt').textContent='Sign in as '+R.label;$('#pwi').textContent=`${R.msp} · ${trunc(R.wallet)} · ${R.id}`;$('#pwv').value='';$('#pwe').textContent='';$('#pwm').style.display='flex';$('#pwv').focus()}
$('#pwc').onclick=()=>{$('#pwm').style.display='none'};
document.addEventListener('keydown',e=>{if(e.key==='Escape')$('#pwm').style.display='none'});
$('#pws').onclick=e=>{const i=$('#pwv');i.type=i.type==='password'?'text':'password';e.target.textContent=i.type==='password'?'Show':'Hide'};
$('#pwf').onsubmit=async e=>{e.preventDefault();const m=await verify(PWK,$('#pwv').value);if(m){$('#pwe').textContent=m;$('#pwv').select();return}$('#pwm').style.display='none';login(ROLES[PWK])};

if(SES)location.replace(HOME[SES.role]||'login.html');
