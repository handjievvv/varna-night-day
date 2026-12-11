// Единственото място, което чете данните. Смени този файл, когато има реални източници.
const CAT={theatre:'Театър',opera_ballet:'Опера и балет',concert:'Концерт',festival:'Фестивал',exhibition:'Изложба',sport:'Спорт',public:'Обществено',outdoor:'На открито',other:'Друго'};
const ICON={theatre:'🎭',opera_ballet:'🩰',concert:'🎸',festival:'🎪',exhibition:'🖼️',sport:'🏃',public:'🤝',outdoor:'🌲',other:'✨'};
let _cache=null;
async function getEvents(){
  if(!_cache){
    const list=await (await fetch('data/events.json')).json();
    _cache=list.map(e=>{
      const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()+e.daysFromToday);
      const [h,m]=e.time.split(':').map(Number);d.setHours(h,m);
      return {...e,start:d,night:h>=18};
    }).sort((a,b)=>a.start-b.start);
  }
  return _cache;
}
async function getEventById(id){return (await getEvents()).find(e=>e.id===id);}
