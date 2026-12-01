/* 단위 환산 연습 (#unit)
   기우제반 문제를 풀 때 실제로 바뀌는 단위만 연습한다(2026-12-01 선생님 결정).
   - 묶음: 길이(m·mm·μm), 시간(분·초, 회전수와 시간), 속도(m/min·mm/min), 부피(cm³·mm³), 곱해서 생기는 단위(mm/rev×rpm 등)
   - 형태: 바로 환산(숫자 입력, 1% 오차 허용), 곱한 결과의 단위(단추), 환산 계수(×1000 ÷1000 ×60 ÷60 단추),
     판 끝 '이어 풀기'(기출 계산형 한 문제를 단위만 따라가며 단계별로 푼다, π=3.14)
   - 한 판 10문제, 숫자는 매번 새로 뽑는다(기출에 나오는 크기 범위). 기록은 이 기기에만 남고 시트로 보내지 않는다.
   - 환산표를 보고 맞힌 문항은 따로 센다. 틀린 문제 다시 풀기는 점수에 더하지 않는다.
   index.html 의 도구($, esc, md, inline, setAct, rint, shuffled, lsGet, lsSet, toast, openSheet, closeSheet, sheetTop, clearAuto, timer, E, NAV)를 쓴다. */
"use strict";
const K_UNIT = "gwp_unit1", UN_N = 10;
let UQ = null;   // {r: 지금 판, stat: {묶음: {n, ok, okh}}}
const UG = [
  {k:"len", t:"길이", d:"m와 mm, mm와 μm"},
  {k:"time", t:"시간", d:"분과 초, 회전수와 시간"},
  {k:"spd", t:"속도", d:"m/min과 mm/min"},
  {k:"vol", t:"부피", d:"cm³와 mm³"},
  {k:"mul", t:"곱해서 생기는 단위", d:"mm/rev × rpm, mm/날 × 날수 × rpm, π × D × N"}];
const UGT = Object.fromEntries(UG.map(g => [g.k, g.t]));
const PI = 3.14;
const upick = a => a[rint(a.length)];
const r12 = x => +(+x).toPrecision(12);
const fmtN = x => String(r12(x));
/* 정답 보이기: 끝자리가 딱 떨어지면 그대로, 아니면 '약'과 네 자리 */
function fmtA(x){const e=r12(x),s=+e.toPrecision(6);return Math.abs(e-s)<=1e-9*Math.max(1,Math.abs(e))?String(s):"약 "+(+e.toPrecision(4))}
const eqA = x => {const t=fmtA(x);return t.startsWith("약 ")?"≈ "+t.slice(2):"= "+t};
const unumOk = (a, x) => Math.abs(x - a) <= Math.abs(a) * 0.01 + 1e-12;
/* 숫자 읽기: 입력 전체가 숫자(뒤에 단위 글자는 허용)여야 한다. '1/2', '2.56e-' 같은 것은 읽지 않는다.
   세 자리 쉼표(1,500)는 지우고, 남은 쉼표 하나는 소수점으로 본다(0,12 → 0.12) */
