/* 계산 문제 모음 (#calc)
   기출 계산 문제 48개에서 숫자만 바꾼 고정 100문제(2026-12-01 선생님 결정). 데이터는 data/calc100.json(tools/build_calc100.py, 검산 tools/check_calc100.py).
   - 숫자와 단위를 한 칸에 함께 쓴다. 숫자는 정확히 맞아야 한다. 반올림 자리가 있는 문제는 입력을 그 자리에서 반올림해 정답과 같으면 맞음(더 길게 써도 됨). 단위는 같은 뜻의 표기를 모두 받는다.
     두 AI 검토 반영: 공통 1% 허용(calcOk)은 눈금 읽기·반올림을 틀려도 통과시켜 이 모음에는 쓰지 않는다.
   - 부호를 쓰라는 문제(sign)는 양수 답에도 + 를 써야 한다.
   - 숫자는 맞고 단위가 없거나 틀리면 오답으로 하고 따로 알려 준다.
   - 1~100 번호판(맞음·틀림 색), 처음부터·안 푼 것만·틀린 것만·섞어 풀기. 점수 화면 없이 한 문제씩. 기록은 이 기기에만 남는다.
   - 학습·CBT 문제은행과 섞지 않는다.
   index.html 의 도구($, esc, md, inline, setAct, shuffled, lsGet, lsSet, toast, clearAuto, timer, E, NAV, imeEnter)를 쓴다. */
"use strict";
const K_C100 = "gwp_c100";
let C1 = null;     // 데이터 {groups, units, items}
let CS = null;     // 기록 {res: {번호: "ok"|"no"}, q: 풀 번호 목록, pos: 지금 자리, mode, cur: {n, v, r} }
const C1MODE = {all: "처음부터", left: "안 푼 것만", wrong: "틀린 것만", mix: "섞어 풀기", one: "고른 번호부터"};

