const f=$('#reg');
api('public').then(d=>$('#judges').innerHTML=judgeCards(d.judges)).catch(()=>{});
$('#yesno').innerHTML=[['christian','Are you a Christian?'],['partner','Are you a partner in Doxa?'],['holy_ghost','Are you baptised in the Holy Ghost?']].map(([n,q])=>`<fieldset><legend>${q}</legend>${['Yes','No'].map(v=>`<label><input type="radio" name="${n}" value="${v}" required> ${v}</label>`).join('')}</fieldset>`).join('');
const show=id=>{$$('main section').forEach(s=>s.hidden=s.id!==id);scrollTo(0,0)};
$$('[data-go]').forEach(b=>b.onclick=()=>show(b.dataset.go));
function toggle(el,on){el.hidden=!on;el.querySelectorAll('input,select,textarea').forEach(i=>{i.disabled=!on;i.required=on})}
function sync(){const c=$('#cat').value,ng=$('#nat').value==='Nigeria';$$('.ng').forEach(l=>toggle(l,ng));toggle($('#cityL'),!ng);toggle($('#where'),f.elements.band.value==='Yes');$$('[data-cat]').forEach(l=>toggle(l,l.dataset.cat===c));
toggle($('#other'),c==='Minstrel'&&$('#inst').value==='Others');toggle($('#years'),!!c);
$('#years span').textContent=`How long have you been ${c==='Minstrel'?'playing':'singing'} professionally?`;
toggle($('#when'),f.elements.holy_ghost.value==='Yes')}
f.addEventListener('change',sync);sync();
f.onsubmit=async e=>{e.preventDefault();const b=f.querySelector('.btn'),file=$('#photo').files[0],m=$('#msg');m.textContent='';
if(file.size>20971520)return m.textContent='Your picture is over 20 MB.';b.disabled=true;
try{const r=await api('register',{...Object.fromEntries(new FormData(f)),ext:file.name.split('.').pop()});await put(r.uploadUrl,file);location.href=(await api('pay',{id:r.id})).url}
catch(x){m.textContent=x.message;b.disabled=false}};
const ref=new URLSearchParams(location.search).get('reference');
if(ref){show('done');api('verify',{reference:ref}).then(d=>{$('#status').textContent='You are contestant '+d.number;$('#detail').innerHTML='Approved. <a href="dashboard.html">Log in to your dashboard</a>'}).catch(x=>{$('#status').textContent='Payment not confirmed';$('#detail').textContent=x.message})}

const opts=list=>'<option value="">Select</option>'+list.map(v=>`<option>${esc(v)}</option>`).join('');
const geo=(type,code)=>api('geo',{type,code}).catch(x=>{$('#msg').textContent='Could not load the list: '+x.message;return[]});
let codes={};
geo('countries').then(l=>{if(!l.length)return;codes=Object.fromEntries(l.map(c=>[c[1],c[0]]));$('#nat').innerHTML=opts(l.map(c=>c[1]));$('#nat').value='Nigeria';sync()});
geo('states').then(l=>$('#state').innerHTML=opts(l));
$('#state').onchange=async e=>{$('#lga').innerHTML=opts([]);$('#lga').innerHTML=opts(await geo('lgas',e.target.value))};
$('#nat').onchange=async e=>{if(e.target.value==='Nigeria')return;$('#city').innerHTML='<option value="">Loading cities</option>';$('#city').innerHTML=opts([...await geo('cities',codes[e.target.value]),'Other'])};