function unumStr(v){
  let s=String(v).trim().replace(/[−–]/g,"-").replace(/(\d),(?=\d{3}(?!\d))/g,"$1");
  if((s.match(/,/g)||[]).length===1)s=s.replace(",",".");
  const m=s.match(/^([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)\s*(.*)$/i);
  if(!m)return null;
  const rest=m[2];
  if(rest&&(/^[\d.,\/+\-*×÷=]/.test(rest)||/^e[-+]?$/i.test(rest)))return null;
  return m[1]}
function uparse(v){const s=unumStr(v);return s==null?NaN:parseFloat(s)}
/* 채점: 1% 오차 안이면 정답. 아주 작은 값(0.000256)은 학생이 쓴 자리에서 바르게 반올림했으면(유효 숫자 2개 이상) 정답 */
function uok(a,v){
  const s=unumStr(v);if(s==null)return false;const x=parseFloat(s);if(!isFinite(x))return false;
  if(unumOk(a,x))return true;
  if(/e/i.test(s))return false;
  const digits=s.replace(/^[-+]/,""),dec=(digits.split(".")[1]||"").length,sig=digits.replace(".","").replace(/^0+/,"").length;
  return sig>=2&&Math.abs(x-a)<=0.5*Math.pow(10,-dec)+1e-12}

/* ---------- 문항 만들기 ----------
   문항 = {g, intro, src?, chain?, steps:[단계]}
   단계 = {k:"num", p, a, u, alts:[[값, 실수 이름]], ex} | {k:"fac"|"unit", p, a, ch:[보기], why:{보기: 실수 이름}, ex} */
const FAC = ["× 1000", "÷ 1000", "× 60", "÷ 60"];
function facWhy(a){
  const o={};FAC.forEach(c=>{if(c===a)return;
    const k1=/1000/.test(a),k2=/1000/.test(c);
    const turn=(a[0]!==c[0])?" 곱하기와 나누기도 거꾸로다.":"";
    o[c]=k1===k2?"곱하기와 나누기를 거꾸로 골랐다":k1?"여기서 바뀌는 것은 길이나 부피라 1000이 필요한데, 분과 초 사이의 60을 골랐다."+turn:"여기서 바뀌는 것은 분과 초라 60이 필요한데, 1000을 골랐다."+turn});
  return o}
const FX = {
  "mm>m":["÷ 1000","1 m = 1000 mm다. 작은 단위(mm)에서 큰 단위(m)로 가면 숫자가 작아지므로 1000으로 나눈다."],
  "m>mm":["× 1000","1 m = 1000 mm다. 큰 단위(m)에서 작은 단위(mm)로 가면 숫자가 커지므로 1000을 곱한다."],
  "μm>mm":["÷ 1000","1 mm = 1000 μm다. μm에서 더 큰 단위인 mm로 가면 숫자가 작아지므로 1000으로 나눈다."],
  "mm>μm":["× 1000","1 mm = 1000 μm다. mm에서 더 작은 단위인 μm로 가면 숫자가 커지므로 1000을 곱한다."],
  "분>초":["× 60","1분 = 60초다. 분을 초로 바꾸면 숫자가 커지므로 60을 곱한다."],
  "초>분":["÷ 60","1분 = 60초다. 초를 분으로 바꾸면 숫자가 작아지므로 60으로 나눈다."],
  "mm/min>m/min":["÷ 1000","'/min'(1분마다)은 그대로 두고 길이만 mm에서 m로 바꾼다. 1 m = 1000 mm이므로 1000으로 나눈다."],
  "m/min>mm/min":["× 1000","'/min'(1분마다)은 그대로 두고 길이만 m에서 mm로 바꾼다. 1 m = 1000 mm이므로 1000을 곱한다."],
  "cm³>mm³":["× 1000","1 cm = 10 mm이므로 1 cm³ = 10 mm × 10 mm × 10 mm = 1000 mm³다. 1000을 곱한다."],
  "mm³>cm³":["÷ 1000","1 cm³ = 10 mm × 10 mm × 10 mm = 1000 mm³다. mm³에서 cm³로 가면 숫자가 작아지므로 1000으로 나눈다."],
  "cm³/min>mm³/min":["× 1000","'/min'은 그대로 두고 부피만 바꾼다. 1 cm³ = 10 × 10 × 10 = 1000 mm³이므로 1000을 곱한다."],
  "mm³/min>cm³/min":["÷ 1000","'/min'은 그대로 두고 부피만 바꾼다. 1 cm³ = 1000 mm³이므로 1000으로 나눈다."]};
function fstep(p,key){const [a,ex]=FX[key];return {k:"fac",p,a,ch:FAC,why:facWhy(a),ex}}
function nstep(p,a,u,ex,alts){return {k:"num",p,a:r12(a),u,ex,alts:(alts||[]).map(([v,w])=>[r12(v),w])}}
const UPOOL = ["mm/min","m/min","mm/rev","mm/날","rpm","분","초","mm","μm","mm³/min","cm³/min"];
function ustep(p,a,ex,pool){
  const ch=shuffled([a].concat(shuffled((pool||UPOOL).filter(x=>x!==a)).slice(0,3)));
  return {k:"unit",p,a,ch,why:{},ex}}
const one = (g, s) => ({g, intro:s.p, steps:[Object.assign({}, s, {p:""})]});
/* 바로 환산 한 문제: from→to, 곱하거나 나눌 수(f), 흔한 실수 */
function conv(g,x,from,to,key,f,alts){
  const a=f>0?x*f:x/-f,[op,ex]=FX[key];
  return one(g,nstep(`${fmtN(x)} ${from} = (    ) ${to}`,a,to,[ex,`- ${fmtN(x)} ${op} = ${fmtN(a)} ${to}`],alts))}

const UGEN = {
  len:{
    num:[
      ()=>{const x=upick([1500,2500,3140,4710,6280,12560,750,300]);return conv("len",x,"mm","m","mm>m",-1000,[[x*1000,"1000으로 나눌 것을 곱했다"],[x/100,"1 m를 100 mm로 잘못 알았다"],[x/10,"1 m를 10 mm로 잘못 알았다"]])},
      ()=>{const x=upick([0.5,1.2,2.5,0.314,3.14,0.08,0.15]);return conv("len",x,"m","mm","m>mm",1000,[[x/1000,"1000을 곱할 것을 나눴다"],[x*100,"1 m를 100 mm로 잘못 알았다"]])},
      ()=>{const x=upick([0.32,0.256,0.8,1.6,3.2,6.3,12.5,25]);return conv("len",x,"μm","mm","μm>mm",-1000,[[x*1000,"1000으로 나눌 것을 곱했다"],[x/100,"1 mm를 100 μm로 잘못 알았다"]])},
      ()=>{const x=upick([0.01,0.02,0.03,0.04,0.005,0.001,0.05]);return conv("len",x,"mm","μm","mm>μm",1000,[[x/1000,"1000을 곱할 것을 나눴다"],[x*100,"1 mm를 100 μm로 잘못 알았다"]])}],
    fac:[
      ()=>one("len",fstep("mm 단위 값을 m 단위로 바꾸려면?","mm>m")),
      ()=>one("len",fstep("m 단위 값을 mm 단위로 바꾸려면?","m>mm")),
      ()=>one("len",fstep("μm 단위 값을 mm 단위로 바꾸려면?","μm>mm")),
      ()=>one("len",fstep("mm 단위 값을 μm 단위로 바꾸려면?","mm>μm"))],
    unit:[
      ()=>one("len",ustep("옵티컬 플랫의 평면도 F = (λ/2) × (b/a)에서 빛의 파장 λ를 μm로 넣으면 F의 단위는? (b/a는 단위가 없다)","μm",["b/a는 길이를 길이로 나눈 비율이라 단위가 없다. λ의 단위가 그대로 남는다.","- (λ/2)[μm] × (b/a) → μm"],["μm","mm","m","mm/min"])),
      ()=>one("len",ustep("치수 공차 = 위 치수 허용차 − 아래 치수 허용차에서 두 허용차가 mm로 적혀 있으면 공차의 단위는?","mm",["같은 단위끼리 빼면 단위가 그대로 남는다.","- mm − mm → mm"],["mm","μm","m","mm/rev"]))]},
  time:{
    num:[
      ()=>{const x=upick([0.002,0.005,0.01,0.12,0.25,0.4,0.5,1.5,2.5]);return conv("time",x,"분","초","분>초",60,[[x/60,"60을 곱할 것을 나눴다"],[x*100,"1분을 100초로 잘못 알았다"],[x,"분으로 답했다(60을 곱하지 않았다)"]])},
      ()=>{const x=upick([0.12,0.6,3,6,12,30,36,90]);return conv("time",x,"초","분","초>분",-60,[[x*60,"60으로 나눌 것을 곱했다"],[x/100,"1분을 100초로 잘못 알았다"]])},
      ()=>{const rev=upick([1,2,3,5,10]),N=upick([300,500,600,1000,1200,1500,2000]),m=rev/N,a=m*60;
        return one("time",nstep(`주축이 ${N} rpm으로 돌 때 ${rev}회전하는 데 걸리는 시간은 몇 초인가?`,a,"초",
          ["rpm은 1분에 도는 횟수다. 회전수를 rpm으로 나누면 '분'이 나오므로 60을 곱해 초로 바꾼다.",`- ${rev}회 ÷ ${N} rpm = ${fmtN(m)} 분`,`- ${fmtN(m)} 분 × 60 = ${fmtN(a)} 초`],
          [[m,"분으로 답했다(60을 곱하지 않았다)"],[N/rev,"rpm을 회전수로 거꾸로 나눴다"],[N/rev*60,"rpm을 회전수로 거꾸로 나눴다"],[m/60,"60을 곱할 것을 나눴다"]]))},
      ()=>{const L=upick([60,90,120,150,200,300]),F=upick([100,150,200,250,300,500].filter(v=>v!==L)),m=L/F,a=m*60;
        return one("time",nstep(`길이 ${L} mm를 이송 속도 ${F} mm/min으로 가공하는 데 걸리는 시간은 몇 초인가?`,a,"초",
          ["mm를 mm/min으로 나누면 mm가 약분되어 '분'이 남는다. 60을 곱해 초로 바꾼다.",`- ${L} mm ÷ ${F} mm/min ${eqA(m)} 분`,`- ${fmtA(m).replace("약 ","")} 분 × 60 ${eqA(a)} 초`],
          [[m,"분으로 답했다(60을 곱하지 않았다)"],[F/L*60,"이송 속도를 길이로 거꾸로 나눴다"],[m/60,"60을 곱할 것을 나눴다"]]))}],
    fac:[
      ()=>one("time",fstep("분 단위 값을 초 단위로 바꾸려면?","분>초")),
      ()=>one("time",fstep("초 단위 값을 분 단위로 바꾸려면?","초>분")),
      ()=>{const s=fstep("회전수 ÷ rpm으로 구한 시간을 초로 바꾸려면?","분>초");s.ex="회전수[회] ÷ rpm[회/분]의 결과는 분이다. 1분 = 60초이므로 60을 곱한다.";return one("time",s)},
      ()=>{const s=fstep("길이[mm] ÷ 이송 속도[mm/min]로 구한 가공 시간을 초로 바꾸려면?","분>초");s.ex="mm ÷ mm/min의 결과는 분이다. 1분 = 60초이므로 60을 곱한다.";return one("time",s)}],
    unit:[
      ()=>one("time",ustep("회전수[회] ÷ 회전수[rpm]의 단위는?","분",["rpm은 '회/분'(1분에 도는 횟수)이다. 회 ÷ (회/분)은 회가 약분되어 분이 남는다.","- 회 ÷ 회/분 → 분"],["분","초","rpm","mm/min"])),
      ()=>one("time",ustep("길이[mm] ÷ 이송 속도[mm/min]의 단위는?","분",["mm ÷ (mm/분)은 mm가 약분되어 분이 남는다.","- mm ÷ mm/min → 분"],["분","초","mm","mm/rev"]))]},
  spd:{
    num:[
      ()=>{const D=upick([20,25,30,40,50,60,80,100]),N=upick([300,500,600,800,1000,1200,1400,1500,2000]),x=r12(PI*D*N);
        return conv("spd",x,"mm/min","m/min","mm/min>m/min",-1000,[[x*1000,"1000으로 나눌 것을 곱했다"],[x/100,"1 m를 100 mm로 잘못 알았다"],[x/60,"시간 환산(60)으로 나눴다(분은 그대로다)"]])},
      ()=>{const x=upick([30,50,100,120,130,157,160,180,314]);return conv("spd",x,"m/min","mm/min","m/min>mm/min",1000,[[x/1000,"1000을 곱할 것을 나눴다"],[x*60,"시간 환산(60)을 곱했다(분은 그대로다)"],[x*100,"1 m를 100 mm로 잘못 알았다"]])},
      ()=>{const x=upick([200,240,270,400,500,600,900]);return conv("spd",x,"mm/min","m/min","mm/min>m/min",-1000,[[x*1000,"1000으로 나눌 것을 곱했다"],[x/60,"시간 환산(60)으로 나눴다(분은 그대로다)"]])}],
    fac:[
      ()=>one("spd",fstep("mm/min 단위 값을 m/min 단위로 바꾸려면?","mm/min>m/min")),
      ()=>one("spd",fstep("m/min 단위 값을 mm/min 단위로 바꾸려면?","m/min>mm/min"))],
    unit:[
      ()=>one("spd",ustep("절삭 속도 V[m/min] × 1000[mm/m]의 단위는?","mm/min",["1 m = 1000 mm이므로 1000[mm/m]을 곱하면 m가 약분되어 mm가 남는다. '/min'은 그대로다.","- m/min × mm/m → mm/min"],["mm/min","m/min","rpm","mm/rev"])),
      ()=>one("spd",ustep("π × 지름 D[mm] × 회전수 N[rpm]의 단위는?","mm/min",["π × D는 한 바퀴 둘레(mm)다. 둘레 × 1분에 도는 횟수 = 1분에 가는 거리다.","- mm × 회/분 → mm/min","- 이 값의 단위는 mm/min이다. 절삭 속도를 m/min으로 쓸 때 그다음에 1000으로 나눈다"],["mm/min","m/min","rpm","mm"]))]},
  vol:{
    num:[
      ()=>{const x=upick([1,2,5,12,30,36,40]);return conv("vol",x,"cm³","mm³","cm³>mm³",1000,[[x*10,"길이처럼 10만 곱했다(부피는 10 × 10 × 10)"],[x*100,"10 × 10까지만 곱했다(부피는 10 × 10 × 10)"],[x/1000,"1000을 곱할 것을 나눴다"]])},
      ()=>{const x=upick([30000,36000,40000,24000,7500,1500,500]);return conv("vol",x,"mm³","cm³","mm³>cm³",-1000,[[x/10,"길이처럼 10으로만 나눴다(부피는 10 × 10 × 10)"],[x/100,"10 × 10으로만 나눴다(부피는 10 × 10 × 10)"],[x*1000,"1000으로 나눌 것을 곱했다"]])},
      ()=>{const x=upick([20,30,36,40,45]);return conv("vol",x,"cm³/min","mm³/min","cm³/min>mm³/min",1000,[[x*10,"길이처럼 10만 곱했다(부피는 10 × 10 × 10)"],[x*100,"10 × 10까지만 곱했다"],[x*60,"시간 환산(60)을 곱했다(분은 그대로다)"]])},
      ()=>{const x=upick([30000,36000,40000,24000,18000]);return conv("vol",x,"mm³/min","cm³/min","mm³/min>cm³/min",-1000,[[x/10,"길이처럼 10으로만 나눴다"],[x/100,"10 × 10으로만 나눴다"],[x/60,"시간 환산(60)으로 나눴다(분은 그대로다)"]])}],
    fac:[
      ()=>one("vol",fstep("cm³ 단위 값을 mm³ 단위로 바꾸려면?","cm³>mm³")),
      ()=>one("vol",fstep("mm³ 단위 값을 cm³ 단위로 바꾸려면?","mm³>cm³")),
      ()=>one("vol",fstep("재료 제거율 cm³/min을 mm³/min으로 바꾸려면?","cm³/min>mm³/min"))],
    unit:[
      ()=>one("vol",ustep("폭[mm] × 깊이[mm] × 이송 속도[mm/min]의 단위는?","mm³/min",["mm × mm × mm = mm³이고 '/min'이 남는다. 1분에 깎아 내는 부피다.","- mm × mm × mm/min → mm³/min"],["mm³/min","cm³/min","mm/min","mm³"])),
      ()=>one("vol",ustep("1 cm³는 몇 mm³인가?","1000 mm³",["1 cm = 10 mm이므로 10 × 10 × 10 = 1000 mm³다."],["1000 mm³","10 mm³","100 mm³","60 mm³"]))]},
  mul:{
    num:[
      ()=>{const f=upick([0.1,0.15,0.2,0.25,0.3]),N=upick([300,500,800,900,1000,1200]),a=f*N;
        return one("mul",nstep(`이송 ${f} mm/rev, 회전수 ${N} rpm일 때 이송 속도는 몇 mm/min인가?`,a,"mm/min",
          ["1회전에 가는 거리(mm/rev) × 1분에 도는 횟수(rpm) = 1분에 가는 거리(mm/min)다.",`- ${f} mm/rev × ${N} rpm = ${fmtN(a)} mm/min`],
          [[a/1000,"1000으로 나눴다(이미 mm/min이다)"],[N/f,"회전수를 이송으로 나눴다"]]))},
      ()=>{const fz=upick([0.05,0.1,0.15,0.2]),z=upick([2,3,4]),N=upick([300,500,800,1000,1200]),a=fz*z*N;
        return one("mul",nstep(`날당 이송 ${fz} mm/날, ${z}날 공구, 회전수 ${N} rpm일 때 이송 속도는 몇 mm/min인가?`,a,"mm/min",
          ["날 하나가 가는 거리 × 날 수 = 1회전에 가는 거리, 여기에 1분 회전수를 곱한다.",`- ${fz} mm/날 × ${z}날 × ${N} rpm = ${fmtN(a)} mm/min`],
          [[fz*N,"날 수를 곱하지 않았다"],[a/1000,"1000으로 나눴다(이미 mm/min이다)"]]))},
      ()=>{const [n,p]=upick([["M6",1],["M8",1.25],["M10",1.5],["M12",1.75]]),N=upick([100,200,300,500]),a=p*N;
        return one("mul",nstep(`${n}×${p} 1줄 나사를 회전수 ${N} rpm으로 탭 가공할 때 이송 속도는 몇 mm/min인가?`,a,"mm/min",
          ["탭은 1회전에 피치만큼 들어간다. 피치(mm/rev) × rpm = mm/min이다.",`- ${p} mm/rev × ${N} rpm = ${fmtN(a)} mm/min`],
          [[N/p,"회전수를 피치로 나눴다"],[a/1000,"1000으로 나눴다(이미 mm/min이다)"]]))},
      ()=>{const fz=upick([0.05,0.1,0.15,0.2]),z=upick([2,4]),N=upick([500,1000,1200]),F=r12(fz*z*N);
        return one("mul",nstep(`${z}날 엔드밀이 ${N} rpm으로 돌고 이송 속도가 ${fmtN(F)} mm/min일 때 날 1개의 이송은 몇 mm/날인가?`,fz,"mm/날",
          ["이송 속도(mm/min)를 1분 회전수와 날 수로 나누면 날 하나가 가는 거리가 남는다.",`- ${fmtN(F)} mm/min ÷ (${z}날 × ${N} rpm) = ${fmtN(fz)} mm/날`],
          [[F/N,"날 수로 나누지 않았다"],[F/z,"회전수로 나누지 않았다"]]))},
      ()=>{const D=upick([10,20,25,50,80,100]),N=upick([500,800,1000,1400,2000]),mm=r12(PI*D*N),a=mm/1000;
        return one("mul",nstep(`지름 ${D} mm 공구가 ${N} rpm으로 돌 때 절삭 속도는 몇 m/min인가? (π = 3.14)`,a,"m/min",
          ["π × D × N은 mm/min이다. 절삭 속도는 m/min으로 쓰므로 1000으로 나눈다.",`- 3.14 × ${D} mm × ${N} rpm = ${fmtN(mm)} mm/min`,`- ${fmtN(mm)} ÷ 1000 = ${fmtN(a)} m/min`],
          [[mm,"1000으로 나누지 않았다(mm/min 그대로)"],[mm/100,"1 m를 100 mm로 잘못 알았다"],[a*60,"60을 곱했다(분은 그대로다)"]]))},
      ()=>{const V=upick([30,50,100,120,130,157,180]),D=upick([20,25,40,50,60,80]),a=V*1000/(PI*D);
        return one("mul",nstep(`절삭 속도 ${V} m/min, 지름 ${D} mm일 때 회전수는 몇 rpm인가? (π = 3.14)`,a,"rpm",
          ["V는 m, 지름은 mm라 길이 단위가 다르다. V에 1000을 곱해 mm/min으로 맞춘 뒤 둘레(π × D)로 나눈다.",`- ${V} m/min × 1000 = ${V*1000} mm/min`,`- ${V*1000} ÷ (3.14 × ${D}) ${eqA(a)} rpm`],
          [[V/(PI*D),"m/min을 mm/min으로 바꾸지 않았다(1000을 곱하지 않았다)"],[V*1000/D,"π를 빠뜨렸다"],[V/(1000*PI*D),"1000을 곱할 것을 나눴다"]]))}],
    fac:[
      ()=>{const s=fstep("π × D[mm] × N[rpm]으로 구한 절삭 속도를 m/min으로 바꾸려면?","mm/min>m/min");s.ex="π × D × N은 mm/min이다. 1 m = 1000 mm이므로 1000으로 나눈다.";return one("mul",s)},
      ()=>{const s=fstep("회전수를 구할 때 절삭 속도 V[m/min]를 지름[mm]과 단위를 맞추려면?","m/min>mm/min");s.ex="지름이 mm이므로 V도 mm/min으로 바꾼다. 1 m = 1000 mm이므로 1000을 곱한다. 그래서 회전수 식이 N = 1000V / (πD)다.";return one("mul",s)},
      ()=>{const s=fstep("분당 절삭량 Q[cm³/min]로 이송을 구할 때 Q를 mm³/min으로 바꾸려면?","cm³/min>mm³/min");return one("mul",s)}],
    unit:[
      ()=>one("mul",ustep("이송[mm/rev] × 회전수[rpm]의 단위는?","mm/min",["rpm은 rev/min이다. mm/rev × rev/min에서 rev가 약분되어 mm/min이 남는다."])),
      ()=>one("mul",ustep("날당 이송[mm/날] × 날 수[날] × 회전수[rpm]의 단위는?","mm/min",["mm/날 × 날 = mm/rev(1회전에 가는 거리), 여기에 rpm을 곱하면 mm/min이다."])),
      ()=>one("mul",ustep("π × 지름 D[mm] × 회전수 N[rpm]의 단위는?","mm/min",["π × D는 둘레(mm)다. 둘레 × 1분 회전수 = mm/min이다. (절삭 속도를 m/min으로 쓸 때는 그다음에 1000으로 나눈다.)"])),
      ()=>one("mul",ustep("나사 피치[mm] × 회전수[rpm]의 단위는?","mm/min",["탭은 1회전에 피치만큼 들어가므로 피치는 mm/rev다. mm/rev × rpm = mm/min."])),
      ()=>one("mul",ustep("이송 속도[mm/min] ÷ 회전수[rpm]의 단위는?","mm/rev",["mm/min ÷ rev/min에서 min이 약분되어 mm/rev(1회전에 가는 거리)가 남는다."])),
      ()=>one("mul",ustep("이송 속도[mm/min] ÷ (날 수 × 회전수[rpm])의 단위는?","mm/날",["mm/min을 1분 회전수로 나누면 mm/rev, 이것을 날 수로 나누면 mm/날이다."])),
      ()=>one("mul",ustep("절삭 속도[mm/min] ÷ (π × 지름[mm])의 단위는?","rpm",["mm/min ÷ mm에서 mm가 약분되어 1/min, 곧 1분에 도는 횟수(rpm)가 남는다."]))]}};

/* 이어 풀기: 문제은행 계산 문제 하나를 단위만 따라가며 푼다(숫자는 기출 그대로, π = 3.14) */
const UCHAIN = {
  len:[()=>({g:"len",chain:1,src:"b|122",intro:"옵티컬 플랫으로 블록 게이지의 평면도를 쟀더니 b/a = 4/5, 빛의 파장 λ = 0.64 μm였다. 평면도 F = (λ/2) × (b/a)를 구해 mm로도 나타낸다.",steps:[
    ustep("(λ/2) × (b/a)의 단위는? (b/a는 단위가 없다)","μm",["b/a는 비율이라 단위가 없어 λ의 단위가 남는다."],["μm","mm","m","mm/min"]),
    nstep("F는 몇 μm인가?",0.256,"μm",["- 0.64 ÷ 2 = 0.32","- 0.32 × 4/5 = 0.256 μm"],[[0.32,"b/a를 곱하지 않았다"],[0.512,"λ를 2로 나누지 않았다"]]),
    fstep("μm를 mm로 바꾸려면?","μm>mm"),
    nstep("F는 몇 mm인가?",0.000256,"mm",["- 0.256 ÷ 1000 = 0.000256 mm"],[[256,"1000으로 나눌 것을 곱했다"],[0.00256,"100으로 나눴다"]])]})],
  time:[
    ()=>({g:"time",chain:1,src:"a|52",intro:"CNC선반에서 1500 rpm으로 회전하는 스핀들이 3회전하는 동안의 드웰(휴지) 시간을 초로 구한다.",steps:[
      ustep("3[회] ÷ 1500[rpm]의 단위는?","분",["rpm은 회/분이다. 회 ÷ 회/분 → 분."],["분","초","rpm","mm/min"]),
      nstep("몇 분인가?",0.002,"분",["- 3 ÷ 1500 = 0.002 분"],[[500,"rpm을 회전수로 거꾸로 나눴다"]]),
      fstep("분을 초로 바꾸려면?","분>초"),
      nstep("드웰 시간은 몇 초인가?",0.12,"초",["- 0.002 × 60 = 0.12 초"],[[0.002,"분으로 답했다"],[0.002/60,"60을 곱할 것을 나눴다"]])]}),
    ()=>({g:"time",chain:1,src:"mock|1-46",intro:"길이 120 mm의 피삭재를 주축 회전수 900 rpm, 이송 0.3 mm/rev로 절삭할 때 가공 시간을 초로 구한다.",steps:[
      ustep("0.3[mm/rev] × 900[rpm]의 단위는?","mm/min",["rev가 약분되어 mm/min이 남는다."]),
      nstep("이송 속도는 몇 mm/min인가?",270,"mm/min",["- 0.3 × 900 = 270 mm/min"],[[3000,"회전수를 이송으로 나눴다"]]),
      ustep("120[mm] ÷ 270[mm/min]의 단위는?","분",["mm가 약분되어 분이 남는다."],["분","초","mm","rpm"]),
      nstep("가공 시간은 몇 분인가?",120/270,"분",["- 120 ÷ 270 ≈ 0.4444 분"],[[270/120,"이송 속도를 길이로 거꾸로 나눴다"]]),
      fstep("분을 초로 바꾸려면?","분>초"),
      nstep("가공 시간은 몇 초인가?",120/270*60,"초",["- 120 ÷ 270 = 0.444… 분","- 0.444… × 60 = 26.67 초"],[[120/270,"분으로 답했다"],[270/120*60,"이송 속도를 길이로 거꾸로 나눴다"]])]})],
  spd:[
    ()=>({g:"spd",chain:1,src:"g4|39",intro:"회전 커터의 지름이 100 mm, 회전수가 1400 rpm일 때 절삭 속도를 m/min으로 구한다. (π = 3.14)",steps:[
      ustep("π × 100[mm] × 1400[rpm]의 단위는?","mm/min",["둘레(mm) × 1분 회전수 → mm/min."]),
      nstep("몇 mm/min인가?",439600,"mm/min",["- 3.14 × 100 × 1400 = 439600 mm/min"],[[439.6,"벌써 1000으로 나눴다(이 단계는 mm/min이다)"]]),
      fstep("m/min으로 바꾸려면?","mm/min>m/min"),
      nstep("절삭 속도는 몇 m/min인가?",439.6,"m/min",["- 439600 ÷ 1000 = 439.6 m/min"],[[439600000,"1000으로 나눌 것을 곱했다"],[439600/60,"60으로 나눴다(분은 그대로다)"]])]}),
    ()=>({g:"spd",chain:1,src:"g2|39",intro:"선반 가공에서 절삭 속도가 314 m/min, 공작물 지름이 50 mm일 때 주축 회전수를 구한다. (π = 3.14)",steps:[
      fstep("지름이 mm이므로 절삭 속도도 mm/min으로 맞춘다. 314 m/min을 mm/min으로 바꾸려면?","m/min>mm/min"),
      nstep("몇 mm/min인가?",314000,"mm/min",["- 314 × 1000 = 314000 mm/min"],[[0.314,"1000을 곱할 것을 나눴다"]]),
      ustep("314000[mm/min] ÷ (π × 50[mm])의 단위는?","rpm",["mm가 약분되어 1/min, 곧 rpm이 남는다."]),
      nstep("주축 회전수는 몇 rpm인가?",2000,"rpm",["- 3.14 × 50 = 157 mm","- 314000 ÷ 157 = 2000 rpm"],[[2,"m/min을 mm/min으로 바꾸지 않았다"],[6280,"π를 빠뜨렸다"]])]})],
  vol:[()=>({g:"vol",chain:1,src:"tb|9-39",intro:"폭 40 mm, 깊이 3 mm, 이송 250 mm/min으로 깎을 때 재료 제거율을 cm³/min으로 구한다.",steps:[
    ustep("40[mm] × 3[mm] × 250[mm/min]의 단위는?","mm³/min",["mm × mm × mm = mm³, '/min'이 남는다."],["mm³/min","cm³/min","mm/min","mm³"]),
    nstep("몇 mm³/min인가?",30000,"mm³/min",["- 40 × 3 × 250 = 30000 mm³/min"],[[30,"벌써 1000으로 나눴다(이 단계는 mm³/min이다)"]]),
    fstep("mm³/min을 cm³/min으로 바꾸려면?","mm³/min>cm³/min"),
    nstep("재료 제거율은 몇 cm³/min인가?",30,"cm³/min",["- 30000 ÷ 1000 = 30 cm³/min"],[[3000,"길이처럼 10으로만 나눴다"],[300,"10 × 10으로만 나눴다"],[500,"60으로 나눴다(분은 그대로다)"]])]})],
  mul:[
    ()=>({g:"mul",chain:1,src:"g4|40",intro:"한 날당 이송이 0.2 mm인 2날 공구가 1000 rpm으로 회전할 때 이송 속도를 m/min으로 구한다.",steps:[
      ustep("0.2[mm/날] × 2[날] × 1000[rpm]의 단위는?","mm/min",["mm/날 × 날 = mm/rev, × rpm → mm/min."]),
      nstep("몇 mm/min인가?",400,"mm/min",["- 0.2 × 2 × 1000 = 400 mm/min"],[[200,"날 수를 곱하지 않았다"]]),
      fstep("m/min으로 바꾸려면?","mm/min>m/min"),
      nstep("이송 속도는 몇 m/min인가?",0.4,"m/min",["- 400 ÷ 1000 = 0.4 m/min"],[[400000,"1000으로 나눌 것을 곱했다"],[0.2,"날 수를 곱하지 않았다"],[400/60,"60으로 나눴다(분은 그대로다)"]])]}),
    ()=>({g:"mul",chain:1,src:"g1|39",intro:"머시닝센터에서 2날 엔드밀이 1000 rpm으로 돌고 이송 속도가 200 mm/min일 때 날 1개의 이송을 구한다.",steps:[
      ustep("200[mm/min] ÷ 1000[rpm]의 단위는?","mm/rev",["min이 약분되어 mm/rev(1회전에 가는 거리)가 남는다."]),
      nstep("1회전에 몇 mm 가는가?",0.2,"mm/rev",["- 200 ÷ 1000 = 0.2 mm/rev"],[[5,"회전수를 이송 속도로 나눴다"]]),
      ustep("0.2[mm/rev] ÷ 2[날]의 단위는?","mm/날",["1회전에 가는 거리를 날 수로 나누면 날 하나가 가는 거리다."]),
      nstep("날 1개의 이송은 몇 mm/날인가?",0.1,"mm/날",["- 0.2 ÷ 2 = 0.1 mm/날"],[[0.2,"날 수로 나누지 않았다"],[0.4,"날 수를 곱했다"]])]})]};

/* 한 판 만들기: 묶음 하나면 바로 환산 4·환산 계수 3·단위 2 + 이어 풀기 1, 전체 섞기는 묶음을 고르게 돌린다 */
function unBuild(g){
  const gs=g==="all"?UG.map(x=>x.k):[g],items=[],seen=new Set();
  const plan=g==="all"?shuffled(gs.concat(gs)).slice(0,UN_N-1).map(k=>[k,upick(["num","num","fac","unit"])])
    :shuffled(["num","num","num","num","fac","fac","fac","unit","unit"]).map(t=>[g,t]);
  // 같은 문제가 두 번 나오지 않게 한다. 그 종류(계수·단위)의 문제가 바닥나면 숫자가 바뀌는 바로 환산으로 채운다
  for(const [k,t] of plan){let got=false;
    for(let tries=0;tries<80&&!got;tries++){const it=upick(UGEN[k][tries<40?t:"num"])();if(seen.has(it.intro))continue;seen.add(it.intro);items.push(it);got=true}}
  items.push(upick(UCHAIN[upick(gs)])());
  return {g,items,i:0,res:[],retry:false}}

/* ---------- 저장 ---------- */
function unLoad(){const d=lsGet(K_UNIT)||{};return {r:d.r||null,stat:d.stat||{}}}
let unWarned=false;
function unSave(){if(!lsSet(K_UNIT,UQ)&&!unWarned){unWarned=true;alert("이 기기에 기록을 저장하지 못했습니다. 저장 공간이 부족하거나 사생활 보호 모드일 수 있습니다.")}}
const unFinished=r=>!r||!r.items||r.i>=r.items.length;

/* ---------- 화면 ---------- */
function startUnit(){
  clearAuto();clearInterval(timer);E=null;$("hdr").innerHTML="";setAct([]);
  UQ=unLoad();unMenu()}
function unMenu(){
  const r=UQ.r,line=k=>{const s=UQ.stat[k];return s&&s.n?`지금까지 ${s.n}문제 중 ${s.ok+s.okh}문제 맞음${s.okh?`(환산표 보고 ${s.okh})`:""}`:"아직 풀지 않았습니다"};
  let h=`<div class="home"><h1>단위 환산 연습</h1><p>기우제반 계산 문제에 나오는 단위만 연습합니다. 한 판은 ${UN_N}문제이고 마지막은 문제은행의 계산 문제 하나를 단위만 따라가며 푸는 이어 풀기입니다.</p>`;
  if(!unFinished(r))h+=`<button class="home-go" id="unGoOn"><b>풀던 판 이어 풀기</b><small>${r.g==="all"?"전체 섞기":esc(UGT[r.g])} · ${r.items.length}문제 중 ${r.i+1}번부터${r.retry?" · 틀린 문제 다시 풀기":""}</small></button>`;
  else if(r&&r.items&&r.items.length)h+=`<button class="home-go" id="unLast"><b>지난 판 결과 보기</b><small>${r.g==="all"?"전체 섞기":esc(UGT[r.g])} · 틀린 문제를 다시 풀 수 있습니다</small></button>`;
  h+=`<button class="home-go" data-ug="all"><b>전체 섞기</b><small>다섯 묶음을 고르게 섞어 냅니다.</small></button>`;
  h+=UG.map(g=>`<button class="home-go" data-ug="${g.k}"><b>${esc(g.t)}</b><small>${esc(g.d)} · ${line(g.k)}</small></button>`).join("");
  h+=`</div><div class="foot"><button id="unTbl">환산표 보기</button> · <button id="unReset">기록 지우기</button> · <button id="unHome">처음 화면</button></div>`;
  $("main").innerHTML=h;window.scrollTo(0,0);setAct([]);
  if($("unGoOn"))$("unGoOn").onclick=unShow;if($("unLast"))$("unLast").onclick=unDone;
  $("main").querySelectorAll("[data-ug]").forEach(b=>b.onclick=()=>{if(!unFinished(UQ.r)&&!confirm("풀던 판이 있습니다. 새 판을 시작하면 풀던 판은 사라집니다. 시작하시겠습니까?"))return;UQ.r=unBuild(b.dataset.ug);unSave();unShow()});
  $("unTbl").onclick=()=>unTable(false);$("unHome").onclick=()=>{location.hash=""};
  $("unReset").onclick=()=>{if(!confirm("단위 환산 연습 기록을 모두 지우시겠습니까?"))return;UQ={r:null,stat:{}};unSave();unMenu()}}
const UTABLE=["| 바꾸기 | 하는 일 |","|---|---|",
  "| mm → m | ÷ 1000 |","| m → mm | × 1000 |","| μm → mm | ÷ 1000 |","| mm → μm | × 1000 |",
  "| 분 → 초 | × 60 |","| 초 → 분 | ÷ 60 |",
  "| mm/min → m/min | ÷ 1000 |","| m/min → mm/min | × 1000 |",
  "| cm³ → mm³ | × 1000 (10 × 10 × 10) |","| mm³ → cm³ | ÷ 1000 |","| cm³/min → mm³/min | × 1000 (/min은 그대로) |","| mm³/min → cm³/min | ÷ 1000 |",
  "","| 곱하고 나누기 | 남는 단위 |","|---|---|","| mm/rev × rpm | mm/min |","| mm/날 × 날 수 × rpm | mm/min |","| π × D[mm] × N[rpm] | mm/min |",
  "| 피치[mm] × rpm | mm/min |","| mm/min ÷ rpm | mm/rev |","| 회전수 ÷ rpm | 분 |","| mm ÷ mm/min | 분 |","| mm × mm × mm/min | mm³/min |"];
/* 환산표: 문제를 푸는 도중에 열면 그 문항을 '환산표 봄'으로 표시한다 */
function unTable(mark){
  if(mark){const r=UQ.r,res=r.res[r.i]||(r.res[r.i]={st:[],hint:false});if(res.st.length<r.items[r.i].steps.length&&!res.hint){const keep=$("uin")?$("uin").value:null;res.hint=true;unSave();unShow();if(keep!=null&&$("uin"))$("uin").value=keep}}
  if($("uin"))$("uin").blur();
  openSheet(sheetTop("환산표")+`<div class="ex">${md(UTABLE)}</div><p class="muted">작은 단위에서 큰 단위로 가면 숫자가 작아지므로 나누고, 큰 단위에서 작은 단위로 가면 곱합니다.</p>`,"환산표")}
function unShow(){
  const r=UQ.r;if(unFinished(r))return unDone();
  const it=r.items[r.i],res=r.res[r.i]||{st:[],hint:false},done=res.st.length>=it.steps.length;
  let h=`<div class="card"><div class="meta"><span>${esc(UGT[it.g])}</span><span>${r.items.length}문제 중 ${r.i+1}번</span>${it.chain?`<span class="re">이어 풀기</span>`:""}${r.retry?"<span>다시 풀기</span>":""}${res.hint?"<span>환산표 봄</span>":""}</div>`;
  h+=`<div class="stem">${md(it.intro)}</div>`;
  it.steps.forEach((s,j)=>{if(j>res.st.length)return;
    const a=res.st[j];h+=`<div class="ustep">${it.steps.length>1?`<div class="up"><b>${j+1}단계</b> ${inline(s.p)}</div>`:""}`;
    if(s.k==="num")h+=`<div class="inp"><input id="${a?"":"uin"}" inputmode="decimal" autocomplete="off" placeholder="숫자 입력" ${a?`value="${esc(a.v)}" disabled`:""}><span class="unit">${esc(s.u)}</span></div>`;
    else h+=`<div class="ugrid">${s.ch.map(c=>`<button class="btn${a?(c===s.a?" ok":c===a.v?" no":""):""}" data-uc="${esc(c)}"${a?" disabled":""}>${esc(c)}</button>`).join("")}</div>`;
    if(a)h+=unFb(s,a);
    h+=`</div>`});
  h+=`</div><div class="foot"><button id="unMenuBtn">묶음 고르기</button> · <button id="unHome">처음 화면</button></div>`;
  $("main").innerHTML=h;
  $("unMenuBtn").onclick=unMenu;$("unHome").onclick=()=>{location.hash=""};
  $("main").querySelectorAll("[data-uc]:not([disabled])").forEach(b=>b.onclick=()=>unAnswer(b.dataset.uc));
  const tbl={t:"환산표",g:1,f:()=>unTable(true)};
  if(done){const last=r.i+1>=r.items.length;setAct([tbl,{t:last?"결과 보기":"다음 문제",f:()=>{r.i++;unSave();window.scrollTo(0,0);unShow()}}]);return}
  const s=it.steps[res.st.length],el=$("uin");
  if(s.k==="num"&&el){const go=()=>{const v=el.value.trim();if(v)unAnswer(v)};
    el.onkeydown=e=>{if(e.key==="Enter"&&!imeEnter(e)){e.preventDefault();go()}};setAct([tbl,{t:"제출",f:go}]);el.focus({preventScroll:true})}
  else setAct([tbl])}
function unFb(s,a){
  let h=`<div class="verdict ${a.ok?"ok":"no"}">${a.ok?"정답":"오답"}</div>`;
  if(!a.ok){h+=`<div class="ex"><h4>정답</h4><div class="ans">${esc(s.k==="num"?fmtA(s.a)+" "+s.u:s.a)}</div>`;
    let why=null;
    if(s.k==="num"){const x=uparse(a.v);const hit=(s.alts||[]).find(([v])=>!unumOk(s.a,v)&&unumOk(v,x));if(hit)why=hit[1]}
    else why=(s.why||{})[a.v]||null;
    if(why)h+=`<h4>이렇게 계산했을 수 있습니다</h4><div>${esc(why)}</div>`;
    h+=`<h4>풀이</h4>${md(s.ex)}</div>`}
  else if(s.k!=="num")h+=`<div class="ex">${md(s.ex)}</div>`;
  else h+=`<div class="ex"><div class="ans">${esc(fmtA(s.a)+" "+s.u)}</div>${md(s.ex)}</div>`;
  return h}
function unAnswer(v){
  const r=UQ.r,it=r.items[r.i],res=r.res[r.i]||(r.res[r.i]={st:[],hint:false});
  if(res.st.length>=it.steps.length)return;
  const s=it.steps[res.st.length];let ok;
  if(s.k==="num"){if(isNaN(uparse(v))){alert("숫자만 입력하십시오. 소수점은 . 으로 씁니다.");return}ok=uok(s.a,v)}
  else ok=v===s.a;
  res.st.push({v:String(v),ok});
  if(res.st.length>=it.steps.length){res.ok=res.st.every(x=>x.ok);
    if(!r.retry){const st=UQ.stat[it.g]||(UQ.stat[it.g]={n:0,ok:0,okh:0});st.n++;if(res.ok){if(res.hint)st.okh++;else st.ok++}}}
  unSave();if(ok)toast();unShow();
  const fb=$("main").querySelectorAll(".verdict");if(fb.length)fb[fb.length-1].scrollIntoView({behavior:"smooth",block:"center"})}
function unDone(){
  const r=UQ.r,res=r.items.map((_,k)=>r.res[k]||{});
  const ok=res.filter(x=>x.ok&&!x.hint).length,okh=res.filter(x=>x.ok&&x.hint).length,wrong=r.items.filter((_,k)=>!res[k].ok);
  let h=`<div class="card done"><h2>${r.retry?"틀린 문제 다시 풀기를 마쳤습니다":`${r.items.length}문제를 모두 풀었습니다`}</h2><div class="stats"><div><b>${ok}</b>맞음</div><div><b>${okh}</b>환산표 보고 맞음</div><div><b>${wrong.length}</b>틀림</div></div>`;
  if(r.retry)h+=`<p class="muted" style="text-align:center">다시 푼 결과는 기록에 더하지 않습니다.</p>`;
  const gs=[...new Set(r.items.map(x=>x.g))];
  h+=`<table class="utab"><tr><th>묶음</th><th>맞음(환산표 포함)</th><th>문제 수</th></tr>${gs.map(g=>{const ks=r.items.map((x,k)=>x.g===g?k:-1).filter(k=>k>=0);
    return `<tr><td>${esc(UGT[g])}</td><td>${ks.filter(k=>res[k].ok).length}</td><td>${ks.length}</td></tr>`}).join("")}</table></div>`;
  if(wrong.length)h+=`<div class="card" style="margin-top:12px"><h3 style="margin:0 0 8px">틀린 문제</h3><ul class="sh-wrong">${wrong.map(it=>`<li><div>${inline(it.intro)}</div><div class="muted">정답: ${it.steps.map(s=>esc(s.k==="num"?fmtA(s.a)+" "+s.u:s.a)).join(" → ")}</div></li>`).join("")}</ul></div>`;
  $("main").innerHTML=h;window.scrollTo(0,0);
  const acts=[{t:"묶음 고르기",g:1,f:unMenu}];
  if(wrong.length&&!r.retry)acts.push({t:"틀린 문제 다시 풀기",g:1,f:()=>{UQ.r={g:r.g,items:wrong.map(it=>JSON.parse(JSON.stringify(it))),i:0,res:[],retry:true};unSave();unShow()}});
  acts.push({t:`새 ${UN_N}문제`,f:()=>{UQ.r=unBuild(r.g);unSave();unShow()}});
  setAct(acts)}
