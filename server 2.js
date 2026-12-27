const {createClient}=require('@supabase/supabase-js'),crypto=require('crypto');
const E=process.env,s=createClient(/^https:\/\/\S+$/.test(E.SUPABASE_URL)?E.SUPABASE_URL:'https://missing.supabase.co',E.SUPABASE_SERVICE_KEY||'missing');
const {Country,City}=require('country-state-city'),ng=require('nigeria-state-lga-data');
const missing=()=>['SUPABASE_URL','SUPABASE_SERVICE_KEY','PAYSTACK_SECRET_KEY','FEE_NAIRA','SITE_URL','HEAD_KEY'].filter(k=>!E[k]||(k==='SUPABASE_URL'&&!E[k].startsWith('https://')));
const hmac=v=>crypto.createHmac('sha256',E.SUPABASE_SERVICE_KEY).update(v).digest('hex');
const hash=(p,salt=crypto.randomBytes(16).toString('hex'))=>salt+':'+crypto.scryptSync(String(p),salt,32).toString('hex');
const match=(p,h)=>!!h&&hash(p,h.split(':')[0])===h;
const sign=o=>{const b=Buffer.from(JSON.stringify({...o,exp:Date.now()+864e5})).toString('base64url');return b+'.'+hmac(b)};
const read=t=>{const [b,m]=String(t).split('.');if(!b||!m||!E.SUPABASE_SERVICE_KEY||m!==hmac(b))return;const o=JSON.parse(Buffer.from(b,'base64url'));return o.exp>Date.now()?o:undefined};
const stop=(msg,code=400)=>{throw Object.assign(Error(msg),{code})};
const ok=r=>{if(r.error)throw r.error;return r.data};
const today=d=>new Date(d||Date.now()).toLocaleDateString('en-CA',{timeZone:'Africa/Lagos'});
const paystack=async(p,body)=>(await fetch('https://api.paystack.co/'+p,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+E.PAYSTACK_SECRET_KEY,'Content-Type':'application/json'},body:body&&JSON.stringify(body)})).json();
const url=async p=>p?(await s.storage.from('files').createSignedUrl(p,3600)).data?.signedUrl:null;
const settings=async()=>Object.fromEntries(ok(await s.from('settings').select('*')).map(r=>[r.key,r.value]));
const set=async v=>ok(await s.from('settings').upsert(Object.entries(v).map(([key,value])=>({key,value}))));
const judges=st=>Promise.all((st.judges||[]).map(async j=>({...j,photo:await url(j.path)})));
const all=async()=>ok(await s.from('contestants').select('*').order('number'));
const row=async c=>({id:c.id,number:c.number,name:c.first_name+' '+c.surname,category:c.category,part:c.details.part||c.details.instrument_other||c.details.instrument,online:c.sheets.online?.total,physical:c.sheets.physical?.total,result:c.result,avatar:await url(c.avatar_path)});
const one=async id=>ok(await s.from('contestants').select('*').eq('id',id).single());
const edit=async(id,v)=>ok(await s.from('contestants').update(v).eq('id',id));

const settle=async c=>{if(c.status==='approved')return true;if(!c.reference)return false;
 const r=await paystack('transaction/verify/'+encodeURIComponent(c.reference)),t=r.data;
 if(!r.status||t.status!=='success'||t.currency!=='NGN'||t.amount<E.FEE_NAIRA*100)return false;
 await edit(c.id,{status:'approved'});return true};
