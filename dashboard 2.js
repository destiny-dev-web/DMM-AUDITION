let D,tab='Dashboard';
const view=$('#view'),fail=x=>alert(x.message);
function login(){$('#nav').innerHTML='';view.innerHTML='<a href="index.html">Back</a><h2>Contestant login</h2><form><label>Email<input name="email" type="email" required></label><label>Password<input name="password" type="password" required></label><button class="btn">Log in</button></form>';
view.querySelector('form').onsubmit=async e=>{e.preventDefault();try{sessionStorage.token=(await api('login',Object.fromEntries(new FormData(e.target)))).token;load()}catch(x){fail(x)}}}
async function load(){try{D=await api('me');draw()}catch(x){sessionStorage.clear();login()}}
function file(id,kind){$(id).onchange=async e=>{try{view.insertAdjacentHTML('beforeend','<p>Uploading, please wait.</p>');await upload(kind,e.target.files[0]);load()}catch(x){fail(x);draw()}}}
function draw(){
if(D.pending){$('#nav').innerHTML='';view.innerHTML=`<div class="card"><h2>Welcome, ${esc(D.name)}</h2><p>Your details are saved. Pay the audition fee to complete your registration.</p><button class="btn" id="go">Continue and pay</button><p>Already paid? Refresh this page in a few minutes before paying again.</p><button class="back" id="out">Log out</button></div>`;
$('#go').onclick=async e=>{e.target.disabled=true;try{location.href=(await api('pay',{id:D.id})).url}catch(x){e.target.disabled=false;fail(x)}};
$('#out').onclick=()=>{sessionStorage.clear();login()};return}
const me=D.me;
if(!me.avatar){view.innerHTML='<h2>Set up profile picture</h2><input type="file" id="av" accept="image/*">';return file('#av','avatar')}
$('#nav').innerHTML=['Dashboard','Profile','Submissions','Results','Feedback','Settings'].map(t=>`<button>${t}</button>`).join('');
$$('#nav button').forEach(b=>b.onclick=()=>{tab=b.textContent;load()});
const back=tab==='Dashboard'?'':'<button class="back" id="bk">Back</button>';
const msg=me.result?`<p class="card ${me.result}">${esc(D.message)}<br>Doxa Music Ministry</p>`:'';
view.innerHTML=back+({
Dashboard:`<div class="card">${img(me.avatar)}<h2>${esc(me.name)}</h2>Contestant ${me.number}, ${esc(me.category)}</div><div class="card"><h3>Audition date, time and location</h3>${D.date?`<img class="flyer" src="${esc(D.date)}" alt="Audition details">`:'Not yet disclosed'}</div><h2>Leaderboard</h2>${board(D.list,me.id)}<h2>Meet the judges</h2><div class="judges">${judgeCards(D.judges)}</div>`,
Profile:`<h2>Profile</h2>${img(me.avatar)}${info({number:me.number,name:me.name,email:me.email,phone:me.phone,category:me.category,...me.details})}<label>Change picture<input type="file" id="av" accept="image/*"></label>`,
Submissions:`<h2>My video</h2>${me.video?`<video controls src="${esc(me.video)}"></video>`:''}<label>Upload video (up to 50 MB)<input type="file" id="vid" accept="video/*"></label>`,
Results:`<h2>Results</h2>${msg||'<p>Results are not out yet.</p>'}${board(D.list,me.id)}`,
Feedback:'<h2>Suggestions and feedback</h2><textarea id="fb" rows="6"></textarea><button class="btn" id="send">Send</button>',
Settings:'<h2>Settings</h2><button class="btn" id="th">Switch light or dark</button><button class="back" id="out">Log out</button>'})[tab];
const on=(id,fn)=>$(id)&&($(id).onclick=fn);
on('#bk',()=>{tab='Dashboard';draw()});on('#out',()=>{sessionStorage.clear();login()});
on('#th',()=>localStorage.theme=document.documentElement.classList.toggle('dark')?'dark':'light');
on('#send',async()=>{try{await api('feedback',{text:$('#fb').value});alert('Sent');$('#fb').value=''}catch(x){fail(x)}});
if($('#av'))file('#av','avatar');if($('#vid'))file('#vid','video')}
sessionStorage.token?load():login();
