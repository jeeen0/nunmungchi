const P={화천평화:[38.13,127.85],화천읍축제장:[38.1062,127.706],인제:[38.06,128.17],인제빙어:[37.999,128.113],양구:[38.10,127.99],양구방산:[38.21,127.95],대관령:[37.677,128.718],휘닉스:[37.582,128.323],서울:[37.5714,126.9658],춘천:[37.90,127.74],태백:[37.17,128.99],홍천:[37.68,127.88],수원:[37.27,126.99],속초:[38.25,128.56]};
const M=['best_match','ecmwf_ifs025','ecmwf_ifs','gfs_seamless','icon_seamless','jma_seamless','kma_seamless','cma_grapes_global','ukmo_seamless','meteofrance_seamless','gem_seamless'];
const n=Object.keys(P),v=Object.values(P);
for(const m of M){const u=new URL('https://api.open-meteo.com/v1/forecast');
 u.search=new URLSearchParams({latitude:v.map(x=>x[0]).join(),longitude:v.map(x=>x[1]).join(),hourly:'snow_depth,snowfall,temperature_2m',timezone:'Asia/Seoul',past_days:'5',forecast_days:'5',models:m});
 const r=await fetch(u);const j=await r.json();if(!r.ok){console.log('@@',m,JSON.stringify(j).slice(0,200));continue}
 j.forEach((x,i)=>{const t=x.hourly.time,d=x.hourly.snow_depth??[],s=x.hourly.snowfall??[];const at=k=>{const a=d[t.indexOf(k)];return a==null?'-':Math.round(a*1000)/10};
 const sum=(a,b)=>{let z=0,c=0;t.forEach((q,k)=>{if(q>a&&q<=b&&s[k]!=null){z+=s[k];c++}});return c?Math.round(z*10)/10:'-'};
 console.log('@@',m,n[i],Math.round(x.elevation),'depth 26/28-05/28-12/29-10/31',['2026-12-26T12:00','2026-12-28T05:00','2026-12-28T12:00','2026-12-29T10:00','2026-12-31T12:00'].map(at).join(' '),'| fall 27-12→28-05',sum('2026-12-27T12:00','2026-12-28T05:00'),'24~29',sum('2026-12-24T00:00','2026-12-29T10:00'),'29~1',sum('2026-12-29T10:00','2027-01-01T23:00'))});}
