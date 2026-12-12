// Единственото място, което чете данните. Смени този файл, когато има реални източници.
const CAT={theatre:'Театър',opera_ballet:'Опера и балет',concert:'Концерт',festival:'Фестивал',exhibition:'Изложба',sport:'Спорт',public:'Обществено',outdoor:'На открито',other:'Друго'};
const ICON={theatre:'🎭',opera_ballet:'🩰',concert:'🎸',festival:'🎪',exhibition:'🖼️',sport:'🏃',public:'🤝',outdoor:'🌲',other:'✨'};
let _cache=null;
const DAY=864e5;
const ymd=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d);};
async function getEvents(){
  if(!_cache){
    const list=await (await fetch('data/events.json')).json();
    const now=new Date(),t0=new Date(now);t0.setHours(0,0,0,0);
    _cache=list.map(e=>{
      // Дата: "date": "2026-12-20" (истинско събитие) или "daysFromToday" (демо)
      let d=e.date?ymd(e.date):new Date(t0.getTime()+e.daysFromToday*DAY);
      let end=null;
      // Събитие за много дни (базар, изложба): "until": "2027-01-03"
      if(e.until){end=ymd(e.until);end.setHours(23,59);if(d<t0)d=new Date(t0);}
      const [h,m]=(e.time||'10:00').split(':').map(Number);d.setHours(h,m);
      return {...e,start:d,end,night:h>=18,daysFromToday:Math.round((new Date(d).setHours(0,0,0,0)-t0)/DAY),demo:e.source==='Демо данни'};
    })
    // Минали събития не се показват
    .filter(e=>e.end?now<=e.end:e.start>now)
    .sort((a,b)=>a.start-b.start);
  }
  return _cache;
}
async function getEventById(id){return (await getEvents()).find(e=>e.id===id);}
