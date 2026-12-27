let D,tab='Dashboard',pick,stage='online';
const view=$('#view'),fail=x=>alert(x.message),run=async(a,b,ok='Saved')=>{try{const r=await api(a,b);if(r.token)sessionStorage.token=r.token;alert(r.key?'New access key (copy it now): '+r.key:ok);load()}catch(x){fail(x)}};
function login(){$('#nav').innerHTML='';view.innerHTML='<a href="index.html">Back</a><h2>Judges login</h2><form><label>Gmail<input name="email" type="email" required></label><label>Your name<input name="name" required></label><label>Access key<input name="key" type="password" required></label><button class="btn">Log in</button></form>';
view.querySelector('form').onsubmit=async e=>{e.preventDefault();try{sessionStorage.token=(await api('judgeLogin',Object.fromEntries(new FormData(e.target)))).token;load()}catch(x){fail(x)}}}
async function load(){try{D=await api('admin');draw()}catch(x){sessionStorage.clear();login()}}
const person=()=>D.list.find(c=>c.id===pick);
const grid=()=>`<div class="grid">${D.list.map(c=>`<button data-id="${c.id}">${img(c.avatar||c.photo)}<br>${String(c.number).padStart(2,'0')}</button>`).join('')}</div>`;
function sheet(){const c=person(),crit=c?(D.settings[`crit_${stage}_${c.category}`]||''):'',s=c?.sheets?.[stage];
const keys=crit.split(',').map(x=>x.trim()).filter(Boolean);
const done=D.list.filter(x=>x.sheets?.[stage]).sort((p,q)=>q.sheets[stage].date.localeCompare(p.sheets[stage].date)||p.number-q.number);
return `<div class="pickers"><select id="st"><option value="online">Online results</option><option value="physical">Physical results</option></select><select id="who"><option value="">Choose contestant</option>${D.list.filter(c=>c.status==='approved').map(c=>`<option value="${c.id}">${c.number}. ${esc(c.name)} (${c.category})</option>`).join('')}</select></div>${c?`<h3>Contestant ${c.number}: ${esc(c.name)}</h3><label>What is tested for ${c.category}s (separate with commas)<input id="crit" value="${esc(crit)}"></label><button class="back" id="addc">Save categories</button><table class="sheet"><tr><th>Category</th><th>Score (out of 10)</th></tr>${keys.map(k=>`<tr><td>${esc(k)}</td><td><input type="number" min="0" max="10" data-k="${esc(k)}" value="${s?.marks[k]??''}"></td></tr>`).join('')}<tr><th>Total</th><th>${s?s.total+'%':'Not calculated yet'}</th></tr></table><button class="btn" id="calc">Calculate and save</button>`:''}<h3>Records by date</h3><div class="scroll"><table class="sheet"><tr><th>Date</th><th>No.</th><th>Name</th><th>Category</th><th>Marks</th><th>Total</th><th>Recorded by</th></tr>${done.map(x=>{const r=x.sheets[stage];return `<tr><td>${r.date}</td><td>${x.number}</td><td>${esc(x.name)}</td><td>${x.category}</td><td>${Object.entries(r.marks).map(([k,v])=>esc(k)+': '+v).join(', ')}</td><td>${r.total}%</td><td>${esc(r.by)}</td></tr>`}).join('')}</table></div>`}
function draw(){const c=person(),set=D.settings;
$('#nav').innerHTML=['Dashboard','Contestants','Submissions','Spreadsheet','Results','Feedback','Settings'].map(t=>`<button>${t}</button>`).join('');
$$('#nav button').forEach(b=>b.onclick=()=>{tab=b.textContent;pick=null;load()});
let h=tab==='Dashboard'?'':'<button class="back" id="bk">Back</button>';h+=`<h2>${tab}</h2>`;
if(tab==='Dashboard')h+=`<div class="card who">${img(D.myPhoto)}<h3>${esc(D.name)}</h3></div>${board(D.list.filter(c=>c.status==='approved'))}<div class="card"><h3>Audition date card</h3>${D.date?`<img class="flyer" src="${esc(D.date)}" alt="">`:''}<input type="file" id="date" accept="image/*"><button class="btn" id="live">Go live</button></div><div class="card"><h3>Judges on the home page (${D.judges.length})</h3><div class="judges">${D.judges.map((j,i)=>`<div>${judgeCards([j])}<div class="row"><button class="back" data-edit="${i}">Edit</button><button class="back" data-rm="${i}">Remove</button></div></div>`).join('')}</div><input id="jn" placeholder="Judge name"><label>Picture<input type="file" id="jp" accept="image/*"></label><button class="btn" id="addj">Add judge</button></div>`;
if(tab==='Contestants')h+=c?`${img(c.avatar||c.photo)}${info({number:c.number,name:c.name,status:c.status,email:c.email,phone:c.phone,category:c.category,...c.details})}<button class="back" id="del">Delete contestant</button>`:D.list.map(c=>`<button class="card" data-id="${c.id}">${img(c.avatar||c.photo)} ${c.number}. ${esc(c.name)}, ${c.category}, ${esc(c.part)} (${c.status})</button>`).join('');
if(tab==='Submissions')h+=c?`<h3>${esc(c.name)}</h3><img class="flyer" src="${esc(c.photo)}" alt="Submitted picture"><p><a href="${esc(c.photo)}&download=">Save picture</a></p>${c.video?`<video controls src="${esc(c.video)}"></video><p><a href="${esc(c.video)}&download=">Save video</a></p>`:'No video yet.'}`:grid();
if(tab==='Spreadsheet')h+=sheet();
if(tab==='Results')h+=`<button class="btn" id="pub">Publish all results (go live)</button>${D.list.filter(c=>c.status==='approved').map(c=>`<div class="card">${c.number}. ${esc(c.name)}: online ${c.online??'-'}, physical ${c.physical??'-'}<select data-dec="${c.id}">${[['','Automatic (threshold)'],['advanced','Advanced'],['disqualified','Disqualified']].map(([v,t])=>`<option value="${v}" ${v===(c.decision||'')?'selected':''}>${t}</option>`).join('')}</select></div>`).join('')}`;
if(tab==='Feedback')h+=D.feedback.map(f=>`<p class="card">${esc(f.name)}: ${esc(f.text)}</p>`).join('')||'Nothing yet.';
if(tab==='Settings')h+=`<div class="card"><h3>Profile</h3><div class="who">${img(D.myPhoto)}</div><label>Change picture<input type="file" id="mp" accept="image/*"></label><label>Your name<input id="mn" value="${esc(D.name)}"></label><button class="btn" id="sn">Save name</button></div><button class="btn" id="gen">Generate access key</button><label>Message for advanced<textarea id="ma">${esc(set.msg_advanced)}</textarea></label><label>Message for disqualified<textarea id="md">${esc(set.msg_disqualified)}</textarea></label><label>Score threshold (%)<input type="number" id="th" value="${esc(set.threshold??70)}"></label><button class="btn" id="save">Save settings</button><button class="back" id="dm">Light or dark</button> <button class="back" id="out">Log out</button>`;
view.innerHTML=h;
const on=(id,fn,ev='onclick')=>$(id)&&($(id)[ev]=fn);
on('#bk',()=>{if(pick&&tab!=='Spreadsheet')pick=null;else tab='Dashboard';draw()});
$$('[data-id]').forEach(b=>b.onclick=()=>{pick=b.dataset.id;draw()});
if($('#st')){$('#st').value=stage;$('#who').value=pick||''}
on('#st',e=>{stage=e.target.value;draw()},'onchange');on('#who',e=>{pick=e.target.value;draw()},'onchange');
on('#addc',()=>run('setting',{values:{[`crit_${stage}_${c.category}`]:$('#crit').value}}));
on('#calc',()=>run('score',{id:pick,stage,marks:Object.fromEntries($$('[data-k]').map(i=>[i.dataset.k,+i.value]))}));
$$('[data-dec]').forEach(s=>s.onchange=()=>api('decide',{id:s.dataset.dec,decision:s.value}).catch(fail));
on('#pub',()=>confirm('Show results to all contestants now?')&&run('publish',{},'Results are live'));
on('#date',async e=>{try{await upload('date',e.target.files[0]);load()}catch(x){fail(x)}},'onchange');
on('#live',()=>run('setting',{values:{date_live:true}},'Date card is live'));
let editing=null;
$$('[data-edit]').forEach(b=>b.onclick=()=>{editing=+b.dataset.edit;$('#jn').value=D.judges[editing].name;$('#addj').textContent='Save changes';$('#jn').focus()});
$$('[data-rm]').forEach(b=>b.onclick=()=>confirm('Remove this judge from the home page?')&&run('removeJudge',{index:+b.dataset.rm},'Removed'));
on('#addj',async()=>{try{const file=$('#jp').files[0];let path;if(file){const u=await api('upload',{kind:'judge',ext:file.name.split('.').pop()});await put(u.url,file);path=u.path}run('saveJudge',{index:editing,name:$('#jn').value,path})}catch(x){fail(x)}});
on('#mp',async e=>{try{await upload('me',e.target.files[0]);load()}catch(x){fail(x)}},'onchange');
on('#sn',()=>run('rename',{name:$('#mn').value}));
on('#del',()=>{if(confirm('Permanently delete '+c.name+'? This cannot be undone.')){const id=c.id;pick=null;run('remove',{id},'Contestant deleted')}});
on('#gen',()=>run('key'));
on('#save',()=>run('setting',{values:{msg_advanced:$('#ma').value,msg_disqualified:$('#md').value,threshold:+$('#th').value}}));
on('#dm',()=>localStorage.theme=document.documentElement.classList.toggle('dark')?'dark':'light');
on('#out',()=>{sessionStorage.clear();login()})}
sessionStorage.token?load():login();
