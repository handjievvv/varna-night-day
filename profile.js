const PKEY='vnd_profile';
function getProfile(){try{return JSON.parse(localStorage.getItem(PKEY))}catch{return null}}
function saveProfile(p){try{localStorage.setItem(PKEY,JSON.stringify(p))}catch{}}
function clearProfile(){try{localStorage.removeItem(PKEY)}catch{}}
// Точки: категория +3, ден/нощ +1, уикенд +1, безплатно +1
function scoreEvent(e,p){
  let s=0;const why=[];
  if(p.interests.includes(e.category)){s+=3;why.push('харесваш '+CAT[e.category].toLowerCase());}
  if((p.daynight==='day'&&!e.night)||(p.daynight==='night'&&e.night)){s+=1;why.push(e.night?'предпочиташ вечер':'предпочиташ ден');}
  const wd=e.start.getDay();
  if(p.weekend&&(wd===0||wd===6)){s+=1;why.push('е в уикенда');}
  if(p.free&&e.isFree){s+=1;why.push('е безплатно');}
  return {s,why:why.join(', ')};
}
function recommend(events,p){
  return events.filter(e=>e.status!=='cancelled')
    .map(e=>({e,...scoreEvent(e,p)})).filter(x=>x.s>=3)
    .sort((a,b)=>b.s-a.s||a.e.start-b.e.start);
}
