const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
async function api(action,body={}){const r=await fetch('/api/server',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,action,token:sessionStorage.token})});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.error||'Something went wrong. Please try again.');return d}
async function put(url,file){const r=await fetch(url,{method:'PUT',headers:{'Content-Type':file.type||'application/octet-stream'},body:file});if(!r.ok)throw Error('Upload failed. The file may be too large.')}
async function upload(kind,file){const u=await api('upload',{kind,ext:file.name.split('.').pop()});await put(u.url,file);await api('uploaded',{kind,path:u.path})}
const img=u=>u?`<img class="face" src="${esc(u)}" alt="">`:'<span class="face"></span>';
const board=(list,me)=>`<div class="scroll"><table><tr><th></th><th>No.</th><th>Name</th><th>Category</th><th>Part / instrument</th><th>Online</th><th>Physical</th></tr>${list.map(c=>`<tr class="${esc(c.result||'')} ${c.id===me?'me':''}"><td>${img(c.avatar)}</td><td>${c.number}</td><td>${esc(c.name)} ${esc(c.result||'')}</td><td>${esc(c.category)}</td><td>${esc(c.part)}</td><td>${c.online??'-'}</td><td>${c.physical??'-'}</td></tr>`).join('')}</table></div>`;
const judgeCards=l=>(l||[]).map(j=>`<div>${img(j.photo)}<strong>${esc(j.name)}</strong><p>${esc(j.bio)}</p></div>`).join('')||'<p>Judges to be announced.</p>';
if(localStorage.theme==='dark')document.documentElement.classList.add('dark');
