"use strict";
/* The link carries the key after the # sign. Browsers never send that part to the server, and without it data.json can't be read. */
{
const SITE="https://www.23interiors.co.za";
const app=document.getElementById("app"),shown=new Set;
let D=null,raw="",problem="Loading",key="",locked=false;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const day=s=>new Date(s+"T12:00:00");
const today=()=>{const d=new Date;return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
const diff=(a,b)=>Math.round((day(b)-day(a))/864e5);
const fmt=s=>s?day(s).toLocaleDateString("en-ZA",{weekday:"short",day:"numeric",month:"short"}):"";
const plural=(n,w)=>n+" "+w+(n===1?"":"s");
const num=n=>"#"+String(n).padStart(3,"0");
const logo=()=>`<img class="logo" src="${SITE}/logo.webp" alt="23 Interiors by Warwick" width="89" height="62"><span class="wordmark" hidden>23 Interiors</span>`;
function pictures(){for(const i of app.querySelectorAll("img.logo,.hero img"))i.onerror=()=>{if(i.nextElementSibling)i.nextElementSibling.hidden=false;i.remove()}}

/* ---------- the link: #key/p/Name ---------- */
const parts=()=>{const h=location.hash.slice(1),i=h.indexOf("/");return i<0?[h,""]:[h.slice(0,i),h.slice(i)]};
const to=p=>"#"+key+p;
const b64=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
async function open(buf,aad){
 const k=await crypto.subtle.importKey("raw",b64(key),"AES-GCM",false,["decrypt"]);
 return crypto.subtle.decrypt({name:"AES-GCM",iv:buf.slice(0,12),additionalData:new TextEncoder().encode(aad)},k,buf.slice(12));
}

/* ---------- jobs ---------- */
const all=()=>Object.entries(D.tickets||{}).map(([id,t])=>({...t,id}));
const due=t=>t.designDue||t.endDate||t.installDate||"";
/* earliest date first, so anything late is on top. A strict deadline wins a tie, paused work goes last. */
const rank=(a,b)=>!!a.pause-!!b.pause||(due(a)||"9999").localeCompare(due(b)||"9999")||!!b.strict-!!a.strict||a.no-b.no;
const mine=n=>all().filter(t=>t.designer===n);
const working=l=>l.filter(t=>t.stage==="design").sort(rank);
const installs=n=>all().filter(t=>t.installers.includes(n)&&t.installDate&&t.stage!=="hold").sort((a,b)=>a.installDate.localeCompare(b.installDate)||a.no-b.no);
function when(d,w){if(!d)return["No date yet","soon"];const n=diff(today(),d);return n<0?[`${w} ${fmt(d)}, ${plural(-n,"day")} late`,"late"]:n===0?[w+" today","late"]:n===1?[w+" tomorrow","soon"]:[`${w} ${fmt(d)}`,n<=5?"soon":""]}
const dueTag=t=>when(due(t),t.designDue?"Due":t.endDate?"Needed":"Installing");
const STAGE={brief:["Not approved yet",""],goahead:["Not approved yet",""],design:["In design",""],print:["Printing",""],install:["Printed","good"],hold:["On hold","soon"]};
const tag=x=>`<span class="tag ${x[1]}">${esc(x[0])}</span>`;
function part(t){
 if(t.pause)return"Stop for now. Still needs "+t.pause;
 const s=t.walls.filter(x=>!x.setupOk).length,a=t.walls.filter(x=>!x.artOk).length;
 if(t.stage==="design")return"Client still to approve: "+[s&&"set-ups for "+plural(s,"wall"),a&&"artwork for "+plural(a,"wall")].filter(Boolean).join(", ");
 if(t.stage==="hold")return"On hold. Don't work on this for now";
 if(t.stage==="brief"||t.stage==="goahead")return"Don't start yet. Waiting for Austin's go-ahead";
 return t.stage==="print"?"Approved by the client and at print":t.supply?"Printed, to be sent or collected":"Printed, ready to install";
}
const size=t=>{const n=t.walls.reduce((s,x)=>s+(+x.m2||0),0);return(n?n+" m², ":"")+plural(t.walls.length,"wall")};
const stopped=t=>!!t.pause||["brief","goahead","hold"].includes(t.stage);
function jobs(l,o={}){
 if(!l.length)return`<p class="none">${o.none}</p>`;
 return`<ol class="jobs ${o.n?"":"plain"}">${l.map((t,i)=>{const w=o.inst?when(t.installDate,"Installing"):t.pause?["Paused","late"]:t.stage==="design"?dueTag(t):STAGE[t.stage]||["",""],on=shown.has(t.id);
  return`<li><button data-job="${t.id}" aria-expanded="${on}" ${on?`aria-controls="d-${t.id}"`:""} class="${o.n&&!i?"first":""}">${o.n?`<span class="n">${i+1}</span>`:""}<span class="w"><span class="c">${esc(t.client)}</span><span class="${t.pause?"stop":"quiet"}">${esc(o.inst?t.area||"Address in the artwork group":part(t))}</span></span><span class="r">${tag(w)}${t.strict?` ${tag(["Strict deadline","strict"])}`:""}<span class="id">${num(t.no)}, ${size(t)}</span></span><span class="x" aria-hidden="true"></span></button>${on?job(t):""}</li>`}).join("")}</ol>`;
}
const sec=(h,b)=>`<section><h2>${h}</h2>${b}</section>`;
const known=()=>[...(D.page.designers||[]),...(D.page.installers||[])];
function home(){
 const p=D.page,row=(x,s)=>`<li><button data-to="/p/${encodeURIComponent(x)}"><b>${esc(x)}</b><span>${s}</span></button></li>`;
 return`<div class="top hero"><img src="${SITE}/uploads/2026/07/escape.webp" alt=""><h1>Who's working?</h1><p>Choose your name to see your jobs, most urgent first.</p></div>
 <div class="cols">${sec("Design",`<ul class="names">${(p.designers||[]).map(x=>{const n=working(mine(x)).length;return row(x,n?plural(n,"job"):"Nothing to start")}).join("")}</ul>`)}
 ${sec("Installs",`<ul class="names">${(p.installers||[]).map(x=>{const n=installs(x).length;return row(x,n?plural(n,"install"):"None booked")}).join("")}</ul>`)}</div>
 <div><button class="btn line" data-to="/all">See all ${plural(all().length,"job")}</button></div>`;
}
const hint='<p class="quiet">Tap a job to open or close it.</p>';
function person(n){
 const m=mine(n),i=installs(n),des=(D.page.designers||[]).includes(n)||m.length,no=m.filter(t=>["brief","goahead","hold"].includes(t.stage)).sort(rank),fin=m.filter(t=>["print","install"].includes(t.stage)).sort(rank);
 return`<div class="top"><button class="link" data-to="/names">Not ${esc(n)}?</button><h1>${esc(n)}</h1>${m.length||i.length?hint:""}</div>
 ${des?sec("Work on these, from the top",jobs(working(m),{n:1,none:"Nothing is approved for you to start right now."})):""}
 ${i.length||!des?sec("Your installs",jobs(i,{inst:1,none:"No installs booked for you yet."})):""}
 ${no.length?sec("Coming up, don't start yet",jobs(no)):""}${fin.length?sec("Your part is done",jobs(fin)):""}`;
}
function everyone(){
 const g=[["In design",["design"]],["At print",["print"]],["Printed",["install"]],["Not approved yet",["brief","goahead"]],["On hold",["hold"]]];
 return`<div class="top"><button class="link" data-to="/names">Back to names</button><h1>All jobs</h1>${hint}</div>${g.map(([h,k])=>{const l=all().filter(t=>k.includes(t.stage)).sort(rank);return l.length?sec(h,jobs(l)):""}).join("")||'<p class="none">No open jobs.</p>'}`;
}
function job(t){
 const rooms=new Map;for(const w of t.walls){const k=w.room||"Room not named";rooms.has(k)||rooms.set(k,[]);rooms.get(k).push(w)}
  const wall=(w,i)=>{return`<div class="wall"><h4>${esc(w.wall||"Wall "+(i+1))}</h4>
  ${w.m2?`<p class="dim">${w.w} x ${w.h} <small>mm, width x height (${w.m2} m²)</small></p>`:`<p class="dim unset">Not measured yet</p>`}
  <p class="art"><span>Artwork:</span> ${esc(w.art||"not chosen yet")}</p>
  <ul class="oks"><li class="${w.setupOk?"yes":"no"}">${w.setupOk?"Set-up approved":"Set-up not approved"}</li><li class="${w.artOk?"yes":"no"}">${w.artOk?"Artwork approved":"Artwork not approved"}</li></ul>
  <p class="quiet small">${w.photoOk?"The wall photo is in the WhatsApp artwork group.":"No good photo of this wall yet."}</p></div>`};
 const facts=[["Ticket",num(t.no)],["Designer",t.designer||"Not chosen yet"],t.designDue&&["Design due",fmt(t.designDue)],t.endDate&&["Client needs it by",fmt(t.endDate)],t.installDate&&[t.supply?"Going out":"Install",fmt(t.installDate)+(t.supply||t.dateOk?"":", client still to confirm")+(t.hours?`, about ${t.hours} hours`:"")],t.area&&["Area",t.area],["Size",size(t)],t.sample&&["Sample",t.sample],t.particular&&["Colour","The client is particular about colour. Match the approved sample, not the screen."],t.source==="ai"&&["Artwork","The client supplied an AI image. Check the quality at wall size."],t.source==="client"&&["Artwork","The client supplied their own image. Check the quality at wall size."]].filter(Boolean);
 return`<div class="more" id="d-${t.id}">${stopped(t)?`<p class="say late">${esc(part(t))}.</p>`:""}${t.area?`<p class="where">${esc(t.area)}</p>`:""}
 <div class="job"><div class="rooms">${rooms.size?[...rooms].map(([k,ws])=>`<section><h3 class="h">${esc(k)}</h3>${ws.map(wall).join("")}</section>`).join(""):'<p class="none">No walls added yet.</p>'}</div>
 <section class="side"><h3 class="h">Job details</h3><dl class="facts">${facts.map(([a,b])=>`<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join("")}</dl></section></div><div><button class="btn line" data-shut="${t.id}">Close ${esc(t.client)}</button></div></div>`;
}

function paint(){
 let[,h]=parts(),b;
 if(!D)b=`<div class="top"><h1>${locked?"This link isn't complete":"23 Interiors team"}</h1><p class="quiet">${esc(problem)}</p></div>`;
 else{
  if(!h||h==="/"){let n="";try{n=localStorage.getItem("name23")||""}catch{}if(known().includes(n))h="/p/"+encodeURIComponent(n)}
  if(h.startsWith("/p/")){let n="";try{n=decodeURIComponent(h.slice(3))}catch{}if(known().includes(n)){try{localStorage.setItem("name23",n)}catch{}b=person(n)}else b=home()}
  else b=h==="/all"?everyone():home();
 }
 const at=D&&new Date(D.at),when=at&&!isNaN(at)?`Updated ${at.toLocaleDateString("en-ZA",{weekday:"short",day:"numeric",month:"short"})}, ${at.toLocaleTimeString("en-ZA",{hour:"2-digit",minute:"2-digit"})}`:"";
 app.innerHTML=`<header class="bar"><div><a href="${esc(to("/names"))}" class="home" aria-label="23 Interiors team, all names">${logo()}</a><p class="quiet small" id="when">${when}</p></div></header><main>${b}</main>`;pictures();
}
async function refresh(){
 const h=parts()[0];if(/^[A-Za-z0-9_-]{43}$/.test(h)){key=h;try{localStorage.setItem("key23",h)}catch{}}
 else{try{key=localStorage.getItem("key23")||""}catch{}if(/^[A-Za-z0-9_-]{43}$/.test(key))history.replaceState(null,"",to(parts()[1]||(location.hash.startsWith("#/")?location.hash.slice(1):"")));else key=""}
 try{
  const r=await fetch("data.json?"+Date.now(),{cache:"no-store"});if(!r.ok)throw new Error("offline");const t=await r.text();if(t===raw&&D)return;
  const j=JSON.parse(t);let d;
  if(j.empty){problem="No jobs have been added yet.";D=null;paint();return}
  if(!key){locked=true;problem="Ask Austin to send you the full team link again.";D=null;paint();return}
  try{d=JSON.parse(new TextDecoder().decode(await open(b64(j.box),"jobs")))}catch{locked=true;problem="This link is old or cut short. Ask Austin to send you the latest team link.";D=null;paint();return}
  const f=document.activeElement?.dataset,g=f&&(f.job?["job",f.job]:f.to?["to",f.to]:null),y=scrollY;
  raw=t;D=d;locked=false;paint();scrollTo(0,y);if(g)[...app.querySelectorAll("[data-"+g[0]+"]")].find(x=>x.dataset[g[0]]===g[1])?.focus({preventScroll:true});
 }catch(e){console.warn(e);if(!D){problem="The page can't load right now. Check your internet and refresh.";paint()}}
}
addEventListener("hashchange",()=>{const k=parts()[0];if(k&&k!==key){D=null;raw="";refresh();return}shown.clear();paint();scrollTo(0,0);const h=app.querySelector("h1");if(h){h.tabIndex=-1;h.focus({preventScroll:true})}});
document.addEventListener("visibilitychange",()=>{if(!document.hidden)refresh()});
setInterval(()=>{if(!document.hidden)refresh()},120000);
addEventListener("click",e=>{
 const b=e.target.closest("button");if(!b)return;const d=b.dataset;
 if(d.to){location.hash=to(d.to);return}
 const id=d.job||d.shut;if(!id)return;shown.has(id)?shown.delete(id):shown.add(id);
 paint();const n=app.querySelector(`[data-job="${CSS.escape(id)}"]`);n?.focus({preventScroll:true});if(d.shut)n?.scrollIntoView({block:"nearest"});
});
paint();refresh();
}
