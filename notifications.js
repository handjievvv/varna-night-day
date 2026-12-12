const NK='vnd_notes',RK='vnd_rem';
const jget=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const jset=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const getNotes=()=>jget(NK,[]);
const getRem=()=>jget(RK,[]);
function addNote(t,b){const n=getNotes();n.unshift({t,b,at:new Date().toLocaleString('bg-BG')});jset(NK,n.slice(0,30));}
function toggleRem(id){let r=getRem();r=r.includes(id)?r.filter(x=>x!==id):[...r,id];jset(RK,r);return r.includes(id);}
async function regSW(){if('serviceWorker' in navigator){try{return await navigator.serviceWorker.register('sw.js');}catch{}}}
async function enableNotif(){if(!('Notification' in window))return 'unsupported';try{return await Notification.requestPermission();}catch{return 'denied'}}
// Винаги записва в приложението; системно известие само ако е разрешено
async function notify(t,b){
  addNote(t,b);
  try{
    if('Notification' in window&&Notification.permission==='granted'){
      // getRegistration не чака вечно, ако няма service worker (ready чака)
      const reg=navigator.serviceWorker&&await navigator.serviceWorker.getRegistration();
      if(reg)await reg.showNotification(t,{body:b});else new Notification(t,{body:b});
    }
  }catch{}
}
function buildICS(e,remind){
  const p=n=>String(n).padStart(2,'0');
  const f=d=>`${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}T${p(d.getHours())}${p(d.getMinutes())}00`;
  const end=new Date(e.start.getTime()+2*3600e3);
  const stamp=new Date().toISOString().replace(/[-:]|\.\d+/g,'');
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Varna Day and Night//BG','BEGIN:VEVENT',
   `UID:${e.id}@varna-night-day`,`DTSTAMP:${stamp}`,
   `DTSTART;TZID=Europe/Sofia:${f(e.start)}`,`DTEND;TZID=Europe/Sofia:${f(end)}`,
   `SUMMARY:${e.title}`,`LOCATION:${e.venue}`,
   'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Напомняне',`TRIGGER:${remind==='2h'?'-PT2H':'-P1D'}`,'END:VALARM',
   'END:VEVENT','END:VCALENDAR'].join('\r\n');
}
function downloadICS(e,remind){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([buildICS(e,remind)],{type:'text/calendar'}));
  a.download=e.id+'.ics';document.body.appendChild(a);a.click();a.remove();
}
