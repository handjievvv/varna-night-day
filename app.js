const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ST={confirmed:'Потвърдено',changed:'Променено',cancelled:'Отменено'};
const F={q:'',cat:'',per:'all',free:false,dn:'all'};
let ALL=[],map=null,layer=null,mini=null,view='list',step=1,draft=null,lastView='list';
const fmt=d=>d.toLocaleDateString('bg-BG',{weekday:'short',day:'numeric',month:'long'});

function filtered(){
  const q=F.q.toLowerCase();
  return ALL.filter(e=>{
    if(q&&!(e.title+' '+e.description+' '+e.venue).toLowerCase().includes(q))return false;
    if(F.cat&&e.category!==F.cat)return false;
    if(F.free&&!e.isFree)return false;
    if(F.dn==='day'&&e.night)return false;
    if(F.dn==='night'&&!e.night)return false;
    if(F.per==='today'&&e.daysFromToday!==0)return false;
    if(F.per==='week'&&e.daysFromToday>7)return false;
    if(F.per==='weekend'&&![0,6].includes(e.start.getDay()))return false;
    return true;
  });
}
function card(e,why){
  return `<article class="card" data-id="${e.id}"><span class="ico">${ICON[e.category]}</span><div>
  <h3>${esc(e.title)}</h3><p>${fmt(e.start)}, ${e.time} · ${esc(e.venue)}${e.isFree?' · Безплатно':''}</p>
  ${e.status!=='confirmed'?`<p class="st"><b>${ST[e.status]}</b></p>`:''}${why?`<p class="why">Защото ${esc(why)}</p>`:''}</div></article>`;
}
function show(v){
  view=v;
  ['list','foryou','map','notif','profile','event'].forEach(x=>$('#v-'+x).hidden=x!==v);
  $('#filters').hidden=!(v==='list'||v==='map');
  document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));
  if(v!=='event')lastView=v;
  render();window.scrollTo(0,0);
}
function render(){
  document.body.classList.toggle('night',F.dn==='night');
  $('#badge').textContent=getRem().length||'';
  $('#badge').hidden=!getRem().length;
  if(view==='list'){
    const l=filtered();
    $('#v-list').innerHTML=l.length?l.map(e=>card(e)).join(''):'<p>Няма такива събития</p><button id="clr">Изчисти филтрите</button>';
  }
  if(view==='foryou')renderForYou();
  if(view==='map')renderMap();
  if(view==='notif')renderNotif();
  if(view==='profile')renderProfile();
}
function renderForYou(){
  const p=getProfile(),el=$('#v-foryou');
  if(!p){el.innerHTML='<p>Избери интереси и ще подредим събитията за теб.</p><button class="pri" data-v="profile">Създай профил</button>';return;}
  const r=recommend(ALL,p);
  el.innerHTML='<h2>За теб</h2>'+(r.length?r.map(x=>card(x.e,x.why)).join(''):'<p>Няма предложения. Опитай с повече интереси.</p>');
}
function renderMap(){
  if(!map){map=L.map('map').setView([43.21,27.91],13);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap',maxZoom:19}).addTo(map);
    layer=L.layerGroup().addTo(map);}
  setTimeout(()=>map.invalidateSize(),0);
  layer.clearLayers();
  const g={};
  filtered().forEach(e=>(g[e.lat+','+e.lng]??=[]).push(e));
  Object.values(g).forEach(a=>{
    const html=`<b>${esc(a[0].venue)}</b>`+a.map(e=>`<div><a href="#" data-id="${e.id}">${esc(e.title)}</a> (${e.time})</div>`).join('');
    L.marker([a[0].lat,a[0].lng]).bindPopup(html).addTo(layer);
  });
}
async function openEvent(id){
  const e=await getEventById(id);if(!e)return;
  const rem=getRem().includes(id),p=getProfile();
  $('#v-event').innerHTML=`<button id="back">← Назад</button>
  <h2>${ICON[e.category]} ${esc(e.title)}</h2>
  <p><b>${ST[e.status]}</b> · ${CAT[e.category]} · ${fmt(e.start)}, ${e.time}</p>
  <p>${esc(e.description)}</p><p>📍 ${esc(e.venue)}</p><div id="mini"></div>
  <div class="row"><a href="https://www.openstreetmap.org/?mlat=${e.lat}&mlon=${e.lng}#map=17/${e.lat}/${e.lng}" target="_blank" rel="noopener"><button>Напътствия</button></a>
  ${e.status!=='cancelled'?`<button data-rem="${e.id}">${rem?'✓ Напомнянето е включено':'Напомни ми'}</button><button data-ics="${e.id}">Добави в календара</button>`:''}
  ${e.ticketUrl&&e.status!=='cancelled'?`<a href="${esc(e.ticketUrl)}"><button class="pri">Билети / резервация</button></a>`:''}</div>
  <p class="note">Демо данни · ${esc(e.source)}, проверено ${esc(e.checkedOn)}</p>`;
  show('event');
  if(mini)mini.remove();
  mini=L.map('mini').setView([e.lat,e.lng],15);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap'}).addTo(mini);
  L.marker([e.lat,e.lng]).addTo(mini);
}
function renderNotif(){
  const n=getNotes(),rem=getRem(),el=$('#v-notif');
  const perm=('Notification' in window)?Notification.permission:'unsupported';
  el.innerHTML=`<h2>Известия</h2><p>Напомняния: <b>${rem.length}</b> · Нови препоръки: <b>${getProfile()?recommend(ALL,getProfile()).length:0}</b></p>
  <div class="row"><button id="en">Включи известията</button><button id="tst">Тестово известие</button></div>
  <p class="note">${perm==='granted'?'Системните известия са разрешени.':perm==='denied'?'Отказани – показваме ги само тук.':perm==='unsupported'?'Не се поддържат тук – показваме ги само тук.':'Още не са разрешени.'}</p>
  ${n.length?n.map(x=>`<div class="card"><div><h3>${esc(x.t)}</h3><p>${esc(x.b)} · ${esc(x.at)}</p></div></div>`).join(''):'<p>Няма известия.</p>'}
  <h3>Демо за журито</h3><button id="sim" class="pri">Симулирай: денят преди събитието</button>
  <p class="note">Симулация. В реалната версия известието се изпраща от сървър.</p>`;
}
// Профил: 3 стъпки
function renderProfile(){
  const p=getProfile(),el=$('#v-profile');
  if(p&&!draft){
    el.innerHTML=`<h2>Профил${p.nick?': '+esc(p.nick):''}</h2><p>Интереси: ${p.interests.map(c=>CAT[c]).join(', ')||'—'}</p>
    <div class="row"><button id="pe">Редактирай профила</button><button id="pd" class="danger">Изтрий профила</button></div>
    <p class="note">Профилът е само в това устройство.</p>`;return;}
  draft??={nick:'',interests:[],daynight:'both',weekend:false,free:false,remind:'1d'};
  const d=draft;let h='';
  if(step===1)h=`<h2>1/3 · Как да те наричаме?</h2><input id="nick" maxlength="20" placeholder="Прякор (по желание)" value="${esc(d.nick)}">`;
  if(step===2)h=`<h2>2/3 · Интереси</h2><div class="chips">${Object.keys(CAT).map(c=>`<label><input type="checkbox" name="c" value="${c}" ${d.interests.includes(c)?'checked':''}> ${ICON[c]} ${CAT[c]}</label>`).join('')}</div>`;
  if(step===3)h=`<h2>3/3 · Предпочитания</h2>
   <label>Кога: <select id="pdn"><option value="both">Ден и нощ</option><option value="day">Ден</option><option value="night">Нощ</option></select></label>
   <label><input type="checkbox" id="pwe" ${d.weekend?'checked':''}> Само уикенди</label>
   <label><input type="checkbox" id="pfr" ${d.free?'checked':''}> Само безплатни</label>
   <label>Напомняне: <select id="prm"><option value="1d">1 ден по-рано</option><option value="2h">2 часа по-рано</option></select></label>`;
  el.innerHTML=h+`<div class="row">${step>1?'<button id="pback">Назад</button>':''}<button class="pri" id="pnext">${step<3?'Напред':'Запази'}</button><button id="pskip">Пропусни</button></div>`;
  if(step===3){$('#pdn').value=d.daynight;$('#prm').value=d.remind;}
}
function collect(){
  const d=draft;
  if(step===1)d.nick=$('#nick').value.trim();
  if(step===2)d.interests=[...document.querySelectorAll('input[name=c]:checked')].map(x=>x.value);
  if(step===3){d.daynight=$('#pdn').value;d.weekend=$('#pwe').checked;d.free=$('#pfr').checked;d.remind=$('#prm').value;}
}
// Събития от кликове
document.addEventListener('click',async ev=>{
  const t=ev.target,g=s=>t.closest(s);
  let el;
  if(el=g('[data-id]')){ev.preventDefault();return openEvent(el.dataset.id);}
  if(el=g('#nav [data-v],[data-v].pri')){draft=null;step=1;return show(el.dataset.v);}
  if(el=g('#dn [data-dn]')){F.dn=el.dataset.dn;document.querySelectorAll('#dn button').forEach(b=>b.classList.toggle('on',b===el));return render();}
  if(g('#clr')){Object.assign(F,{q:'',cat:'',per:'all',free:false});$('#q').value='';$('#cat').value='';$('#per').value='all';$('#free').checked=false;return render();}
  if(g('#back'))return show(lastView);
  if(el=g('[data-rem]')){const on=toggleRem(el.dataset.rem);el.textContent=on?'✓ Напомнянето е включено':'Напомни ми';return render();}
  if(el=g('[data-ics]')){const e=await getEventById(el.dataset.ics);return downloadICS(e,(getProfile()||{}).remind);}
  if(g('#en')){await enableNotif();return renderNotif();}
  if(g('#tst')){await notify('Тестово известие','Известията работят!');return renderNotif();}
  if(g('#sim')){
    const e=ALL.find(x=>getRem().includes(x.id)&&x.status!=='cancelled');
    if(!e)await notify('Симулация','Първо натисни „Напомни ми“ на някое събитие.');
    else await notify('Симулация: утре е '+e.title,fmt(e.start)+', '+e.time+' · '+e.venue);
    return renderNotif();
  }
  if(g('#pe')){draft=JSON.parse(JSON.stringify(getProfile()));step=1;return renderProfile();}
  if(g('#pd')){clearProfile();draft=null;return renderProfile();}
  if(g('#pback')){collect();step--;return renderProfile();}
  if(g('#pnext')){collect();if(step<3){step++;return renderProfile();}
    saveProfile(draft);draft=null;step=1;return show('foryou');}
  if(g('#pskip')){draft=null;step=1;return show('list');}
});
['q','cat','per','free'].forEach(id=>$('#'+id).addEventListener('input',e=>{
  F[id]=id==='free'?e.target.checked:e.target.value;render();}));
(async()=>{
  $('#cat').innerHTML='<option value="">Всички категории</option>'+Object.entries(CAT).map(([k,v])=>`<option value="${k}">${v}</option>`).join('');
  try{ALL=await getEvents();}catch{$('#v-list').innerHTML='<p>Не мога да заредя събитията. Отвори сайта през Live Server или GitHub Pages, не като файл.</p>';return;}
  regSW();
  if(!getProfile()&&!localStorage.getItem('vnd_seen')){localStorage.setItem('vnd_seen','1');return show('profile');}
  show('list');
})();
