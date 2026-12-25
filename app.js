/* NIMEX Car Request — DC ร้องขอรถ/พนักงานขับ · Fleet Planning จัดหาภายใน 3 วัน
   ข้อมูลอยู่ใน Google Sheet ผ่าน Apps Script (config.js CREQ_API) */
(()=>{'use strict';
const API=window.CREQ_API||'',DEMO=window.CREQ_DEMO||null;
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n0=v=>Number(v||0).toLocaleString('th-TH'),p2=v=>v==null?'–':Number(v).toFixed(2)+'%',n1=v=>v==null?'–':Number(v).toFixed(1);
const THM=['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
const dL=s=>{if(!s)return'–';const[y,m,d]=s.slice(0,10).split('-');return+d+' '+THM[m-1]+' '+(+y+543)%100};
const dtL=s=>s?dL(s)+(s.length>10?' '+s.slice(11,16):''):'–';
const mL=m=>THM[+m.slice(5)-1]+' '+(+m.slice(0,4)+543);
const svg=p=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const IC={home:svg('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),list:svg('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>'),plus:svg('<path d="M12 5v14M5 12h14"/>'),people:svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0113 0M16 4.8a3.5 3.5 0 010 6.4M18 14a6.5 6.5 0 013.5 6"/>'),gear:svg('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'),phone:svg('<path d="M5 3h4l2 5-3 2a12 12 0 006 6l2-3 5 2v4a2 2 0 01-2 2A17 17 0 013 5a2 2 0 012-2z"/>'),chat:svg('<path d="M21 12a8 8 0 01-8 8H4l2-3a8 8 0 1115-5z"/>')};
const ST={new:['รอพิจารณา','warn'],sourcing:['กำลังสรรหา','ok'],replan:['ต้องปรับแผน','bad'],done:['จัดหาได้แล้ว','gold'],cancelled:['ยกเลิก','']};
const RES={wait:['รอผล','warn'],ok:['ได้ตัวแล้ว','gold'],no:['ไม่สำเร็จ','bad'],cancel:['ยกเลิก','']};
const ERR={denied:'รหัสไม่ถูกต้อง หรือไม่มีสิทธิ์ทำรายการนี้',locked:'ใส่ PIN ผิดหลายครั้ง รอ 10 นาทีแล้วลองใหม่',bad_request:'ข้อมูลไม่ครบ ตรวจช่องที่มีเครื่องหมาย *',state:'สถานะคำร้องเปลี่ยนไปแล้ว ข้อมูลล่าสุดแสดงบนหน้าจอ',busy:'มีคนกำลังบันทึกอยู่ ลองอีกครั้ง',need_note:'ใส่เหตุผลให้ DC ทราบก่อน',need_work:'ใส่วันที่เริ่มงานก่อน',full:'คำร้องนี้ได้ครบจำนวนแล้ว',cand_dup:'มีเบอร์โทรนี้ในคำร้องแล้ว',not_empty:'ระบบมีคำร้องอยู่แล้ว นำเข้าซ้ำไม่ได้',fleet_api:'ดึงข้อมูลจาก Fleet Performance ไม่สำเร็จ ลองใหม่อีกครั้ง',not_found:'ไม่พบรายการนี้',net:'เชื่อมต่อระบบไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่'};
const LS=(k,v)=>{try{if(v===undefined)return JSON.parse(localStorage.getItem(k));v===null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch(e){return null}};
const adminKey=()=>{try{let h=localStorage.getItem('nimex-hub-key');return sessionStorage.getItem('nimex-admin-key')||h||''}catch(e){return''}};
const S={v:'home',id:'',cred:null,d:null,month:'',flt:'open',q:'',zone:'',draft:{},scr:null,busy:false};

/* ---------- ติดต่อหลังบ้าน ---------- */
async function rpc(b){const body={...b,...S.cred};let j;
 if(DEMO)j=await DEMO.call(body);else{try{j=await(await fetch(API,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(body)})).json()}catch(e){j={ok:false,error:'net'}}}
 if(!j.ok){const e=new Error(j.error);e.code=j.error;e.j=j;throw e}return j}
async function act(b,okMsg){if(S.busy)return null;S.busy=true;document.body.classList.add('busy');try{const j=await rpc(b);if(j.reqs)S.d=j;if(okMsg)toast(okMsg);return j}catch(e){toast(ERR[e.code]||'ทำรายการไม่สำเร็จ',1);if(e.code==='state')sync(1);return{err:e}}finally{S.busy=false;document.body.classList.remove('busy')}}
async function sync(force){if(!S.cred)return;try{const j=await rpc({a:'sync',ver:force||!S.d?'':S.d.ver});if(!j.same){S.d=j;if(!typing())render()}else S.d.now=j.now;$('#sync').textContent=''}catch(e){$('#sync').textContent=e.code==='net'?'ออฟไลน์':''}}
const typing=()=>{const a=document.activeElement;return!$('#ov').hidden||S.v==='form'||(S.v==='set')||(a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName)&&(a.value||a.tagName==='SELECT'))};
let tt;function toast(m,bad){const t=$('#toast');t.textContent=m;t.className='toast'+(bad?' bad':'');t.hidden=false;clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,3600)}

/* ---------- นับวัน SLA ---------- */
const addD=(k,n)=>{const[y,m,d]=k.split('-').map(Number);return new Date(Date.UTC(y,m-1,d+n)).toISOString().slice(0,10)};
/* วันที่ไม่นับ: wd = เสาร์-อาทิตย์ · work = อาทิตย์ · cal = นับทุกวัน */
const off=k=>{const d=new Date(k+'T00:00:00Z').getUTCDay(),m=S.d.cfg.slaCount;return m!=='cal'&&(d===0||(m!=='work'&&d===6))};
const dU=()=>S.d.cfg.slaCount==='cal'?'วัน':'วันทำการ';
const today=()=>S.d.now.slice(0,10);
function elapsed(a,b){a=a.slice(0,10);b=b.slice(0,10);if(b<=a)return 0;let n=0;for(let k=a;k<b;){k=addD(k,1);if(!off(k))n++}return n}
function dueOf(r){let k=start(r),n=S.d.cfg.slaDays;while(n>0){k=addD(k,1);if(!off(k))n--}return k}
const start=r=>((S.d.cfg.slaFrom==='approved'&&r.decAt)||r.startAt||r.created).slice(0,10);
const candsOf=id=>S.d.cands.filter(c=>c.req===id);
function unit(r){const ok=candsOf(r.id).filter(c=>c.result==='ok'),o={qty:+r.qty,ok:Math.min(ok.length,+r.qty),on:0,late:0,unk:0,days:[]};
 ok.slice(0,+r.qty).forEach(c=>{if(!c.resultAt){o.unk++;return}const e=elapsed(start(r),c.resultAt);o.days.push(e);e<=S.d.cfg.slaDays?o.on++:o.late++});
 o.miss=o.qty-o.ok;o.over=today()>dueOf(r)?o.miss:0;o.wait=o.miss-o.over;return o}
const live=r=>r.status!=='cancelled'&&r.status!=='replan',open=r=>r.status==='new'||r.status==='sourcing';
function sumU(L){const t={n:L.length,qty:0,ok:0,on:0,late:0,unk:0,over:0,wait:0,miss:0,days:[]};L.filter(live).forEach(r=>{const u=unit(r);['qty','ok','on','late','unk','over','wait','miss'].forEach(k=>t[k]+=u[k]);t.days.push(...u.days)});
 t.den=t.on+t.late+t.over;t.rate=t.den?t.on/t.den*100:null;t.avg=t.days.length?t.days.reduce((a,b)=>a+b,0)/t.days.length:null;return t}
const grade=v=>{if(v==null)return'–';const g=S.d.cfg.grade;return v>=g[0]?'A':v>=g[1]?'B':v>=g[2]?'C':v>=g[3]?'D':'F'};
function clock(r){if(r.status==='done'){const u=unit(r);return u.unk?['หาได้แล้ว ไม่มีวันที่','']:u.late?['หาได้ใน '+Math.max(...u.days)+' วัน (เกินกำหนด)','bad']:['หาได้ใน '+Math.max(0,...u.days)+' วัน','ok']}
 if(!open(r))return null;const d=dueOf(r),t=today();if(t>d)return['เกินกำหนด '+elapsed(d,t)+' '+dU(),'bad'];if(t===d)return['ครบกำหนดวันนี้','warn'];return['เหลือ '+elapsed(t,d)+' '+dU(),'ok']}
const isF=()=>S.d.me.role==='fleet',isDC=()=>S.d.me.role==='dc';
const dcN=c=>(S.d.dcs.find(d=>d.dc===c)||{}).name||c,dcZ=c=>(S.d.dcs.find(d=>d.dc===c)||{}).zone||'';
const unread=r=>{const k=isDC()?'readDC':'readFL',mine=isDC()?x=>x.role==='dc':x=>x.role!=='dc';return S.d.me.role==='dist'?0:S.d.chat.filter(x=>x.req===r.id&&!mine(x)&&x.time>(r[k]||'')).length};
const chip=(t,c)=>`<span class="chip ${c||''}">${esc(t)}</span>`;

/* ---------- โครงหน้า ---------- */
function navs(){return isDC()?[['home','คำร้องของ DC',IC.list],['form','ยื่นคำร้อง',IC.plus]]:[['home','ภาพรวม',IC.home],['reqs','คำร้อง',IC.list],...(isF()?[['pool','รายชื่อสำรอง',IC.people],['set','ตั้งค่า',IC.gear]]:[['form','ยื่นแทน DC',IC.plus]])]}
function render(){const d=S.d;if(!d)return;$('#boot').hidden=true;$('#app').hidden=false;
 const N=navs(),cur=S.v==='det'?(isDC()?'home':'reqs'):S.v,un=d.reqs.filter(r=>unread(r)).length;
 const nav=N.map(([k,t,i])=>`<button data-go="${k}" ${k===cur?'aria-current="page"':''}>${i}<span>${t}</span>${un&&(k==='reqs'||(isDC()&&k==='home'))?`<i class="nb">${un}</i>`:''}</button>`).join('');
 $('#rail-nav').innerHTML=nav;$('#tab').innerHTML=nav;$('#back').hidden=S.v!=='det';
 $('#ttl').textContent=S.v==='det'?S.id:(N.find(x=>x[0]===S.v)||N[0])[1];$('#sub').textContent=isDC()?d.me.dcName:d.me.role==='dist'?'ส่วนงานกระจาย':'Fleet Planning';
 $('#view').innerHTML=(VIEW[S.v]||VIEW.home)();if(S.v==='det'){const c=$('#chatlog');if(c)c.scrollTop=c.scrollHeight}if(S.v==='form')formAfter()}
function go(v,id){S.v=v;if(id!=null)S.id=id;if(v==='form'&&id==null)S.draft={};S.scr=null;render();window.scrollTo(0,0);if(v==='det'){const r=S.d.reqs.find(x=>x.id===S.id);if(r&&unread(r))rpc({a:'read',id:S.id}).then(j=>{if(j.reqs){S.d=j;if(!typing())render()}}).catch(()=>{})}}

/* ---------- รายการคำร้อง ---------- */
function item(r){const u=unit(r),c=clock(r),un=unread(r),w=candsOf(r.id).filter(x=>x.result==='wait').length,sc=r.screen;
 return`<button class="item rq ${c&&c[1]==='bad'&&open(r)?'over':''}" data-open="${esc(r.id)}"><span class="meta"><span class="trow"><b class="plate">${isDC()?esc(r.routeName):esc(dcN(r.dc))}</b>${un?`<i class="nb">${un}</i>`:''}</span><span class="sub ln">${isDC()?'':esc(r.routeName)+' · '}${esc(r.reason)}</span><span class="chips">${chip(...ST[r.status])}${c?chip(...c):''}${chip(r.vtype+' '+r.qty+' คัน')}${+r.qty>1?chip('ได้ '+u.ok+'/'+r.qty):''}${w?chip('รอผล '+w+' ราย'):''}${r.status==='new'&&sc?chip(sc.res==='pass'?'ผ่านทุกเกณฑ์':sc.res==='review'?'ต้องทบทวน':'ข้อมูลไม่พอ',sc.res==='pass'?'ok':sc.res==='review'?'bad':''):''}</span><span class="sub">${esc(r.id)} · ยื่น ${dL(r.created)}${open(r)?' · ครบกำหนด '+dL(dueOf(r)):''}</span></span></button>`}
const order=(a,b)=>{const w=r=>open(r)?0:r.status==='replan'?1:2;return w(a)-w(b)||(w(a)===0?dueOf(a).localeCompare(dueOf(b)):b.created.localeCompare(a.created))};
const FL={open:['ที่ต้องทำ',r=>open(r)||(isDC()&&r.status==='replan')],new:['รอพิจารณา',r=>r.status==='new'],over:['เกินกำหนด',r=>open(r)&&today()>dueOf(r)],replan:['ปรับแผน',r=>r.status==='replan'],done:['ได้แล้ว',r=>r.status==='done'],all:['ทั้งหมด',()=>true]};
const VIEW={};
function listCard(){const R=S.d.reqs.filter(r=>(!S.zone||dcZ(r.dc)===S.zone)&&(!S.q||(r.id+dcN(r.dc)+r.routeName).toLowerCase().includes(S.q.toLowerCase())));
 const L=R.filter(FL[S.flt][1]).sort(order),Z=[...new Set(S.d.reqs.map(r=>dcZ(r.dc)))].filter(Boolean).sort();
 return`<div class="seg2" role="group" aria-label="สถานะ">${Object.entries(FL).map(([k,[t,f]])=>`<button data-flt="${k}" aria-pressed="${S.flt===k}">${t}<b>${R.filter(f).length}</b></button>`).join('')}</div>
 ${isDC()?'':`<div class="tools"><input type="search" id="q" placeholder="ค้นหา DC เส้นทาง หรือเลขคำร้อง" aria-label="ค้นหา" value="${esc(S.q)}"><select id="zone" aria-label="ภาค"><option value="">ทุกภาค</option>${Z.map(z=>`<option ${z===S.zone?'selected':''}>${esc(z)}</option>`).join('')}</select></div>`}
 <div class="list" id="list">${L.map(item).join('')||`<p class="empty">ไม่มีคำร้องในกลุ่มนี้</p>`}</div>`}
VIEW.reqs=()=>listCard();

/* ---------- ภาพรวม ---------- */
const kpi=(l,v,d,bad,f)=>`<${f?`button data-fgo="${f}"`:'div'} class="kpi" style="--bar:${bad?'#e0657c':'#d4af37'}"><span class="l">${l}</span><span class="v">${v}</span><span class="d">${d||'&nbsp;'}</span></${f?'button':'div'}>`;
const months=()=>[...new Set([today().slice(0,7),...S.d.reqs.map(r=>r.created.slice(0,7))])].sort().reverse();
VIEW.home=()=>{if(isDC()){const rp=S.d.reqs.filter(r=>r.status==='replan').length;return`<button class="btn gold big" data-go="form">${IC.plus} ยื่นคำร้องใหม่</button>${rp?`<p class="hint">มี ${rp} คำร้องที่ต้องปรับแผน เปิดอ่านเหตุผล แก้ไข แล้วยื่นใหม่ได้</p>`:''}${listCard()}`}
 const M=S.month||(S.month=today().slice(0,7)),inM=m=>S.d.reqs.filter(r=>m==='all'||r.created.slice(0,7)===m),R=inM(M),t=sumU(R),pm=M==='all'?null:addD(M+'-01',-1).slice(0,7),p=pm&&sumU(inM(pm));
 const back=M==='all'?[]:S.d.reqs.filter(r=>open(r)&&r.created.slice(0,7)<M),bk=sumU(back),W=S.d.reqs.filter(r=>r.status==='new').length;
 const g=grade(t.rate),dl=p&&p.rate!=null&&t.rate!=null?t.rate-p.rate:null;
 const by={};R.forEach(r=>(by[r.dc]=by[r.dc]||[]).push(r));const D=Object.entries(by).map(([k,L])=>({k,...sumU(L),L})).sort((a,b)=>b.over-a.over||b.miss-a.miss||b.qty-a.qty);
 const ids=new Set(R.map(r=>r.id)),C=S.d.cands.filter(c=>ids.has(c.req)),why={};C.filter(c=>c.result!=='ok'&&c.contact).forEach(c=>why[c.contact]=(why[c.contact]||0)+1);const WY=Object.entries(why).sort((a,b)=>b[1]-a[1]).slice(0,8),mx=WY.length?WY[0][1]:1;
 return`<div class="tools"><select id="month" aria-label="เดือนที่ยื่น"><option value="all" ${M==='all'?'selected':''}>ทุกเดือน</option>${months().map(m=>`<option value="${m}" ${m===M?'selected':''}>${mL(m)}</option>`).join('')}</select><button class="btn alt" data-act="line">คัดลอกข้อความ LINE</button><button class="btn alt" data-act="xl">ดาวน์โหลด Excel</button></div>
 <section class="hero"><div><h1>จัดหารถได้ตามที่ DC ร้องขอ ภายใน ${S.d.cfg.slaDays} ${dU()}</h1><p>${t.den?`ทัน ${t.on} จาก ${t.den} คันที่ครบกำหนดหรือหาได้แล้ว`:'ยังไม่มีคำร้องที่ครบกำหนดในช่วงนี้'}${t.wait?` · อีก ${t.wait} คันยังไม่ครบกำหนด`:''}${t.unk?` · ${t.unk} คันไม่มีวันที่หาได้ (ชีตเดิม) ไม่นับ`:''}</p>${dl!=null?`<p>เทียบ ${mL(pm)}: ${dl>=0?'ดีขึ้น':'แย่ลง'} ${Math.abs(dl).toFixed(1)} จุด</p>`:''}</div><div class="hv"><b>${t.rate==null?'–':t.rate.toFixed(2)+'%'}</b><span class="gr ${g==='F'||g==='D'?'bad':''}">เกรด ${g}</span></div></section>
 <div class="kpis">${kpi('ร้องขอ',t.qty+' <small>คัน</small>',D.filter(x=>x.qty).length+' DC')}${kpi('จัดหาได้แล้ว',t.ok+' <small>คัน</small>',t.avg!=null?'เฉลี่ย '+t.avg.toFixed(1)+' วัน':'')}${kpi('ค้างสรรหา',t.miss+' <small>คัน</small>',W?'รอพิจารณา '+W+' คำร้อง':'ไม่มีคำร้องรอพิจารณา',0,'open')}${kpi('เกินกำหนด',t.over+' <small>คัน</small>',bk.over?'ค้างจากเดือนก่อนอีก '+bk.over+' คัน':'',t.over+bk.over,'over')}</div>
 <section class="card"><h2>ผลราย DC</h2>${D.length?`<div class="tw"><table class="t"><thead><tr><th>DC</th><th>ร้องขอ</th><th>ได้แล้ว</th><th>ทัน ${S.d.cfg.slaDays} วัน</th><th>ค้าง</th><th>เกินกำหนด</th><th>ปรับแผน</th><th>% ทัน</th></tr></thead><tbody>${D.map(x=>`<tr data-dc="${esc(dcN(x.k))}"><td>${esc(dcN(x.k))}</td><td>${x.qty}</td><td>${x.ok}</td><td>${x.on}</td><td>${x.miss}</td><td class="${x.over?'badt':''}">${x.over}</td><td>${x.L.filter(r=>r.status==='replan').length}</td><td>${x.rate==null?'–':x.rate.toFixed(0)+'%'}</td></tr>`).join('')}<tr class="sum"><td>รวม</td><td>${t.qty}</td><td>${t.ok}</td><td>${t.on}</td><td>${t.miss}</td><td>${t.over}</td><td>${R.filter(r=>r.status==='replan').length}</td><td>${t.rate==null?'–':t.rate.toFixed(0)+'%'}</td></tr></tbody></table></div><p class="note">ร้องขอไม่นับคำร้องที่ต้องปรับแผนหรือยกเลิก · กดแถวเพื่อดูคำร้อง</p>`:'<p class="empty">ไม่มีคำร้องในเดือนนี้</p>'}</section>
 <section class="card"><h2>ผลการติดต่อของรายที่ยังไม่ได้ตัว</h2>${WY.length?`<div class="bars">${WY.map(([k,v])=>`<div><span>${esc(k)}</span><i><u style="width:${v/mx*100}%"></u></i><b>${v}</b></div>`).join('')}</div><p class="note">ส่งรายชื่อให้ DC แล้ว ${C.length} ราย ได้ตัว ${C.filter(c=>c.result==='ok').length} ราย</p>`:'<p class="empty">ยังไม่มีผลการติดต่อในเดือนนี้</p>'}</section>`};

/* ---------- แบบฟอร์มคำร้อง ---------- */
const fld=(l,h,req)=>`<div class="field"><label class="l">${l}${req?' <span class="req">*</span>':''}${h}</label></div>`;
const opts=(L,v,ph)=>(ph!=null?`<option value="">${ph}</option>`:'')+L.map(x=>{const[a,b]=Array.isArray(x)?x:[x,x];return`<option value="${esc(a)}" ${String(v??'')===String(a)?'selected':''}>${esc(b)}</option>`}).join('');
const refD=dc=>S.d.ref.find(r=>r.dc===dc);
VIEW.form=()=>{const q=S.draft,dc=isDC()?S.d.me.dc:q.dc||'',R=refD(dc),me=LS('creq-me')||{};q.vtype=q.vtype||'AB';
 const rt=(R?R.routes:[]).filter(r=>r[3]===q.vtype);
 return`<form id="fm" class="two"><div class="col"><section class="sec"><h2>ต้องการรถแบบไหน</h2><div class="body">
 ${isDC()?'':fld('DC ต้นทาง',`<select name="dc">${opts(S.d.dcs.map(d=>[d.dc,d.name]),dc,'เลือก DC')}</select>`,1)}
 <div class="row2">${fld('ประเภทรถ',`<select name="vtype">${opts([['AB','AB (แห้ง)'],['CC','CC (เย็น)']],q.vtype)}</select>`,1)}${fld('จำนวน (คัน)',`<input name="qty" type="number" inputmode="numeric" min="1" max="20" value="${esc(q.qty||1)}">`,1)}</div>
 ${fld('เส้นทาง',`<select name="route">${opts([...rt.map(r=>[r[0],r[1]||r[0]]),['-','เส้นทางใหม่ หรือไม่มีในรายการ']],q.route===''?'-':q.route,rt.length?'เลือกเส้นทาง':'เลือก')}</select>`,1)}
 ${q.route==='-'||q.route===''||(q.route&&q.edit)?fld('รายละเอียดเส้นทาง (อำเภอ/ตำบล)',`<input name="routeName" maxlength="300" value="${esc(q.routeName||'')}">`,1):''}
 ${fld('สาเหตุในการร้องขอ',`<select name="reason">${opts(S.d.reasons,q.reason,'เลือกสาเหตุ')}</select>`,1)}
 ${fld('ต้องการเริ่มใช้รถวันที่',`<input name="need" type="date" value="${esc(q.need||'')}">`)}</div></section>
 <section class="sec"><h2>ผู้ร้องขอ</h2><div class="body"><div class="row2">${fld('ชื่อผู้ร้องขอ',`<input name="by" autocomplete="name" value="${esc(q.by??me.by??'')}">`,1)}${fld('เบอร์โทร',`<input name="phone" type="tel" autocomplete="tel" value="${esc(q.phone??me.phone??'')}">`)}</div>${fld('ผู้จัดการที่รับทราบแล้ว',`<input name="mgr" value="${esc(q.mgr??me.mgr??'')}">`,1)}${fld('หมายเหตุถึง Fleet Planning',`<textarea name="note" maxlength="500">${esc(q.note||'')}</textarea>`)}</div></section></div>
 <div class="col"><section class="card" id="scr"></section><button class="btn gold big" type="submit">${q.id?'ยื่นใหม่อีกครั้ง':'ส่งคำร้อง'}</button></div></form>`};
function readForm(){const f=$('#fm');if(!f)return S.draft;const o=Object.fromEntries(new FormData(f));Object.assign(S.draft,o);return S.draft}
function payload(){const q=S.draft,dc=isDC()?S.d.me.dc:q.dc,R=refD(dc),rt=R&&R.routes.find(r=>r[0]===q.route);return{...q,dc,route:rt?rt[0]:'',routeName:q.route==='-'||q.route===''||q.edit?q.routeName:rt?rt[1]||rt[0]:''}}
let st0=0;async function formAfter(){const q=payload(),b=$('#scr');if(!b)return;if(!q.dc||!S.draft.route){b.innerHTML='<h2>ผลคัดกรองเบื้องต้น</h2><p class="note">เลือกเส้นทางแล้วระบบจะตรวจต้นทุนและแผนใช้รถจาก Fleet Performance ให้ทันที</p>';return}
 const k=++st0;if(!b.innerHTML)b.innerHTML='<h2>ผลคัดกรองเบื้องต้น</h2><p class="note">กำลังตรวจ…</p>';try{const j=await rpc({a:'screen',q});if(k===st0&&$('#scr'))$('#scr').innerHTML=scrHtml(j.screen,1)}catch(e){if(k===st0&&$('#scr'))$('#scr').innerHTML='<h2>ผลคัดกรองเบื้องต้น</h2><p class="note">ตรวจไม่ได้ในขณะนี้ ส่งคำร้องได้ตามปกติ</p>'}}
/* ผลคัดกรอง 3 ข้อ */
function scrHtml(s,pre){if(!s)return'<h2>ผลคัดกรอง</h2><p class="note">คำร้องจากชีตเดิม ยังไม่ผ่านการคัดกรองของระบบ</p>';if(!s.checks.length)return'<h2>ผลคัดกรอง</h2><p class="note">ยังไม่มีข้อมูล Fleet Performance ของ DC นี้</p>';
 const T={cost:x=>['ต้นทุนกระจาย'+(x.src==='route'?'ของเส้นทางนี้':'เฉลี่ยของ DC'),p2(x.v),`เกณฑ์ต่ำกว่า ${x.lim}%`,'ต้นทุนสูงกว่าเกณฑ์ ทบทวนเส้นทางหรือรวมเที่ยวก่อน'],
  plan:x=>['รถที่ใช้ต่อวัน'+(x.add?' รวมคันที่ขอ':''),n1(x.v)+' คัน',`แผน ${n1(x.plan)} คัน (ไม่เกิน ${n1(x.lim)})`,'ใช้รถเกินแผนอยู่แล้ว ปรับแผนกระจายก่อนเพิ่มรถ'],
  load:x=>['บิลต่อคัน เทียบ PA',x.v==null?'–':x.v+'%',`${n1(x.bpt)} จาก ${x.pa} บิล ส่งได้ ${n1(x.dpt)} (เกณฑ์ ${x.lim}%)`,'บิลต่อคันยังน้อย พิจารณารวมเส้นทาง']};
 const H={pass:['ผ่านทุกเกณฑ์','ok'],review:['มีข้อที่ต้องทบทวน','bad'],nodata:['ข้อมูลไม่พอ ต้องพิจารณาเอง','warn']}[s.res];
 return`<h2>ผลคัดกรอง${pre?'เบื้องต้น':''} ${chip(...H)}</h2><div class="cks">${s.checks.map(x=>{const[a,v,l,w]=T[x.k](x);return`<div class="ckx ${x.ok===false?'bad':''}"><span>${a}<small>${l}</small>${x.ok===false?`<em>${w}</em>`:''}</span><b>${v}</b></div>`}).join('')}</div><p class="note">DC นี้ ต้นทุนรวม ${p2(s.cost[0])} · AB ${p2(s.cost[1])} · CC ${p2(s.cost[2])}<br>Fleet Performance ${dL(s.from)} – ${dL(s.to)}${pre&&s.res==='review'?'<br>ส่งคำร้องได้ แต่ควรอธิบายเหตุผลในหมายเหตุ':''}</p>`}

/* ---------- รายละเอียดคำร้อง ---------- */
VIEW.det=()=>{const r=S.d.reqs.find(x=>x.id===S.id);if(!r)return'<p class="empty">ไม่พบคำร้องนี้</p>';
 const C=candsOf(r.id).sort((a,b)=>(a.result==='wait'?0:a.result==='ok'?-1:1)-(b.result==='wait'?0:b.result==='ok'?-1:1)||b.added.localeCompare(a.added)),c=clock(r),u=unit(r),dc=isDC(),F=isF();
 const day=Math.min(elapsed(start(r),today()),S.d.cfg.steps.length-1),dup=open(r)&&S.d.reqs.find(x=>x.id!==r.id&&x.dc===r.dc&&x.vtype===r.vtype&&(r.route?x.route===r.route:x.routeName===r.routeName)&&x.created>r.created&&x.status!=='cancelled');
 const chat=S.d.chat.filter(x=>x.req===r.id).sort((a,b)=>a.time.localeCompare(b.time)),W=C.filter(x=>x.result==='wait');
 const P=F&&r.status==='sourcing'?pool(r.dc).length:0;
 return`<div class="two"><div class="col"><section class="card"><div class="trow"><div><h1 class="dh">${esc(dcN(r.dc))}</h1><p class="say">${esc(r.routeName)}</p></div><div class="chips end">${chip(...ST[r.status])}${c?chip(...c):''}</div></div>
 <ol class="steps s4">${[['ยื่นคำร้อง',dL(r.created),1],['พิจารณา',r.decAt?dL(r.decAt):'',r.decAt],['สรรหา',C.length?C.length+' รายชื่อ':'',r.status==='done'],['ได้ครบ',u.ok+'/'+r.qty+' คัน',r.status==='done']].map(([t,s,d],i)=>`<li class="${d?'done':i===(r.status==='new'?1:r.status==='sourcing'?2:9)?'now':''}">${t}<small>${s||'&nbsp;'}</small></li>`).join('')}</ol>
 <dl class="dl"><dt>ต้องการ</dt><dd>${r.vtype} ${r.qty} คัน${r.need?' เริ่ม '+dL(r.need):''}</dd><dt>สาเหตุ</dt><dd>${esc(r.reason)}</dd>${open(r)?`<dt>ครบกำหนด</dt><dd>${dL(dueOf(r))}</dd>`:''}<dt>ผู้ร้องขอ</dt><dd>${esc(r.by)}${r.phone?` · <a href="tel:${esc(r.phone)}">${esc(r.phone)}</a>`:''}</dd><dt>ผู้จัดการ</dt><dd>${esc(r.mgr)}</dd>${r.note?`<dt>หมายเหตุ</dt><dd>${esc(r.note)}</dd>`:''}${r.decNote?`<dt>ผลพิจารณา</dt><dd>${esc(r.decNote)}</dd>`:''}${r.closeNote?`<dt>ยกเลิกเพราะ</dt><dd>${esc(r.closeNote)}</dd>`:''}</dl>
 ${dup?`<p class="hint">มีคำร้องเส้นทางเดียวกันที่ใหม่กว่า: <button class="lnk" data-open="${dup.id}">${dup.id}</button> ถ้าซ้ำกันให้ยกเลิกใบนี้</p>`:''}
 ${F&&r.status==='new'?`<div class="btns"><button class="btn gold" data-act="pass">ผ่าน เริ่มสรรหา</button><button class="btn bad" data-act="rej">ไม่ผ่าน ให้ปรับแผน</button></div>`:''}
 ${S.d.me.role!=='fleet'&&r.status==='replan'?`<button class="btn gold" data-act="edit">แก้ไขแล้วยื่นใหม่</button>`:''}</section>
 <section class="card">${scrHtml(r.screen)}</section>
 ${r.status==='sourcing'||C.length?`<section class="card"><h2>รายชื่อผู้ขับ / รถ</h2>${F&&r.status==='sourcing'?`<p class="hint"><b>วันทำการที่ ${elapsed(start(r),today())}:</b> ${esc(S.d.cfg.steps[day]||'')}</p><div class="btns"><button class="btn" data-act="add">${IC.plus} เพิ่มรายชื่อ</button><button class="btn alt" data-act="pick">ดึงจากรายชื่อสำรอง (${P})</button></div>`:dc&&W.length?`<p class="hint">โทรหา ${W.length} รายที่ยังรอผล แล้วกดตอบผล เพื่อให้ Fleet Planning หารายใหม่ได้ทันที</p>`:''}
 <div class="cl">${C.map(x=>`<div class="cd"><div class="trow"><b>${esc(x.name)}</b>${chip(...RES[x.result])}</div>${x.phone?`<a class="tel" href="tel:${esc(x.phone)}">${IC.phone}${esc(x.phone)}</a>`:''}<p class="sub">${esc([x.channel,x.hire,'ส่งชื่อ '+dL(x.added)].filter(Boolean).join(' · '))}</p>${x.contact||x.contactNote?`<p>${esc(x.contact)}${x.contactNote&&x.contactNote!==x.contact?(x.contact?' · ':'')+esc(x.contactNote):''}</p>`:''}${x.workAt?`<p class="sub">เริ่มงาน ${dL(x.workAt)}${x.code?' · รหัส '+esc(x.code):''}</p>`:''}${S.d.me.role!=='dist'&&(r.status==='sourcing'||r.status==='done')?`<button class="btn ${x.result==='wait'?'':'alt'} sm" data-reply="${x.id}">${x.result==='wait'?'ตอบผลการติดต่อ':'แก้ไขผล'}</button>`:''}</div>`).join('')||'<p class="empty">ยังไม่มีรายชื่อ</p>'}</div></section>`:''}
 ${S.d.me.role!=='dist'&&(open(r)||r.status==='replan')?`<button class="lnk mid" data-act="cancel">ยกเลิกคำร้องนี้</button>`:''}</div>
 <div class="col"><section class="card chat"><h2>พูดคุยเรื่องคำร้องนี้</h2><div id="chatlog">${chat.map(x=>x.kind==='sys'?`<p class="sys">${esc(x.text)}<small>${esc(x.who)} · ${dtL(x.time)}</small></p>`:`<div class="ms ${(x.role==='dc')===dc?'me':''}"><small>${esc(x.who)} · ${dtL(x.time)}</small><p>${esc(x.text)}</p></div>`).join('')||'<p class="empty">ยังไม่มีข้อความ</p>'}</div><form id="msgf"><input name="text" maxlength="1000" placeholder="พิมพ์ถึง ${dc?'Fleet Planning':esc(dcN(r.dc))}" aria-label="ข้อความ" autocomplete="off"><button class="btn">ส่ง</button></form></section></div></div>`};

/* ---------- รายชื่อสำรอง ---------- */
function pool(dc){const z=dc&&dcZ(dc),used=new Set(S.d.cands.filter(c=>c.result==='ok'||c.result==='wait').map(c=>c.phone)),seen=new Set(),bad=['ไม่สนใจเงื่อนไข'],rk=c=>c.contact==='ได้งานแล้ว'?2:/^ไม่/.test(c.contact)&&c.contact!=='ไม่มาตามนัด'?1:0;
 const L=S.d.cands.filter(c=>c.result==='no'&&c.phone&&!bad.includes(c.contact)&&!used.has(c.phone)&&(!dc||dcZ(c.dc)===z||c.dc===dc)).sort((a,b)=>(dc?(b.dc===dc)-(a.dc===dc):0)||rk(a)-rk(b)||b.added.localeCompare(a.added));return L.filter(c=>!seen.has(c.phone)&&seen.add(c.phone))}
const pRow=(c,b)=>`<div class="cd"><div class="trow"><b>${esc(c.name)}</b>${chip(dcN(c.dc))}</div><p class="sub">${esc(c.phone)} · ${dL(c.added)}</p><p>${esc(c.contact||'ยังไม่มีผลการติดต่อ')}</p>${b||''}</div>`;
VIEW.pool=()=>{const L=pool('').filter(c=>!S.zone||dcZ(c.dc)===S.zone),Z=[...new Set(pool('').map(c=>dcZ(c.dc)))].sort();return`<p class="say">ผู้ที่เคยติดต่อไว้แต่ยังไม่ได้เริ่มงาน เปิดคำร้องแล้วกด "ดึงจากรายชื่อสำรอง" เพื่อใช้ต่อได้ทันที</p><div class="tools"><select id="zone" aria-label="ภาค"><option value="">ทุกภาค (${pool('').length} ราย)</option>${Z.map(z=>`<option ${z===S.zone?'selected':''}>${esc(z)}</option>`).join('')}</select></div><div class="cl g3">${L.map(c=>pRow(c)).join('')||'<p class="empty">ยังไม่มีรายชื่อสำรอง</p>'}</div>`};

/* ---------- ตั้งค่า ---------- */
VIEW.set=()=>{const c=S.d.cfg,no=S.d.dcs.filter(d=>!d.pin).length,num=(n,v)=>`<input name="${n}" type="number" step="any" min="0" value="${esc(v)}">`;return`<form id="cfgf" class="col">
 <section class="sec"><h2>กำหนดเวลาจัดหา</h2><div class="body row3">${fld('จัดหาภายใน (วัน)',num('slaDays',c.slaDays))}${fld('เริ่มนับจาก',`<select name="slaFrom">${opts([['created','วันที่ DC ยื่นคำร้อง'],['approved','วันที่ผ่านการพิจารณา']],c.slaFrom)}</select>`)}${fld('วิธีนับวัน',`<select name="slaCount">${opts([['wd','วันทำการ จ.–ศ.'],['work','จ.–ส.'],['cal','ทุกวันตามปฏิทิน']],c.slaCount)}</select>`)}${fld('เกรด A / B / C / D ตั้งแต่ (%)',`<input name="grade" value="${c.grade.join(' / ')}">`)}</div></section>
 <section class="sec"><h2>เกณฑ์คัดกรอง</h2><div class="body row3">${fld('ต้นทุนกระจายต้องต่ำกว่า (%)',num('costMax',c.costMax))}${fld('ใช้รถเกินแผนได้ไม่เกิน (%)',num('planTol',c.planTol))}${fld('บิลต่อคัน อย่างน้อย (% ของ PA)',num('utilMin',c.utilMin))}${fld('ใช้ต้นทุนเส้นทางเมื่อวิ่งอย่างน้อย (เที่ยว)',num('minTrips',c.minTrips))}<label class="opt chk"><input type="checkbox" name="autoPass" ${c.autoPass?'checked':''}> ผ่านทุกเกณฑ์แล้วเริ่มสรรหาเอง ไม่ต้องรอพิจารณา</label></div></section>
 <section class="sec"><h2>สิ่งที่ต้องทำในแต่ละวัน</h2><div class="body">${fld('บรรทัดแรก = วันที่ยื่น บรรทัดต่อไป = วันถัดไป',`<textarea name="steps" rows="5">${esc(c.steps.join('\n'))}</textarea>`)}</div></section>
 <section class="sec"><h2>แจ้งเตือนทางอีเมล</h2><div class="body row3"><label class="opt chk"><input type="checkbox" name="notify" ${c.notify?'checked':''}> ส่งอีเมลเมื่อมีคำร้อง ผล หรือข้อความใหม่</label>${fld('อีเมล Fleet Planning (คั่นด้วย ,)',`<input name="fleetMail" value="${esc(c.fleetMail)}">`)}${fld('ลิงก์ของระบบนี้',`<input name="url" value="${esc(c.url)}" placeholder="https://…">`)}</div></section>
 <button class="btn gold" type="submit">บันทึกการตั้งค่า</button></form>
 <section class="card"><h2>ข้อมูล Fleet Performance</h2><p class="note">${S.d.refAt?`ใช้ข้อมูล ${dL(S.d.refAt.from)} – ${dL(S.d.refAt.to)} · ดึงล่าสุด ${dtL(S.d.refAt.at)}`:'ยังไม่เคยดึงข้อมูล'}</p><button class="btn alt" data-act="ref">ดึงข้อมูลล่าสุดตอนนี้</button></section>
 <section class="card"><h2>รหัส PIN ของ DC</h2><p class="note">ส่ง PIN ให้ DC ทางช่องทางส่วนตัว DC เห็นเฉพาะคำร้องของตัวเอง</p>${no?`<button class="btn" data-act="genall">สร้าง PIN ให้ ${no} DC ที่ยังไม่มี</button>`:''}<div class="tw"><table class="t"><thead><tr><th>DC</th><th>PIN</th><th>อีเมลแจ้งเตือน</th><th></th></tr></thead><tbody>${S.d.dcs.map(d=>`<tr><td>${esc(d.name)}</td><td>${esc(d.pin||'–')}</td><td><input class="tin" data-mail="${d.dc}" value="${esc(d.email||'')}" aria-label="อีเมล ${esc(d.name)}"></td><td><button class="btn alt sm" data-gen="${d.dc}">${d.pin?'เปลี่ยน PIN':'สร้าง PIN'}</button></td></tr>`).join('')}</tbody></table></div><button class="btn alt" data-act="mails">บันทึกอีเมล DC</button></section>
 ${S.d.reqs.length?'':`<section class="card"><h2>นำเข้าข้อมูลจากชีตเดิม</h2><p class="note">ทำได้ครั้งเดียวตอนที่ยังไม่มีคำร้องในระบบ</p><input type="file" id="seed" accept=".json" aria-label="ไฟล์ข้อมูลเดิม"></section>`}`};

/* ---------- หน้าต่าง ---------- */
function sheet(h){$('#sheet').innerHTML=`<button class="close" data-act="x" aria-label="ปิด">✕</button>${h}`;$('#ov').hidden=false;const f=$('#sheet').querySelector('input,select,textarea');if(f&&innerWidth>700)f.focus()}
const close=()=>{$('#ov').hidden=true;$('#sheet').innerHTML=''};
const noteSheet=(id,t,p,b,req)=>sheet(`<h2>${t}</h2><form id="${id}">${fld(p,'<textarea name="note" maxlength="500"></textarea>',req)}<button class="btn ${id==='passf'?'gold':'bad'}">${b}</button></form>`);
function replySheet(id){const x=S.d.cands.find(c=>c.id===id);sheet(`<h2>${esc(x.name)}</h2>${x.phone?`<a class="tel" href="tel:${esc(x.phone)}">${IC.phone}${esc(x.phone)}</a>`:''}<form id="repf" data-id="${id}">
 ${fld('ผลการติดต่อ',`<select name="contact">${opts(S.d.contacts,x.contact,'เลือกผล')}</select>`)}${fld('รายละเอียด',`<input name="contactNote" maxlength="300" value="${esc(x.contactNote)}">`)}
 <div class="row2">${fld('วันที่มาสมัคร',`<input type="date" name="applyAt" value="${esc(x.applyAt)}">`)}${fld('วันที่เริ่มงาน',`<input type="date" name="workAt" value="${esc(x.workAt)}">`)}</div>
 ${isF()?`<div class="row2">${fld('ประเภทการจัดจ้าง',`<select name="hire">${opts(S.d.hires,x.hire,'เลือก')}</select>`)}${fld('รหัสคนขับ',`<input name="code" value="${esc(x.code)}">`)}</div>`:''}
 <fieldset class="opts"><legend>สรุปรายนี้</legend>${[['wait','ยังรอผล'],['ok','ได้ตัวแล้ว พร้อมเริ่มงาน'],['no','ไม่สำเร็จ เก็บเป็นรายชื่อสำรอง'],['cancel','ไม่ใช้รายนี้อีก']].map(([k,t])=>`<label class="opt"><input type="radio" name="result" value="${k}" ${x.result===k?'checked':''}> ${t}</label>`).join('')}</fieldset><button class="btn gold">บันทึกผล</button></form>`)}
const curR=()=>S.d.reqs.find(r=>r.id===S.id);
async function copy(t){try{await navigator.clipboard.writeText(t);toast('คัดลอกแล้ว วางใน LINE ได้เลย')}catch(e){sheet(`<h2>ข้อความ LINE</h2><textarea class="cp" rows="14" readonly>${esc(t)}</textarea>`);$('#sheet .cp').select()}}
function lineText(){const M=S.month,R=S.d.reqs.filter(r=>M==='all'||r.created.slice(0,7)===M),t=sumU(R),L=S.d.reqs.filter(r=>open(r)).sort(order);
 return[`📋 จัดหารถตามที่ DC ร้องขอ ภายใน ${S.d.cfg.slaDays} ${dU()}`,`${M==='all'?'ทุกเดือน':mL(M)} (ณ ${dtL(S.d.now)})`,'',`ทัน ${S.d.cfg.slaDays} วัน: ${t.rate==null?'ยังไม่มีผล':t.rate.toFixed(2)+'% เกรด '+grade(t.rate)}`,`ร้องขอ ${t.qty} คัน · ได้แล้ว ${t.ok} · ค้าง ${t.miss} · เกินกำหนด ${t.over}`,'',L.length?'คำร้องที่ยังค้าง':'ไม่มีคำร้องค้าง',...L.map(r=>{const c=clock(r);return`${c[1]==='bad'?'🔴':c[1]==='warn'?'🟡':'🔵'} ${dcN(r.dc)} ${r.vtype} ${unit(r).miss} คัน · ${ST[r.status][0]} · ${c[0]}`})].join('\n')}
async function excel(){if(DEMO&&!window.XLSX)return toast('ต้นแบบนี้ดาวน์โหลดไม่ได้ ใช้ได้เมื่อขึ้นระบบจริง');if(!window.XLSX)await new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';s.onload=ok;s.onerror=no;document.head.appendChild(s)}).catch(()=>{});if(!window.XLSX)return toast('โหลดตัวสร้าง Excel ไม่ได้ ลองใหม่อีกครั้ง',1);
 const M=S.month,R=S.d.reqs.filter(r=>M==='all'||r.created.slice(0,7)===M).sort((a,b)=>a.id.localeCompare(b.id)),ids=new Set(R.map(r=>r.id)),X=XLSX.utils,wb=X.book_new(),by={};R.forEach(r=>(by[r.dc]=by[r.dc]||[]).push(r));const t=sumU(R),ck=(r,k)=>{const x=r.screen&&r.screen.checks&&r.screen.checks.find(c=>c.k===k);return x&&x.v!=null?x.v:''};
 const add=(n,a)=>{const s=X.aoa_to_sheet(a);s['!cols']=a[0].map((_,i)=>({wch:Math.min(40,Math.max(...a.map(r=>String(r[i]??'').length))+2)}));X.book_append_sheet(wb,s,n)};
 add('สรุป',[['DC','ร้องขอ','สรรหาแล้ว','ค้างสรรหา','ทัน '+S.d.cfg.slaDays+' วัน','เกินกำหนด','% ทัน'],...Object.entries(by).map(([k,L])=>{const u=sumU(L);return[dcN(k),u.qty,u.ok,u.miss,u.on,u.over,u.rate==null?'':+u.rate.toFixed(2)]}),['รวม',t.qty,t.ok,t.miss,t.on,t.over,t.rate==null?'':+t.rate.toFixed(2)]]);
 add('DC ร้องขอการสรรหา',[['เลขคำร้อง','วันที่ร้องขอ','DC ต้นทาง','เส้นทาง','จำนวน','ประเภทรถ','สาเหตุ','ต้นทุน %','รถใช้จริง/วัน','บิลต่อคัน % PA','สถานะ','ผลการพิจารณา','ครบกำหนด','ได้แล้ว','ผู้ร้องขอ'],...R.map(r=>[r.id,dL(r.created),dcN(r.dc),r.routeName,+r.qty,r.vtype,r.reason,ck(r,'cost'),ck(r,'plan'),ck(r,'load'),ST[r.status][0],r.decNote,dL(dueOf(r)),unit(r).ok,r.by])]);
 add('Data การสรรหา',[['เลขคำร้อง','ช่องทาง','ภาค','DC','วันที่ส่งชื่อ','ชื่อ','เบอร์โทร','ผลการติดต่อ','หมายเหตุ','วันที่มาสมัคร','วันที่เริ่มงาน','รหัส','ประเภทการจัดจ้าง','ผล','วันที่หาได้'],...S.d.cands.filter(c=>ids.has(c.req)).map(c=>[c.req,c.channel,dcZ(c.dc),dcN(c.dc),dL(c.added),c.name,c.phone,c.contact,c.contactNote,dL(c.applyAt),dL(c.workAt),c.code,c.hire,RES[c.result][0],dL(c.resultAt)])]);
 XLSX.writeFile(wb,'NIMEX-Car-Request-'+(M==='all'?'all':M)+'.xlsx')}

/* ---------- เหตุการณ์ ---------- */
const ACT={x:close,line:()=>copy(lineText()),xl:excel,back:()=>go(isDC()?'home':'reqs'),
 pass:()=>noteSheet('passf','ผ่าน เริ่มสรรหา','ข้อความถึง DC (ไม่บังคับ)','ยืนยันผ่าน'),rej:()=>noteSheet('rejf','ไม่ผ่าน ให้ปรับแผนกระจาย','เหตุผลและสิ่งที่ DC ต้องปรับ','ส่งกลับให้ DC',1),cancel:()=>noteSheet('canf','ยกเลิกคำร้อง '+S.id,'เหตุผล','ยืนยันยกเลิก'),
 edit:()=>{const r=curR();S.draft={...r,route:r.route||'-',edit:true};S.v='form';render();scrollTo(0,0)},
 add:()=>sheet(`<h2>เพิ่มรายชื่อ</h2><form id="addf">${fld('ชื่อผู้ขับ หรือทะเบียนรถเสริม','<input name="name" maxlength="100">',1)}${fld('เบอร์โทร','<input name="phone" type="tel">')}<div class="row2">${fld('ช่องทาง',`<select name="channel">${opts(['Fleet','OS'])}</select>`)}${fld('ประเภทการจัดจ้าง',`<select name="hire">${opts(S.d.hires,'','เลือก')}</select>`)}</div><button class="btn gold">ส่งให้ DC ติดต่อ</button></form>`),
 pick:()=>{const L=pool(curR().dc);sheet(`<h2>รายชื่อสำรองของ DC และภาคเดียวกัน</h2><div class="cl">${L.map(c=>pRow(c,`<button class="btn sm" data-take="${c.id}">ใช้รายนี้</button>`)).join('')||'<p class="empty">ไม่มีรายชื่อสำรองในภาคนี้ เพิ่มรายชื่อใหม่แทน</p>'}</div>`)},
 ref:async()=>{toast('กำลังดึงข้อมูล ใช้เวลาประมาณครึ่งนาที');const j=await act({a:'ref'});if(j&&!j.err){await sync(1);toast('ดึงข้อมูลแล้ว '+j.n+' DC');render()}},
 genall:async()=>{const j=await act({a:'dcs',gen:'all'},'สร้าง PIN แล้ว');if(j&&!j.err)render()},
 mails:async()=>{const m={};document.querySelectorAll('[data-mail]').forEach(i=>m[i.dataset.mail]=i.value);await act({a:'dcs',mail:m},'บันทึกอีเมลแล้ว')},
 theme:()=>{const dk=document.documentElement.dataset.theme==='dark'||(!document.documentElement.dataset.theme&&matchMedia('(prefers-color-scheme:dark)').matches),n=dk?'light':'dark';document.documentElement.dataset.theme=n;LS('creq-theme',n)},
 me:()=>sheet(`<h2>${esc(S.d.me.name)}</h2><p class="say">${isDC()?esc(S.d.me.dcName):isF()?'Fleet Planning':'ส่วนงานกระจาย'}</p><button class="btn alt" data-act="out">ออกจากระบบ</button>`),
 out:()=>{LS('creq-dc',null);try{sessionStorage.removeItem('nimex-admin-key')}catch(e){}S.cred=S.d=null;close();login()}};
document.addEventListener('click',async e=>{const b=e.target.closest('button,[data-dc]');if(!b){if(e.target.id==='ov')close();return}const D=b.dataset;
 if(D.go)go(D.go);else if(D.open){close();go('det',D.open)}else if(D.flt){S.flt=D.flt;render()}else if(D.fgo){S.flt=D.fgo;go('reqs')}else if(D.act)ACT[D.act]();else if(D.reply)replySheet(D.reply);
 else if(D.dc){S.q=D.dc;S.flt='all';go('reqs')}
 else if(D.gen){const j=await act({a:'dcs',gen:D.gen},'เปลี่ยน PIN แล้ว');if(j&&!j.err)render()}
 else if(D.take){const c=S.d.cands.find(x=>x.id===D.take),j=await act({a:'cand',id:S.id,c:{name:c.name,phone:c.phone,channel:c.channel,hire:c.hire}},'ส่งรายชื่อให้ DC แล้ว');if(j&&!j.err){close();render()}}
 else if(D.role){S.cred=DEMO.roles[D.role][1];S.d=null;S.v='home';S.flt='open';S.q=S.zone='';close();await sync(1);demoBar(D.role)}
 else if(D.lt){login(D.lt)}});
document.addEventListener('change',e=>{const t=e.target;if(t.id==='month'){S.month=t.value;render()}else if(t.id==='zone'){S.zone=t.value;render()}
 else if(t.id==='seed'&&t.files[0])t.files[0].text().then(async x=>{let s;try{s=JSON.parse(x)}catch(e){return toast('ไฟล์ไม่ถูกต้อง',1)}const j=await act({a:'seed',seed:s},'นำเข้าแล้ว');if(j&&!j.err){S.month='all';go('home')}});
 else if(t.form&&t.form.id==='fm'){const w=S.draft.vtype;readForm();if(t.name==='dc'||t.name==='vtype'&&w!==t.value)S.draft.route=S.draft.edit?S.draft.route:undefined;if(['dc','vtype','route'].includes(t.name)){if(t.name==='route')S.draft.edit=false;render()}else if(['reason','qty'].includes(t.name))formAfter()}});
document.addEventListener('input',e=>{if(e.target.id==='q'){S.q=e.target.value;const p=e.target.selectionStart;render();const q=$('#q');q.focus();q.setSelectionRange(p,p)}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#ov').hidden)close()});
document.addEventListener('submit',async e=>{e.preventDefault();const f=e.target,o=Object.fromEntries(new FormData(f)),done=async(b,m,cl=1)=>{const j=await act(b,m);if(j&&!j.err){if(cl)close();render()}return j};
 if(f.id==='fm'){readForm();const q=payload(),need=[[!q.dc,'dc'],[!S.draft.route&&!q.edit,'route'],[!String(q.routeName||'').trim(),S.draft.route==='-'?'routeName':'route'],[!(+q.qty>0),'qty'],[!q.reason,'reason'],[!q.by.trim(),'by'],[!q.mgr.trim(),'mgr']].find(x=>x[0]);
  if(need){const i=f.elements[need[1]];toast('กรอกช่องที่มีเครื่องหมาย * ให้ครบ',1);if(i)i.focus();return}LS('creq-me',{by:q.by,phone:q.phone,mgr:q.mgr});
  const send=force=>act({a:'submit',q,id:q.id||'',force},'ส่งคำร้องแล้ว');let j=await send(false);if(j&&j.err&&j.err.code==='dup'){const d=j.err.j.dup;$('#toast').hidden=true;sheet(`<h2>มีคำร้องเส้นทางนี้อยู่แล้ว</h2><p>${esc(d)} ยังไม่ปิด ถ้าเป็นคันเดียวกันให้คุยต่อในใบเดิม</p><div class="btns"><button class="btn" data-open="${esc(d)}">เปิดใบเดิม</button><button class="btn alt" id="force">ยื่นเพิ่มอีกคัน</button></div>`);$('#force').onclick=async()=>{const k=await send(true);if(k&&!k.err){close();go('det',k.id)}};return}
  if(j&&!j.err)go('det',j.id);return}
 if(f.id==='msgf'){if(o.text.trim()){const j=await done({a:'msg',id:S.id,text:o.text},'',0);if(j&&!j.err){const i=$('#msgf input');if(i&&innerWidth>700)i.focus()}}return}
 if(f.id==='passf')return done({a:'decide',id:S.id,pass:true,note:o.note},'เริ่มสรรหาแล้ว');if(f.id==='rejf')return done({a:'decide',id:S.id,pass:false,note:o.note},'ส่งกลับให้ DC แล้ว');if(f.id==='canf')return done({a:'cancel',id:S.id,note:o.note},'ยกเลิกแล้ว');
 if(f.id==='addf')return done({a:'cand',id:S.id,c:o},'ส่งรายชื่อให้ DC แล้ว');if(f.id==='repf')return done({a:'reply',cid:f.dataset.id,c:o},'บันทึกผลแล้ว');
 if(f.id==='cfgf'){const v={...o,autoPass:!!o.autoPass,notify:!!o.notify,steps:o.steps.split('\n'),grade:o.grade.split(/[^\d.]+/).filter(Boolean).map(Number)};return done({a:'cfg',v},'บันทึกแล้ว',0)}
 if(f.id==='logf'){const adm=!!o.key;S.cred=adm?{key:o.key,who:o.who}:{dc:o.dc,pin:o.pin,who:o.who};const m=$('#lm');m.textContent='กำลังตรวจรหัส…';try{S.d=await rpc({a:'sync'});if(adm)try{sessionStorage.setItem('nimex-admin-key',o.key)}catch(x){}else LS('creq-dc',S.cred);S.v='home';fromHash();render()}catch(x){S.cred=null;m.textContent=ERR[x.code]||'เข้าไม่สำเร็จ';m.className='msg badt'}}});
function fromHash(){const h=location.hash.slice(1);if(/^CR-/.test(h)&&S.d&&S.d.reqs.some(r=>r.id===h)){S.v='det';S.id=h}}

/* ---------- เข้าสู่ระบบ ---------- */
let DCS=null;async function login(t){t=t||(location.hash==='#admin'?'adm':'dc');$('#app').hidden=true;const b=$('#boot');b.hidden=false;
 if(t==='dc'&&!DCS&&API){b.innerHTML='<p>กำลังโหลด…</p>';try{DCS=(await(await fetch(API)).json()).dcs}catch(e){DCS=null}}
 b.innerHTML=`<div class="lgw"><img src="logo.png" alt="NIM Express และ SEAL Gold Chain"></div><h1>${t==='dc'?'DC ร้องขอรถ':'Fleet Planning'}</h1>${API?`<form id="logf">${t==='dc'?fld('DC',`<select name="dc" required>${opts(DCS||[],'','เลือก DC')}</select>`)+fld('ชื่อผู้ใช้งาน','<input name="who" autocomplete="name" required>')+fld('PIN ของ DC','<input name="pin" type="password" inputmode="numeric" autocomplete="current-password" required>'):fld('ชื่อผู้ใช้งาน','<input name="who" autocomplete="name">')+fld('รหัสผู้ดูแล','<input name="key" type="password" autocomplete="current-password" required>')}<button class="btn gold big">เข้าสู่ระบบ</button><p class="msg" id="lm" role="status">${t==='dc'&&!DCS?'โหลดรายชื่อ DC ไม่ได้ ลองเปิดหน้านี้ใหม่':''}</p></form><button class="lnk" data-lt="${t==='dc'?'adm':'dc'}">${t==='dc'?'เข้าสู่ระบบสำหรับ Fleet Planning':'เข้าสู่ระบบสำหรับ DC'}</button>`:'<p>ยังไม่ได้เชื่อมกับ Google Sheet ใส่ลิงก์ Apps Script ใน config.js ก่อน</p>'}`}
function demoBar(k){let d=$('#demo');if(!d){d=document.createElement('div');d.id='demo';$('#app').before(d)}d.innerHTML=`<span>ต้นแบบทดลอง ดูในมุมของ</span>${Object.entries(DEMO.roles).map(([i,[t]])=>`<button data-role="${i}" aria-pressed="${i===k}">${t}</button>`).join('')}`}
async function boot(){const t=LS('creq-theme');if(t)document.documentElement.dataset.theme=t;const c=$('#cover');if(c){const x=()=>c.remove();c.querySelector('button').onclick=x;c.querySelector('.fg').onclick=x}
 if(DEMO){S.cred=DEMO.roles.fleet[1];await sync(1);demoBar('fleet');return}
 const k=adminKey(),dc=LS('creq-dc');S.cred=(location.hash==='#admin'||!dc)&&k?{key:k}:location.hash==='#admin'?null:dc;if(!API||!S.cred)return login();
 try{S.d=await rpc({a:'sync'});fromHash();render()}catch(e){if(e.code==='net'){$('#boot').innerHTML='<p>'+ERR.net+'</p>';return}S.cred=null;login()}
 }
setInterval(()=>{if(!document.hidden&&S.d&&!S.busy)sync()},45000);
window.__creq={S,sumU,unit,dueOf,elapsed};boot()})();