const open={
 geo:async({type,code})=>type==='countries'?Country.getAllCountries().map(c=>[c.isoCode,c.name]):type==='cities'?[...new Set(City.getCitiesOfCountry(code).map(c=>c.name))].sort():type==='states'?ng.getStates():ng.getLgas(code),
 public:async()=>({judges:await judges(await settings())}),
 async register({action,token,email,phone,first_name,surname,category,password,ext,...details}){
  const mail=String(email).trim().toLowerCase();
  if(!mail||!phone||!first_name||!surname||String(password).length<8||!['Vocalist','Minstrel'].includes(category))stop('Please fill in all required fields.');
  let c=ok(await s.from('contestants').select('*').eq('email',mail).maybeSingle());
  if(c&&(c.status==='approved'||!match(password,c.password)))stop('This email is already registered.');
  if(!c)c=ok(await s.from('contestants').insert({email:mail,phone,first_name,surname,category,details,password:hash(password),photo_path:'photo/'+crypto.randomUUID()+'.'+String(ext).replace(/\W/g,'')}).select().single());
  const u=ok(await s.storage.from('files').createSignedUploadUrl(c.photo_path,{upsert:true}));
  return{id:c.id,uploadUrl:u.signedUrl}},
 async pay({id}){const c=await one(id);if(await settle(c))return{url:E.SITE_URL.replace(/\/$/,'')+'/dashboard'};const r=await paystack('transaction/initialize',{email:c.email,amount:E.FEE_NAIRA*100,callback_url:E.SITE_URL,metadata:{id}});if(!r.status)stop('Payment could not start.');await edit(id,{reference:r.data.reference});return{url:r.data.authorization_url}},
 async verify({reference}){const r=await paystack('transaction/verify/'+encodeURIComponent(reference)),t=r.data;
  if(!r.status||t.status!=='success'||t.currency!=='NGN'||t.amount<E.FEE_NAIRA*100)stop('We could not confirm this payment.');
  await edit(t.metadata.id,{status:'approved',reference});return{number:(await one(t.metadata.id)).number}},
 async login({email,password}){const c=ok(await s.from('contestants').select('*').eq('email',String(email).trim().toLowerCase()).maybeSingle());
  if(!c||!match(password,c.password))stop('Wrong email or password.');return{token:sign({id:c.id})}},
 async judgeLogin({email,name,key}){const mail=String(email).trim().toLowerCase();let list=ok(await s.from('judges').select('*'));
  let j=list.find(j=>j.email===mail);
  if(!list.length){if(!E.HEAD_KEY||key!==E.HEAD_KEY)stop('Wrong access key.');j=ok(await s.from('judges').insert({email:mail,name,key:hash(key)}).select().single())}
  else if(j){if(!match(key,j.key))stop('Wrong access key.')}
  else{const slot=list.find(x=>!x.email&&match(key,x.key));if(!slot)stop('Wrong access key.');j=ok(await s.from('judges').update({email:mail,name}).eq('id',slot.id).select().single())}
  return{token:sign({judge:j.id,name:j.name})}}
};
const contestant={
 async me(_,u){const own=await one(u.id);if(!await settle(own))return{pending:true,id:own.id,name:own.first_name+' '+own.surname};
  const list=await all(),c=list.find(c=>c.id===u.id),st=await settings();
  const shown=list.filter(x=>x.status==='approved'&&!(x.result==='disqualified'&&today(x.published_at)<today()&&x.id!==u.id));
  return{me:{...await row(c),email:c.email,phone:c.phone,details:c.details,video:await url(c.video_path)},list:await Promise.all(shown.map(row)),judges:await judges(st),
  message:st['msg_'+c.result]||(c.result==='advanced'?'Congratulations, you have advanced.':'Thank you for auditioning.'),date:st.date_live&&c.result==='advanced'?await url(st.date_path):null}},
 async feedback({text},u){const c=await one(u.id);if(!String(text).trim())stop('Write something first.');ok(await s.from('feedback').insert({name:c.number+'. '+c.first_name,text}))}
};
const judge={
 async admin(_,u){const list=await all(),st=await settings();
  return{name:ok(await s.from('judges').select('name').eq('id',u.judge).single()).name,myPhoto:await url(st['avatar_'+u.judge]),judges:await judges(st),settings:st,date:await url(st.date_path),feedback:ok(await s.from('feedback').select('*').order('id',{ascending:false})),
  list:await Promise.all(list.map(async c=>({...await row(c),status:c.status,email:c.email,phone:c.phone,details:c.details,sheets:c.sheets,decision:c.decision,photo:await url(c.photo_path),video:await url(c.video_path)})))}},
 async score({id,stage,marks},u){const v=Object.values(marks);if(!['online','physical'].includes(stage)||!v.length||v.some(n=>!(n>=0&&n<=10)))stop('Enter marks from 0 to 10.');
  const c=await one(id);await edit(id,{sheets:{...c.sheets,[stage]:{marks,total:Math.round(v.reduce((a,b)=>a+b)*1000/v.length)/100,by:u.name,date:today()}}})},
 decide:async({id,decision})=>edit(id,{decision:['advanced','disqualified'].includes(decision)?decision:null}),
 async publish(){const t=(await settings()).threshold??70;
  for(const c of await all()){const score=(c.sheets.physical||c.sheets.online)?.total;
   const result=c.decision||(score==null?null:score>=t?'advanced':'disqualified');
   if(c.status==='approved'&&result!==c.result)await edit(c.id,{result,published_at:new Date().toISOString()})}},
 async remove({id}){const c=await one(id);ok(await s.from('contestants').delete().eq('id',id));await s.storage.from('files').remove([c.photo_path,c.avatar_path,c.video_path].filter(Boolean))},
 setting:async({values})=>set(values),
 async saveJudge({index,name,path}){if(!String(name).trim())stop('Enter the judge name.');const list=(await settings()).judges||[];
  if(Number.isInteger(index)&&list[index])list[index]={name,path:path||list[index].path};else list.push({name,path});await set({judges:list})},
 async removeJudge({index}){const list=(await settings()).judges||[];list.splice(index,1);await set({judges:list})},
 async rename({name},u){if(!String(name).trim())stop('Enter your name.');ok(await s.from('judges').update({name}).eq('id',u.judge));return{token:sign({judge:u.judge,name})}},
 async key(){if(ok(await s.from('judges').select('id')).length>=4)stop('All 4 judge places are taken.');const key=crypto.randomBytes(6).toString('hex');ok(await s.from('judges').insert({key:hash(key)}));return{key}}
};
async function upload({kind,ext},u){
 if(!(u.judge?['date','judge','me']:['avatar','video']).includes(kind))stop('Not allowed.',403);
 const path=`${kind}/${u.id||crypto.randomUUID()}-${Date.now()}.${String(ext).replace(/\W/g,'')}`;
 return{path,url:ok(await s.storage.from('files').createSignedUploadUrl(path)).signedUrl}}
async function uploaded({kind,path},u){
 if(!String(path).startsWith(kind+'/'+(u.id||'')))stop('Not allowed.',403);
 if(u.judge&&kind==='me')await set({['avatar_'+u.judge]:path});
 else if(u.judge&&kind==='date')await set({date_path:path,date_live:false});
 else if(u.id&&['avatar','video'].includes(kind))await edit(u.id,{[kind+'_path']:path})}

module.exports=async(req,res)=>{try{
 const b=req.body||{},a=b.action,u=read(b.token);let fn=open[a];
 if(!fn&&u)fn={upload,uploaded}[a]||(u.judge?judge:contestant)[a];
 if(!fn)stop('Please log in again.',401);
 if(a!=='geo'&&missing().length)stop('Setup incomplete. Add or correct in Vercel: '+missing().join(', '),503);
 res.json(await fn(b,u)||{})
}catch(e){console.error(e);res.status(Number(e.code)>=400&&Number(e.code)<600?Number(e.code):500).json({error:Number(e.code)<600?e.message:'Database problem: '+(e.message||'unknown')+(e.code?' ('+e.code+')':'')})}};
