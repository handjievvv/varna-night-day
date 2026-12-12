const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ST={confirmed:'Потвърдено',changed:'Променено',cancelled:'Отменено'};
const F={q:'',cat:'',per:'all',free:false,dn:'all'};
let ALL=[],map=null,layer=null,mini=null,view='home',step=1,draft=null,lastView='home',evTone='day';
const fmt=d=>d.toLocaleDateString('bg-BG',{weekday:'short',day:'numeric',month:'long'});
const fmtDay=d=>d.toLocaleDateString('bg-BG',{day:'numeric',month:'long'});

function filtered(){
  const q=F.q.toLowerCase();
  return ALL.filter(e=>{
    if(q&&!(e.title+' '+e.description+' '+e.venue).toLowerCase().includes(q))return false;
    if(F.cat&&e.category!==F.cat)return false;
    if(F.free&&!e.isFree)return false;
    if(view==='day'&&e.night)return false;
    if(view==='night'&&!e.night)return false;
    if(F.per==='today'&&e.daysFromToday!==0)return false;
    if(F.per==='week'&&e.daysFromToday>7)return false;
    if(F.per==='weekend'&&!e.end&&![0,6].includes(e.start.getDay()))return false;
    return true;
  });
}
const when=e=>e.end?'Всеки ден до '+fmtDay(e.end):(e.daysFromToday===0?'Днес':e.daysFromToday===1?'Утре':fmt(e.start))+', '+e.time;
const isDemo=()=>ALL.some(e=>e.demo);
const ticketLabel=e=>e.demo?'Билети / резервация':/eventim\./.test(e.ticketUrl)?'Билети в Eventim':/fccvarna\./.test(e.ticketUrl)?'Билети във ФКЦ':e.isFree?'Повече информация':'Билети и информация';
const dataNote=()=>isDemo()?'Демо: примерни събития':'Събития от официалния календар на Община Варна (visit.varna.bg). Снимките са илюстрации.';
const seasonLine=()=>{const m=new Date().getMonth();return m<2||m===11?'❄ Зима във Варна':m<5?'🌱 Пролет във Варна':m<8?'☀ Лято във Варна':'🍂 Есен във Варна';};
function card(e,why){
  return `<article class="card" data-id="${e.id}"><img src="${esc(e.photo)}" alt="" loading="lazy">
  <p class="when">${when(e)} · ${CAT[e.category]}${e.isFree?' · Безплатно':''}</p><h3>${esc(e.title)}</h3><p class="ven">${esc(e.venue)}</p>
  ${e.status!=='confirmed'?`<p class="st">${ST[e.status]}</p>`:''}${why?`<p class="why">Защото ${esc(why)}</p>`:''}</article>`;
}
function show(v){
  view=v;
  const id=(v==='day'||v==='night')?'list':v;
  ['home','list','foryou','map','notif','profile','event'].forEach(x=>$('#v-'+x).hidden=x!==id);
  $('#filters').hidden=!(v==='day'||v==='night'||v==='map');
  document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));
  if(v!=='event')lastView=v;
  render();window.scrollTo(0,0);
}
function render(){
  document.body.classList.toggle('night',view==='night'||(view==='event'&&evTone==='night'));
  $('#badge').textContent=getRem().length||'';
  $('#badge').hidden=!getRem().length;
  const T={day:'През деня',night:'След залез',map:'Карта'};
  $('#phead').innerHTML=T[view]?`<p class="dt">${new Date().toLocaleDateString('bg-BG',{weekday:'long',day:'numeric',month:'long'})} · Варна</p><h1 class="pt">${T[view]}</h1><p class="se">${seasonLine()}</p>`:'';
  if(view==='home')renderHome();
  if(view==='day'||view==='night'){
    const l=filtered();
    $('#v-list').innerHTML=l.length?l.map(e=>card(e)).join(''):'<p>Няма такива събития</p><button id="clr">Изчисти филтрите</button>';
  }
  if(view==='foryou')renderForYou();
  if(view==='map')renderMap();
  if(view==='notif')renderNotif();
  if(view==='profile')renderProfile();
}
function renderHome(){
  const nx=n=>ALL.find(e=>e.night===n&&e.status!=='cancelled')||ALL[0];
  const tile=(k,t,n)=>{const e=nx(n);return `<a class="tile" href="#" data-go="${k}"><img src="${esc(e.photo)}" alt=""><h2>${t}</h2><p>${esc(e.title)}</p><p class="mut">${when(e)}</p></a>`;};
  $('#v-home').innerHTML=`<img class="logo" src="img/logo.png" alt="Varna Day and Night"><p class="tag">Култура, театър, опера, концерти и нощен живот</p><p class="se">${seasonLine()}</p>
  <div class="tiles">${tile('day','През деня',false)}${tile('night','След залез',true)}</div>
  <div class="row"><button class="pri" data-v="profile">Създай профил за препоръки</button></div><p class="note" style="text-align:center">${dataNote()}</p>`;
}
function renderForYou(){
  const p=getProfile(),el=$('#v-foryou');
  if(!p){el.innerHTML='<p>Избери интереси и ще подредим събитията за теб.</p><button class="pri" data-v="profile">Създай профил</button>';return;}
  const r=recommend(ALL,p);
  el.innerHTML='<h1 class="pt">За теб</h1>'+(r.length?r.map(x=>card(x.e,x.why)).join(''):'<p>Няма предложения. Опитай с повече интереси.</p>');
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
  evTone=e.night?'night':'day';
  const dir=`https://www.openstreetmap.org/?mlat=${e.lat}&mlon=${e.lng}#map=17/${e.lat}/${e.lng}`;
  $('#v-event').innerHTML=`<div class="eh"><img src="${esc(e.photo)}" alt="${esc(e.title)}"><button id="back" class="fab" aria-label="Назад">←</button></div>
  <div class="eb"><p class="when">${when(e)} · ${CAT[e.category]}</p><h1>${esc(e.title)}</h1>
  <p class="v1">${ICON[e.category]} ${esc(e.venue)}</p>${e.status!=='confirmed'?`<p class="st">${ST[e.status]}</p>`:`<p class="ven">✓ ${ST[e.status]}</p>`}<p class="ab">${esc(e.description)}</p><div id="mini"></div>
  <a class="bigbtn" href="${dir}" target="_blank" rel="noopener">Напътствия</a>
  <div class="row">${e.status!=='cancelled'&&!e.end?`<button data-rem="${e.id}">${rem?'✓ В календара ти':'🔔 Напомни ми'}</button>`:''}
  ${e.ticketUrl&&e.status!=='cancelled'?`<a class="btn pri" href="${esc(e.ticketUrl)}" target="_blank" rel="noopener">${ticketLabel(e)}</a>`:''}</div>
  ${e.status!=='cancelled'&&!e.end?`<p class="note">Напомнянето отива в календара на телефона: ${(p&&p.remind==='2h')?'2 часа':'1 ден'} по-рано.</p>`:''}
  <p class="note">${e.demo?'Демо данни':`Източник: ${e.sourceUrl?`<a href="${esc(e.sourceUrl)}" target="_blank" rel="noopener">${esc(e.source)}</a>`:esc(e.source)}, проверено ${esc(e.checkedOn.split('-').reverse().join('.'))} · Снимката е илюстрация`}</p></div>`;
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
   <label><input type="checkbox" id="pwe" ${d.weekend?'checked':''}> Предпочитам уикенди</label>
   <label><input type="checkbox" id="pfr" ${d.free?'checked':''}> Предпочитам безплатни</label>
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
  if(el=g('[data-go]')){ev.preventDefault();return show(el.dataset.go);}
  if(el=g('[data-v]')){draft=null;step=1;return show(el.dataset.v);}
  if(g('#clr')){Object.assign(F,{q:'',cat:'',per:'all',free:false});$('#q').value='';$('#cat').value='';$('#per').value='all';$('#free').checked=false;return render();}
  if(g('#back'))return show(lastView);
  if(el=g('[data-rem]')){const id=el.dataset.rem,on=toggleRem(id);el.textContent=on?'✓ В календара ти':'🔔 Напомни ми';
    if(on)downloadICS(await getEventById(id),(getProfile()||{}).remind);return render();}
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
  if(g('#pskip')){draft=null;step=1;return show('day');}
});
['q','cat','per','free'].forEach(id=>$('#'+id).addEventListener('input',e=>{
  F[id]=id==='free'?e.target.checked:e.target.value;render();}));
(async()=>{
  $('#cat').innerHTML='<option value="">Всички категории</option>'+Object.entries(CAT).map(([k,v])=>`<option value="${k}">${v}</option>`).join('');
  try{ALL=await getEvents();}catch{$('#v-list').innerHTML='<p>Не мога да заредя събитията. Отвори сайта през Live Server или GitHub Pages, не като файл.</p>';return;}
  $('.demo').textContent=isDemo()?'Демо: примерни събития':'Бета версия';
  regSW();
  show('home');
})();
