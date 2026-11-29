/* 단답형 연습 (#short)
   문제은행 1160문항을 개념별로 겹치지 않게 다시 쓴 단답형 문항(data/short.json)을 20문항씩 무작위로 푼다.
   한 문제씩 입력하면 바로 채점하고 해설을 보여 준다. 기록은 이 기기에만 남고 시트로 보내지 않는다
   (학생이 '맞음으로 표시'한 답과 '이 문제 신고'만 신고 탭으로 간다. 이름은 보내지 않는다).
   index.html 의 도구($, esc, md, inline, setAct, norm, shortOk, calcOk, lsGet, lsSet, post, suggestAnswer, imeEnter, rint, shuffled, toast, openSheet, sheetTop)를 그대로 쓴다. */
"use strict";
const K_SHORT = "gwp_short1", SH_N = 20;
let SH = null, SQ = null;   // SH: 단답형 문항 묶음, SQ: 지금 상태
/* seen: 이번 바퀴에 낸 문항(다 돌면 비운다), res: 문항별 마지막 결과(누적 풀이 수는 res로 센다) */
function shLoad(){return Object.assign({seen:[],res:{},r:null},lsGet(K_SHORT)||{})}
let shWarned=false;
function shSave(){if(!lsSet(K_SHORT,SQ)&&!shWarned){shWarned=true;alert("이 기기에 기록을 저장하지 못했습니다. 저장 공간이 부족하거나 사생활 보호 모드일 수 있습니다.")}}
function shById(id){return SH.byId[id]}
function shNumText(it){return it.a[0]+(it.unit?" "+it.unit:"")}
function startShort(){
  clearAuto();clearInterval(timer);E=null;$("hdr").innerHTML="";setAct([]);
  if(SH)return shResume();
  $("main").innerHTML='<div class="card">문항을 불러오는 중입니다.</div>';const my=NAV;
  fetch("data/short.json").then(r=>r.json()).then(d=>{
    SH={items:d.items,byId:{}};d.items.forEach(it=>SH.byId[it.id]=it);
    if(my===NAV)shResume()})
  .catch(()=>{if(my!==NAV)return;$("main").innerHTML='<div class="card">문항을 불러오지 못했습니다. 새로고침해 주십시오.</div>';
    setAct([{t:"처음 화면",g:1,f:()=>{location.hash=""}}])})}
function shResume(){
  SQ=shLoad();SQ.seen=SQ.seen.filter(shById);
  const r=SQ.r;
  if(r&&r.ids&&r.ids.every(shById)&&r.i<r.ids.length)return shShow();
  if(r&&r.ids&&r.ids.every(shById)&&r.i>=r.ids.length)return shDone();
  shNewRound()}
/* 새 20문항: 아직 안 푼 문항에서 먼저 뽑고, 모자라면 한 바퀴를 마친 것으로 보고 나머지에서 채운다 */
function shNewRound(){
  const seen=new Set(SQ.seen);let left=SH.items.filter(it=>!seen.has(it.id)).map(it=>it.id);
  let ids=shuffled(left).slice(0,SH_N);
  if(ids.length<SH_N){SQ.seen=[];const pick=new Set(ids);
    ids=ids.concat(shuffled(SH.items.map(it=>it.id).filter(id=>!pick.has(id))).slice(0,SH_N-ids.length))}
  SQ.r={ids,i:0,g:[],mine:[],self:[]};shSave();shShow()}
function shShow(){
  const r=SQ.r,it=shById(r.ids[r.i]);
  let h=`<div class="card"><div class="meta"><span>단답형</span><span>${SH_N}문항 중 ${r.i+1}번</span>${it.cnt?`<span class="re">기출·모의 ${it.cnt}회</span>`:""}</div>`;
  h+=`<div class="stem">${md(it.q)}</div>${it.fig?`<a href="${esc(it.fig)}" target="_blank" rel="noopener"><img class="fig" src="${esc(it.fig)}" alt="문항 그림" loading="lazy"></a><div class="figcap">누르면 크게 볼 수 있습니다</div>`:""}`;
  h+=`<div class="inp"><input id="in" autocomplete="off" autocapitalize="off" placeholder="${it.num!=null?"숫자 입력(단위를 써도 됩니다)":"답 입력"}">${it.unit?`<span class="unit">${esc(it.unit)}</span>`:""}</div><div id="fb"></div></div>`;
  h+=`<div class="foot"><button id="repBtn">이 문제 신고</button> · <button id="resetBtn">기록 지우기</button> · <button id="homeBtn">처음 화면</button></div>`;
  $("main").innerHTML=h;window.scrollTo(0,0);
  $("homeBtn").onclick=()=>{location.hash=""};$("resetBtn").onclick=shReset;$("repBtn").onclick=()=>shReport(it);
  const el=$("in"),go=()=>{const v=el.value.trim();if(!v||SQ.r.g[SQ.r.i]!=null)return;shGrade(it,v)};
  el.onkeydown=e=>{if(e.key==="Enter"&&!imeEnter(e)){e.preventDefault();go()}};
  // 채점한 뒤 화면을 나갔다 돌아왔으면 저장된 답과 해설을 다시 보여 준다
  if(r.g[r.i]!=null)return shFeedback(it,true);
  setAct([{t:"제출",f:go}]);el.focus()}