function c1Load(){const s=lsGet(K_C100);return s&&s.res&&typeof s.res==="object"?Object.assign({q:[],pos:0,mode:null,cur:null},s):{res:{},q:[],pos:0,mode:null,cur:null}}
function c1Save(){lsSet(K_C100,CS)}
/* 단위 비교용: 호환 문자(㎛·㎜·³·⁻¹)를 풀고, 띄어쓰기·대소문자·괄호를 지운다 */
const c1u = s => String(s||"").replace(/º/g,"°").normalize("NFKC").toLowerCase().replace(/[−–]/g,"-").replace(/[\s·⋅*]/g,"").replace(/^\[(.*)\]$|^\((.*)\)$|^（(.*)）$/,"$1$2$3").replace(/µ/g,"μ");   // 단위 전체를 감싼 괄호 한 쌍만 지운다
/* 입력을 숫자와 단위로 나눈다. 앞의 '약', '≈', '=' 는 무시. 숫자가 맨 앞에 없으면 null */
function c1Split(v){
  let s=String(v||"").replace(/º/g,"°").normalize("NFKC").trim().replace(/^(약|≈|=|답:?)\s*/,"").replace(/[−–]/g,"-").replace(/^([+-])\s+/,"$1");
  const m=s.match(/^([+-]?(?:\d{1,3}(?:,\d{3})+|\d+)?(?:[.,]\d+)?)(.*)$/);
  if(!m||!/\d/.test(m[1])||/^[\d.,]/.test(m[2]))return null;   // 숫자 부분 뒤에 숫자·쉼표·점이 남으면(0,020,000 등) 읽지 않는다
  let n=m[1];n=/^[+-]?[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(n)?n.replace(/,/g,""):n.replace(",",".");   // 1,500 → 1500, 0,12 → 0.12
  if(!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(n))return null;   // 바꾼 뒤에도 온전한 숫자여야 한다(0,020,000 → 거부)
  const x=parseFloat(n);if(isNaN(x))return null;
  return {x,n,unit:m[2].trim(),plus:/^\+/.test(m[1])}}
/* 숫자 비교: 반올림 자리가 있으면 입력을 그 자리에서 반올림해 정답과 같은지, 없으면 같은 값 */
function c1NumOk(x,it,n){const v=it.value,a=String(n||x).replace(/^[+-]/,""),sg=x<0?-1:1;
  // 입력한 십진 글자 그대로 자리를 옮겨 반올림한다(이진 소수 오차로 경계값이 넘어가지 않게)
  if(it.round!=null){const y=sg*Number(Math.round(Number(a+"e"+it.round))+"e-"+it.round);return Math.abs(y-v)<=1e-12*Math.max(1,Math.abs(v))}
  return Math.abs(x-v)<=1e-12*Math.max(1,Math.abs(v))}
function c1Grade(it,v){
  const p=c1Split(v);if(!p)return null;
  const numOk=c1NumOk(p.x,it,p.n);
  const signOk=!(it.sign&&it.value>0&&!p.plus);
  const al=(C1.units[it.unit]||[it.unit]).map(c1u);
  const u=c1u(p.unit),unit=!u?"none":al.includes(u)?"ok":"bad";
  return {numOk,unit,signOk,ok:numOk&&signOk&&unit==="ok"}}
const c1Num = x => {const r=+(+x).toPrecision(12);return String(r).replace("-","−")};
const c1Ans = it => (it.sign&&it.value>0?"+":"")+c1Num(it.value)+" "+it.unit;

function startCalc(){
  clearAuto();clearInterval(timer);E=null;setAct([]);$("hdr").innerHTML="";
  CS=c1Load();
  if(C1)return c1Route();
  $("main").innerHTML='<div class="card">문제를 불러오고 있습니다.</div>';const my=NAV;
  fetch("data/calc100.json").then(r=>r.json()).then(d=>{C1=d;if(my===NAV)c1Route()})
    .catch(()=>{if(my!==NAV)return;$("main").innerHTML='<div class="card">문제를 불러오지 못했습니다. 새로고침해 주십시오.</div>';setAct([{t:"처음 화면",g:1,f:()=>{location.hash=""}}])})}
function c1Route(){if(CS.cur&&CS.q.length)c1Show();else c1List()}
function c1Head(){$("hdr").innerHTML=`<div class="c1h"><b>계산 문제 모음</b><span>${CS.q.length&&CS.mode?esc(C1MODE[CS.mode])+" · "+(Math.min(CS.pos+1,CS.q.length))+" / "+CS.q.length:"100문제"}</span></div>`}

/* 번호판: 묶음별 번호, 맞음·틀림 색 */
function c1List(msg){
  c1Head();window.scrollTo(0,0);
  const items=C1.items,res=CS.res;
  const ok=items.filter(it=>res[it.n]==="ok").length,no=items.filter(it=>res[it.n]==="no").length,left=items.length-ok-no;
  const going=CS.q.length&&CS.pos<CS.q.length;
  let h=`<div class="card">${msg?`<p class="c1msg">${esc(msg)}</p>`:""}<div class="c1sum"><span class="ok">맞음 ${ok}</span><span class="no">틀림 ${no}</span><span>안 푼 것 ${left}</span></div>`;
  h+=`<div class="c1modes">${going?`<button class="btn sel" data-cm="go"><b>이어 풀기</b><small>${esc(C1MODE[CS.mode])} · ${CS.q[CS.pos]}번부터</small></button>`:""}
    <button class="btn" data-cm="all"><b>처음부터</b><small>1번부터 100번까지</small></button>
    <button class="btn" data-cm="left"${left?"":" disabled"}><b>안 푼 것만</b><small>${left}문제</small></button>
    <button class="btn" data-cm="wrong"${no?"":" disabled"}><b>틀린 것만</b><small>${no}문제</small></button>
    <button class="btn" data-cm="mix"><b>섞어 풀기</b><small>100문제를 무작위 순서로</small></button></div>`;
  h+=`<p class="muted">답은 숫자와 단위를 함께 씁니다. 예: 250 m/min<br>아래 번호를 누르면 그 번호부터 끝까지 차례로 풉니다.</p></div>`;
  C1.groups.forEach((g,gi)=>{const its=items.filter(it=>it.g===gi);if(!its.length)return;
    h+=`<h3 class="c1g">${esc(g)} <small>${its[0].n}~${its[its.length-1].n}번</small></h3><div class="qnav">${its.map(it=>`<button class="${res[it.n]||""}" data-cn="${it.n}" aria-label="${it.n}번${res[it.n]==="ok"?" 맞음":res[it.n]==="no"?" 틀림":""}">${it.n}</button>`).join("")}</div>`});
  h+=`<div class="foot"><button id="c1Reset">기록 지우기</button> · <button id="c1Home">처음 화면</button></div>`;
  $("main").innerHTML=h;
  $("c1Home").onclick=()=>{location.hash=""};
  $("c1Reset").onclick=()=>{if(!confirm("계산 문제 모음 기록을 모두 지우시겠습니까?"))return;CS={res:{},q:[],pos:0,mode:null,cur:null};c1Save();c1List()};
  $("main").querySelectorAll("[data-cm]").forEach(b=>b.onclick=()=>{const m=b.dataset.cm;if(m==="go")return c1Go();c1Start(m)});
  $("main").querySelectorAll("[data-cn]").forEach(b=>b.onclick=()=>c1Start("one",+b.dataset.cn));
  setAct([{t:"처음 화면",g:1,f:()=>{location.hash=""}}])}
function c1Start(mode,from){
  const all=C1.items.map(it=>it.n);let q;
  if(mode==="left")q=all.filter(n=>!CS.res[n]);
  else if(mode==="wrong")q=all.filter(n=>CS.res[n]==="no");
  else if(mode==="mix")q=shuffled(all);
  else if(mode==="one")q=all.filter(n=>n>=from);   // 고른 번호부터 끝까지 차례로
  else q=all;
  if(!q.length)return c1List("고를 문제가 없습니다.");
  CS.mode=mode;CS.q=q;CS.pos=0;CS.cur=null;c1Go()}
function c1Go(){
  if(CS.pos>=CS.q.length){CS.q=[];CS.pos=0;CS.cur=null;c1Save();return c1List("고른 문제를 모두 풀었습니다.")}
  if(!CS.cur||CS.cur.n!==CS.q[CS.pos])CS.cur={n:CS.q[CS.pos]};
  c1Save();window.scrollTo(0,0);c1Show()}
function c1Item(n){return C1.items.find(it=>it.n===n)}
function c1Show(){
  const c=CS.cur,it=c1Item(c.n);if(!it){CS.cur=null;CS.q=[];c1Save();return c1List()}
  c1Head();
  const done=c.r!=null;
  let h=`<div class="card"><div class="meta"><span>${it.n}번</span><span>${esc(C1.groups[it.g])}</span>${CS.res[it.n]&&!done?`<span class="re">전에 ${CS.res[it.n]==="ok"?"맞음":"틀림"}</span>`:""}</div>`;
  h+=`<div class="stem">${md(it.stem.split("\n"))}</div>`;
  h+=`<div class="inp"><input id="c1in" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="숫자와 단위 (예: 250 m/min)" ${done?`value="${esc(c.v)}" disabled`:""}></div>`;
  if(!done)h+=`<p class="muted c1tip">${it.round!=null&&/반올림/.test(it.stem)?(it.round===0?"반올림해 정수로 씁니다. ":`반올림해 소수 ${["","첫째","둘째","셋째"][it.round]} 자리까지 씁니다. `):""}숫자 뒤에 한 칸 띄우고 단위를 씁니다. 소수점은 점(.)으로 씁니다.</p>`;
  if(done)h+=c1Fb(it,c);
  h+=`</div><div class="foot"><button id="c1List">번호판</button> · <button id="c1Home">처음 화면</button></div>`;
  $("main").innerHTML=h;
  $("c1Home").onclick=()=>{location.hash=""};
  $("c1List").onclick=()=>c1List();
  const last=CS.pos>=CS.q.length-1;
  if(done){setAct([{t:"번호판",g:1,f:()=>c1List()},{t:last?"마치기":"다음 문제",f:()=>{CS.pos++;CS.cur=null;c1Go()}}]);return}
  const el=$("c1in"),go=()=>{const v=el.value.trim();if(v)c1Answer(v)};
  el.onkeydown=e=>{if(e.key==="Enter"&&!imeEnter(e)){e.preventDefault();go()}};
  setAct([{t:"번호판",g:1,f:()=>c1List()},{t:"제출",f:go}]);el.focus({preventScroll:true})}
function c1Answer(v){
  const c=CS.cur,it=c1Item(c.n);if(c.r!=null)return;
  const g=c1Grade(it,v);
  if(!g){alert("숫자를 먼저 쓰고 그 뒤에 단위를 씁니다. 예: 250 m/min");return}
  c.v=v;c.r=g.ok?"ok":!g.numOk?"no":!g.signOk?"nosign":g.unit==="none"?"nounit":"badunit";
  CS.res[it.n]=g.ok?"ok":"no";c1Save();if(g.ok)toast();c1Show();
  const fb=$("main").querySelector(".verdict");if(fb)fb.scrollIntoView({behavior:"smooth",block:"center"})}
function c1Fb(it,c){
  const ok=c.r==="ok";
  const why={nounit:"숫자는 맞았지만 단위를 쓰지 않았습니다.",badunit:"숫자는 맞았지만 단위가 틀렸습니다.",nosign:"숫자는 맞았지만 + 부호를 쓰지 않았습니다."}[c.r];
  let h=`<div class="verdict ${ok?"ok":"no"}">${ok?"정답":"오답"}</div>`;
  h+=`<div class="ex">${why?`<p class="c1why">${esc(why)}</p>`:""}<h4>정답</h4><div class="ans">${esc(c1Ans(it))}</div><h4>풀이</h4>`;
  h+=`<div class="c1steps">${it.steps.map(s=>{const m=s.match(/^([^:]{1,8}):\s*(.*)$/);return m?`<div><b>${esc(m[1])}</b><span>${inline(m[2])}</span></div>`:`<div><span>${inline(s)}</span></div>`}).join("")}</div>`;
  return h+`</div>`}
