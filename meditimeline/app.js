const G={ // name:[aliases,low,high,unit,meaning]
"Hemoglobin":["h(?:a)?emoglobin",12,17.5,"g/dL","Protein in red blood cells that carries oxygen. Low levels can mean anaemia."],
"HbA1c":["hba1c|glycated h(?:a)?emoglobin",4,5.6,"%","Average blood sugar over about three months."],
"Fasting glucose":["fasting (?:blood )?(?:glucose|sugar)",70,99,"mg/dL","Blood sugar after not eating overnight."],
"Total cholesterol":["total cholesterol",0,200,"mg/dL","All cholesterol in the blood."],
"LDL":["ldl(?: cholesterol)?",0,100,"mg/dL","Cholesterol that can build up in arteries."],
"HDL":["hdl(?: cholesterol)?",40,90,"mg/dL","Cholesterol that helps clear other cholesterol."],
"Triglycerides":["triglycerides",0,150,"mg/dL","A type of fat in the blood."],
"Creatinine":["creatinine",0.6,1.3,"mg/dL","Waste filtered by the kidneys; a clue to kidney function."],
"TSH":["tsh|thyroid stimulating hormone",0.4,4,"mIU/L","Signal that tells the thyroid how hard to work."],
"Vitamin D":["vitamin d",30,100,"ng/mL","Helps the body absorb calcium."]};
const $=s=>document.querySelector(s),say=t=>$("#msg").textContent=t,KEY="meditimeline";
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
let db={reports:[],appts:[]},key,salt,tab="Timeline",draft;
const load=()=>{try{return JSON.parse(localStorage.getItem(KEY))}catch(e){return null}};
const b64=a=>{let s="";new Uint8Array(a).forEach(x=>s+=String.fromCharCode(x));return btoa(s)},un=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function derive(p){const m=await crypto.subtle.importKey("raw",new TextEncoder().encode(p),"PBKDF2",false,["deriveKey"]);
return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:250000,hash:"SHA-256"},m,{name:"AES-GCM",length:256},false,["encrypt","decrypt"])}
async function save(){const iv=crypto.getRandomValues(new Uint8Array(12));
const d=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,new TextEncoder().encode(JSON.stringify(db)));
try{localStorage.setItem(KEY,JSON.stringify({salt:b64(salt),iv:b64(iv),d:b64(d)}))}catch(e){say("This browser blocked saving. Records will be lost when you close the page.")}}
function lock(){const s=load();
$("#app").innerHTML=`<form class="box" id="f"><h2>${s?"Unlock your records":"Create a passphrase"}</h2><p>Records are encrypted and stay in this browser. A forgotten passphrase can’t be recovered.</p><label>Passphrase <input id="p" type="password" minlength="8" required></label><button class="go">${s?"Unlock":"Create"}</button></form>`;
$("#f").onsubmit=async e=>{e.preventDefault();try{salt=s?un(s.salt):crypto.getRandomValues(new Uint8Array(16));key=await derive($("#p").value);
if(s)db=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:un(s.iv)},key,un(s.d))));else await save();say("");render()}catch(x){say("Couldn’t unlock. Check the passphrase and try again.")}}}
const iso=d=>new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10);
function findDate(t){let m=t.match(/\b(\d{4})-(\d\d)-(\d\d)\b/);if(m)return m[0];
m=t.match(/\b(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})\b/);if(m)return `${m[3]}-${m[2].padStart(2,"0")}-${m[1].padStart(2,"0")}`;
m=t.match(/\b\d{1,2}[ -][A-Za-z]{3,9}[ ,-]+\d{4}\b/);const d=m&&new Date(m[0].replace(/-/g," "));return d&&!isNaN(d)?iso(d):""}
function parse(t){return Object.entries(G).map(([n,g])=>{const m=t.match(new RegExp("\\b(?:"+g[0]+")\\b(?:\\s*\\([^)]*\\))?[^0-9\\n]{0,30}(\\d+(?:\\.\\d+)?)","i"));return m?n+": "+m[1]:null}).filter(Boolean).join("\n")}
async function readPdf(file){say("Reading PDF…");try{const pdf=await pdfjsLib.getDocument({data:await file.arrayBuffer()}).promise;let t="";
for(let i=1;i<=pdf.numPages;i++){const c=await(await pdf.getPage(i)).getTextContent();t+=c.items.map(x=>x.str+(x.hasEOL?"\n":" ")).join("")+"\n"}
if(!t.trim())return say("This PDF is a scan with no text. Type the values in by hand.");
draft={title:file.name.replace(/\.pdf$/i,""),date:findDate(t),vals:parse(t)};say("Check the date and values against the report before saving.");render()}catch(e){say("Couldn’t read that file. Try an unprotected PDF.")}}
const values=r=>Object.fromEntries(r.vals.split("\n").map(l=>l.split(":")).filter(a=>G[a[0]]&&!isNaN(parseFloat(a[1]))).map(a=>[a[0],parseFloat(a[1])]));
const out=(n,v)=>v<G[n][1]||v>G[n][2];
const chip=(n,v)=>`<details class="chip ${out(n,v)?"flag":""}"><summary>${n}: ${v} ${G[n][3]}${out(n,v)?(v<G[n][1]?" (low)":" (high)"):""}</summary>${G[n][4]} Typical: ${G[n][1]}–${G[n][2]}.</details>`;
const sorted=()=>[...db.reports].sort((a,b)=>b.date.localeCompare(a.date));
const V={
Timeline(){return `<div class="box"><label>Add a PDF report <input type="file" id="pdf" accept="application/pdf"></label><button id="manual">Type a report</button> <button id="sample">Load sample reports</button></div>`+
(draft?`<form class="box" id="df"><label>Title <input name="title" required value="${esc(draft.title)}"></label><label>Report date <input type="date" name="date" required value="${draft.date}"></label><label>Values, one per line, such as “HbA1c: 6.1”<textarea name="vals">${esc(draft.vals)}</textarea></label><small>Recognized: ${Object.keys(G).join(", ")}. Other lines are kept as notes.</small><br><button class="go">Save report</button></form>`:"")+
(db.reports.length?`<div class="tl">${sorted().map(r=>`<article class="box ev"><h3>${esc(r.title)}</h3><small>${r.date}</small><div>${Object.entries(values(r)).map(a=>chip(...a)).join("")}</div><p>${esc(r.vals.split("\n").filter(l=>!G[l.split(":")[0]]).join("; "))}</p><button data-del="${r.id}">Delete</button></article>`).join("")}</div>`:"<p>Add your first report to start the timeline.</p>")},
Compare(){const s=sorted();if(s.length<2)return "<p>Save at least two reports to compare them.</p>";
const o=sel=>s.map((r,i)=>`<option value="${i}" ${i==sel?"selected":""}>${r.date} ${esc(r.title)}</option>`).join("");
return `<div class="box"><label>Earlier <select id="a">${o(1)}</select></label><label>Later <select id="b">${o(0)}</select></label><div class="scroll" id="cmp"></div></div>`},
Appointments(){const s=sorted(),latest={};s.forEach(r=>Object.entries(values(r)).forEach(([n,v])=>{if(!(n in latest))latest[n]=v}));
const ask=Object.entries(latest).filter(a=>out(...a));
return `<form class="box" id="af"><label>Doctor or clinic <input name="who" required></label><label>Date <input type="date" name="date" required></label><button class="go">Add reminder</button></form>`+
[...db.appts].sort((a,b)=>a.date.localeCompare(b.date)).map(a=>{const n=Math.round((new Date(a.date)-new Date(iso(new Date())))/864e5);return `<div class="box ${n>=0&&n<=3?"flag":""}"><b>${esc(a.who)}</b><br>${a.date}, ${n<0?"past":n==0?"today":"in "+n+" day(s)"} <button data-da="${a.id}">Delete</button></div>`}).join("")+
`<div class="box"><h2>Ask your doctor about</h2>${ask.length?"<ul>"+ask.map(([n,v])=>`<li>${n} was ${v} ${G[n][3]}, outside the typical range</li>`).join("")+"</ul>":"No latest values are outside typical ranges."}</div>`}};
function compare(){const s=sorted(),a=values(s[$("#a").value]),b=values(s[$("#b").value]);
$("#cmp").innerHTML="<table><tr><th>Test<th>Earlier<th>Later<th>Change</tr>"+Object.keys(G).filter(n=>n in a||n in b).map(n=>`<tr><td>${n}<td>${a[n]??"—"}<td class="${n in b&&out(n,b[n])?"flag":""}">${b[n]??"—"}<td>${n in a&&n in b?(b[n]>a[n]?"+":"")+ +(b[n]-a[n]).toFixed(2):"—"}</tr>`).join("")+"</table>"}
function render(){$("#app").innerHTML=`<nav>${Object.keys(V).map(t=>`<button data-tab="${t}" aria-pressed="${t==tab}">${t}</button>`).join("")}<button id="lk">Lock</button></nav>`+V[tab]();
document.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>{tab=b.dataset.tab;say("");render()});
$("#lk").onclick=()=>{key=draft=null;db={reports:[],appts:[]};say("");lock()};
const on=(s,ev,f)=>{const e=$(s);if(e)e[ev]=f};
on("#pdf","onchange",e=>e.target.files[0]&&readPdf(e.target.files[0]));
on("#manual","onclick",()=>{draft={title:"",date:"",vals:""};render()});
on("#sample","onclick",async()=>{db.reports.push({id:Date.now(),title:"Sample: annual check-up",date:"2026-03-10",vals:"HbA1c: 6.1\nLDL: 132\nHemoglobin: 13.4"},{id:Date.now()+1,title:"Sample: follow-up",date:"2026-09-14",vals:"HbA1c: 5.8\nLDL: 108\nHemoglobin: 13.6"});await save();render()});
const form=(s,list,after)=>on(s,"onsubmit",async e=>{e.preventDefault();db[list].push({id:Date.now(),...Object.fromEntries(new FormData(e.target))});after&&after();await save();say("Saved.");render()});
form("#df","reports",()=>draft=null);form("#af","appts");
document.querySelectorAll("[data-del],[data-da]").forEach(b=>b.onclick=async()=>{if(!b.dataset.sure){b.dataset.sure=1;b.textContent="Tap again to delete";return}
const l=b.dataset.del?"reports":"appts";db[l]=db[l].filter(x=>x.id!=(b.dataset.del||b.dataset.da));await save();render()});
if($("#a")){$("#a").onchange=$("#b").onchange=compare;compare()}}
lock();
// Animated background: drifting cells and heartbeat lines
(()=>{const c=document.getElementById("bg"),x=c.getContext("2d"),still=matchMedia("(prefers-reduced-motion: reduce)");
let w,h;const size=()=>{w=c.width=innerWidth;h=c.height=innerHeight};addEventListener("resize",()=>{size();draw(0)});size();
const dots=Array.from({length:28},()=>({x:Math.random(),y:Math.random(),r:6+Math.random()*34,s:.004+Math.random()*.012}));
const beat=u=>u<.04?-18*u/.04:u<.09?-18+88*(u-.04)/.05:u<.14?70-70*(u-.09)/.05:0;
function draw(t){t/=1000;x.clearRect(0,0,w,h);x.fillStyle=x.strokeStyle=getComputedStyle(document.documentElement).getPropertyValue("--teal");
x.globalAlpha=.09;for(const d of dots){const y=(((d.y-t*d.s)%1)+1)%1;x.beginPath();x.arc(d.x*w+Math.sin(t/3+d.r)*20,y*(h+80)-40,d.r,0,7);x.fill()}
x.globalAlpha=.25;x.lineWidth=2;for(const[base,speed]of[[.2,60],[.75,40]]){x.beginPath();for(let i=0;i<=w;i+=3){const u=((i+t*speed)%320)/320;x.lineTo(i,h*base-beat(u))}x.stroke()}}
function loop(t){draw(still.matches?0:t);requestAnimationFrame(loop)}requestAnimationFrame(loop)})();