/* 숫자 답: 값이 정답과 같아야 한다(12.4와 12.40은 같음, 허용 오차 없음 — 근삿값 문항은 지문에 반올림 자리를 적었다).
   단위를 쓰면 문항의 단위(또는 같은 뜻의 표기)여야 하고, 괄호 안 단위도 검사한다 */
const SH_UNIT={"°":["도","deg"],"℃":["도","°c"],"μm":["um","µm","미크론","마이크로미터"],"cm³/min":["cm3/min","cm³/분","cm3/분"],"초":["s","sec"],"분":["min"],"mm/날":["mm/tooth","mm/t"],"mm/rev":["mm/회전","mm/r"],"m/min":["m/분"],"mm/min":["mm/분"],"rpm":["회/분","rev/min","min-1"],"번째":["번"],"등급":["급"],"%":["퍼센트"]};
const shUnit=s=>String(s||"").toLowerCase().normalize("NFC").replace(/[\s()（）\[\]]/g,"");
function shNumOk(it,v){
  // 세 자리마다 찍은 쉼표만 지운다. 그 밖의 쉼표가 남으면 틀림
  const s=String(v).replace(/(\d),(?=\d{3}(\D|$))/g,"$1").replace(/[−–]/g,"-").trim();
  if(s.includes(","))return false;
  const m=s.match(/[-+]?\d*\.?\d+(e[-+]?\d+)?/i);
  if(!m)return false;
  const num=parseFloat(m[0]),rest=shUnit(s.slice(0,m.index)+s.slice(m.index+m[0].length));
  if(rest){const u=shUnit(it.unit);if(!u||(rest!==u&&!(SH_UNIT[it.unit]||[]).some(x=>shUnit(x)===rest)))return false}
  return Math.abs(num-it.num)<1e-9}
/* CNC 지령(raw)은 소수점·주소를 살려 비교하고(띄어쓰기와 끝의 ; 만 무시), cs 문항은 대소문자를 구분한다 */
const shRaw=s=>String(s||"").normalize("NFC").replace(/\s/g,"").replace(/;+$/,"").toUpperCase();
const shCase=s=>String(s||"").normalize("NFC").replace(/\s/g,"");
function shOk(it,v){
  if(it.num!=null)return shNumOk(it,v);
  if(it.raw)return it.a.some(a=>shRaw(a)===shRaw(v));
  if(it.cs)return it.a.some(a=>shCase(a)===shCase(v));
  return shortOk(v,it.a)}
function shGrade(it,v){
  const r=SQ.r,ok=shOk(it,v);r.g[r.i]=ok?"o":"x";r.mine[r.i]=v;
  SQ.res[it.id]=r.g[r.i];if(!SQ.seen.includes(it.id))SQ.seen.push(it.id);
  shSave();if(ok)toast();shFeedback(it,false)}
function shFeedback(it,again){
  const r=SQ.r,i=r.i,g=r.g[i],self=!!r.self[i],mine=r.mine[i]||"";
  const el=$("in");if(el){el.value=mine;el.disabled=true}
  let h=`<div class="verdict ${g==="o"||self?"ok":"no"}">${self?"스스로 맞음 처리":g==="o"?"정답":"오답"}</div>`;
  if(mine)h+=`<div class="mine">내 답: ${esc(mine)}</div>`;
  h+=`<div class="ex"><h4>정답</h4><div class="ans">${esc(shNumText(it))}</div>`;
  const alts=it.num!=null?[]:it.a.slice(1).filter(a=>norm(a)!==norm(it.a[0]));
  if(alts.length)h+=`<h4>다음 답도 정답으로 인정합니다</h4><div>${alts.map(esc).join(", ")}</div>`;
  h+=`<h4>해설</h4>${md(it.ex)}</div>`;
  $("fb").innerHTML=h;
  const next=()=>{SQ.r.i++;shSave();if(SQ.r.i>=SQ.r.ids.length)shDone();else shShow()};
  const acts=[{t:i+1<r.ids.length?"다음 문제":"결과 보기",f:next}];
  // 글자 답이 뜻은 맞는데 표기가 달라 틀림이 된 경우만 스스로 맞음 처리를 연다(숫자 답은 고칠 수 없음)
  if(g!=="o"&&it.num==null)acts.unshift(self?{t:"되돌리기",g:1,f:()=>shSelf(it,false)}:{t:"맞음으로 표시",g:1,f:()=>shSelf(it,true)});
  setAct(acts);if(!again)$("fb").querySelector(".verdict")?.scrollIntoView({behavior:"smooth",block:"start"})}
function shSelf(it,on){
  const r=SQ.r;r.self[r.i]=on;SQ.res[it.id]=on?"o":"x";shSave();
  if(on)suggestAnswer(it,r.mine[r.i]||"","단답형 연습");
  shFeedback(it,true)}
function shDone(){
  const r=SQ.r,okAt=k=>r.g[k]==="o"||!!r.self[k];
  const ok=r.ids.filter((_,k)=>okAt(k)).length,wrong=r.ids.map((id,k)=>({it:shById(id),k})).filter(x=>!okAt(x.k));
  let h=`<div class="card done"><h2>${SH_N}문항을 모두 풀었습니다</h2><div class="stats"><div><b>${ok}</b>맞음</div><div><b>${r.ids.length-ok}</b>틀림</div></div></div>`;
  if(wrong.length)h+=`<div class="card" style="margin-top:12px"><h3 style="margin:0 0 8px">틀린 문항 다시 보기</h3><ul class="sh-wrong">${wrong.map(x=>`<li><div>${inline(x.it.q)}</div><div class="muted">정답: ${esc(shNumText(x.it))}${r.mine[x.k]?` · 내 답: ${esc(r.mine[x.k])}`:""}</div></li>`).join("")}</ul></div>`;
  const total=SH.items.length,done=SH.items.filter(x=>SQ.res[x.id]).length;
  h+=`<p class="muted" style="text-align:center;margin-top:12px">전체 ${total}문항 중 ${done}문항을 풀었습니다. 새 20문항은 아직 풀지 않은 문항에서 먼저 뽑습니다.</p>`;
  $("main").innerHTML=h;window.scrollTo(0,0);
  setAct([{t:"처음 화면",g:1,f:()=>{location.hash=""}},{t:"새 20문항",f:shNewRound}])}
function shReset(){if(!confirm("단답형 연습 기록을 모두 지우시겠습니까?"))return;SQ={seen:[],res:{},r:null};shSave();shNewRound()}
/* 이 문제 신고: 학습 화면과 같은 신고 탭으로 보낸다(이름은 보내지 않는다) */
const SH_REP_BUSY=new Set();   // 응답 전에 창을 닫았다 다시 열어도 같은 신고를 두 번 보내지 않는다
function shReport(it){
  const sent=lsGet(K_REPORT)||[];
  let h=sheetTop("이 문제 신고");
  if(sent.includes(it.id))h+=`<p>이 문제는 이미 알렸습니다.</p>`;
  else if(SH_REP_BUSY.has(it.id))h+=`<p>이 문제의 신고를 보내는 중입니다.</p>`;
  else if(!SHEET_URL)h+=`<p>아직 알림을 받을 곳이 연결되지 않았습니다. 선생님께 직접 말씀해 주십시오.</p>`;
  else h+=`<p>문제, 정답, 해설 중 이상한 곳을 짧게 적으면 선생님께 전해집니다. 이름은 보내지 않습니다.</p>
    <div class="inp"><textarea id="repMemo" maxlength="100" placeholder="예: 이 답도 맞는 것 같습니다 (적지 않아도 됩니다)"></textarea></div>
    <div class="act"><button id="repSend">보내기</button></div>`;
  openSheet(h,"이 문제 신고");
  const s=$("repSend");if(s)s.onclick=()=>{if(SH_REP_BUSY.has(it.id))return;SH_REP_BUSY.add(it.id);s.disabled=true;s.textContent="보내는 중…";
    post({kind:"report",id:it.id,shown:"단답형 연습",memo:($("repMemo").value||"").slice(0,100),at:new Date().toISOString(),ver:VER}).then(ok=>{
      SH_REP_BUSY.delete(it.id);
      if(ok){const s2=lsGet(K_REPORT)||[];if(!s2.includes(it.id))s2.push(it.id);lsSet(K_REPORT,s2)}
      if(!s.isConnected)return;
      if(ok)s.parentNode.outerHTML="<p>보냈습니다.</p>";
      else{s.disabled=false;s.textContent="다시 보내기"}})}}
