// 가짜 시트로 apps-script/기우제플러스.gs 시험(교사용 명령·시험 제출·기록표용·인정 답안 제안). 실행: node tools/mock_gas.js
const fs = require("fs"), path = require("path"), vm = require("vm");
const src = fs.readFileSync(path.join(__dirname, "..", "apps-script", "기우제플러스.gs"), "utf8")
  .replace("const TEACHER_PW_INIT = '';", "const TEACHER_PW_INIT = 'test-pw-0000';")
  .replace("const AUTO_KEY_INIT = '';", "const AUTO_KEY_INIT = 'test-auto-1111';");

function colRow(a1) { const m = /^([A-Z]+)(\d+)$/.exec(a1); return [m[1].charCodeAt(0) - 64, +m[2]]; }
class Sheet {
  constructor(name) { this.name = name; this.d = []; }
  cell(r, c) { return (this.d[r - 1] || [])[c - 1] ?? ""; }
  put(r, c, v) { while (this.d.length < r) this.d.push([]); this.d[r - 1][c - 1] = v; }
  getLastRow() { let n = 0; this.d.forEach((row, i) => { if (row.some(v => v !== "" && v != null)) n = i + 1; }); return n; }
  getRange(a, b, c, e) {
    let r0, c0, nr, nc;
    if (typeof a === "string") { const [p, q] = a.split(":"); const [ca, ra] = colRow(p); const [cb, rb] = q ? colRow(q) : [ca, ra]; r0 = ra; c0 = ca; nr = rb - ra + 1; nc = cb - ca + 1; }
    else { r0 = a; c0 = b; nr = c || 1; nc = e || 1; }
    const sh = this;
    const rg = {
      getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => sh.cell(r0 + i, c0 + j))),
      getValue: () => sh.cell(r0, c0),
      setValues: v => { v.forEach((row, i) => row.forEach((x, j) => sh.put(r0 + i, c0 + j, x))); return rg; },
      setValue: v => { sh.put(r0, c0, v); return rg; },
      setFontWeight: () => rg, setDataValidation: () => rg
    };
    return rg;
  }
  appendRow(row) { this.d.push(row.slice()); }
  setFrozenRows() {} clearContents() { this.d = []; }
}
const sheets = {};
const ss = { getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = new Sheet(n)), getSheets: () => Object.values(sheets),
  deleteSheet: s => delete sheets[s.name], getId: () => "SHEET1", getUrl: () => "https://example/sheet" };
const props = {}, cache = {}; let lockFree = true;
const ctx = {
  SpreadsheetApp: { openById: () => ss, getActive: () => ss, create: () => ss, flush: () => {},
    newDataValidation: () => ({ requireValueInList() { return this; }, build() { return {}; } }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = v; } }) },
  CacheService: { getScriptCache: () => ({ get: k => cache[k] ?? null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, tryLock: () => lockFree, releaseLock() {} }) },
  ContentService: { createTextOutput: s => ({ s, setMimeType() { return this; } }), MimeType: { JSON: "json" } },
  Logger: { log: () => {} }, console, Date, JSON, Math, Number, String,
  // 서울 시각으로 'u'(1=월~7=일)·'HH:mm'·'yyyy-MM-dd'만 흉내 낸다
  Utilities: { formatDate: (d, tz, f) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23", weekday: "short" }).formatToParts(d).map(x => [x.type, x.value]));
    if (f === "u") return String(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(p.weekday) + 1);
    if (f === "HH:mm") return p.hour + ":" + p.minute;
    if (f === "yyyyMMdd") return p.year + p.month + p.day;
    return p.year + "-" + p.month + "-" + p.day;
  } },
  ScriptApp: { getProjectTriggers: () => triggers.slice(), deleteTrigger: t => triggers.splice(triggers.indexOf(t), 1),
    newTrigger: h => ({ timeBased: () => ({ everyMinutes: m => ({ create: () => triggers.push({ getHandlerFunction: () => h, m }) }) }) }) }
};
const triggers = [];
vm.createContext(ctx); vm.runInContext(src, ctx);
const post = o => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(o) } }).s);
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log("실패:", m); } };

ctx.설정하기();
ok(props.TEACHER_PW === "test-pw-0000", "비밀번호 저장");
ok(post({ kind: "admin", pw: "0000", action: "status" }).error === "pw", "틀린 비밀번호 거부");
let r = post({ kind: "admin", pw: "test-pw-0000", action: "status" });
ok(r.ok && r.cfg.state === "닫힘" && r.rows.length === 0, "현황(처음 닫힘)");
ok(post({ kind: "admin", pw: "test-pw-0000", action: "open", round: "" }).error === "round", "회차 없이 열기 거부");
r = post({ kind: "admin", pw: "test-pw-0000", action: "open", round: "8회차", minutes: 40 });
ok(r.ok && r.cfg.open && r.cfg.round === "8회차" && r.cfg.minutes === 40, "열기");
ok(JSON.parse(ctx.doGet({ parameter: { action: "config" } }).s).open === true, "학생 화면 설정 읽기(열림)");
ok(post({ kind: "exam", round: "8회차", name: "가나다", score: 80, leaves: 1, submitted: new Date().toISOString(), browser: "크롬" }).ok, "제출 1");
ok(post({ kind: "exam", round: "8회차", name: "가 나다", score: 90, leaves: 0, submitted: new Date().toISOString(), browser: "크롬" }).status === "재응시", "재응시 표시");
// 제출 번호(SPEC_1124 D): 응답으로 돌려주고 결과 탭 '제출 번호' 칸에 남긴다
const resTab = () => sheets["결과"], col = h => resTab().d[0].indexOf(h);
ok(col("제출 번호") >= 0, "결과 탭에 제출 번호 칸");
const subRow = sid => resTab().d.slice(1).filter(row => row[col("제출 번호")] === sid);
const s1 = post({ kind: "exam", round: "8회차", name: "사아자", score: 60, leaves: 0, sid: "k3x9a7qz2m", browser: "크롬" });
ok(s1.ok && s1.sid === "k3x9a7qz2m" && subRow("k3x9a7qz2m").length === 1, "앱이 만든 제출 번호를 그대로 돌려줌");
const s2 = post({ kind: "exam", round: "8회차", name: "사아자", score: 60, leaves: 0, sid: "k3x9a7qz2m", browser: "크롬" });
ok(s2.ok && s2.sid === "k3x9a7qz2m" && subRow("k3x9a7qz2m").length === 1 && s2.status === s1.status, "같은 제출 번호로 다시 보내면 줄을 늘리지 않음");
const s3 = post({ kind: "exam", round: "8회차", name: "차카타", score: 50, leaves: 0, browser: "크롬" });
const s4 = post({ kind: "exam", round: "8회차", name: "파하", score: 40, leaves: 0, sid: "=bad id!", browser: "크롬" });
ok(s3.ok && /^[a-z0-9]{6,24}$/.test(s3.sid) && s4.ok && /^[a-z0-9]{6,24}$/.test(s4.sid) && s3.sid !== s4.sid, "제출 번호가 없거나 잘못되면 시트가 새로 만듦");
ok(subRow(s3.sid).length === 1 && subRow(s4.sid).length === 1, "새로 만든 제출 번호도 결과 탭에 남음");
ok(post({ kind: "exam", round: "9회차", name: "가", score: 40, sid: "zzzzzz1" }).ok === false && subRow("zzzzzz1").length === 0, "잘못된 제출은 번호를 주지 않음");
r = post({ kind: "admin", pw: "test-pw-0000", action: "close", round: "8회차" });
ok(r.ok && r.cfg.state === "닫힘" && r.rows.length === 5, "닫기·결과 5건");
ok(post({ kind: "exam", round: "8회차", name: "라마바", score: 70, leaves: 0, browser: "크롬" }).status.includes("마감 후"), "닫은 뒤 제출은 마감 후");
// 자동 열기·닫기 키(kind:"auto")
ok(props.AUTO_KEY === "test-auto-1111", "자동 키 저장");
ok(post({ kind: "auto", key: "test-pw-0000", action: "status" }).error === "key", "자동 명령에 교사 비밀번호는 안 통함");
ok(post({ kind: "auto", key: "test-auto-1111", action: "record" }).error === "action", "자동 명령은 기록표 만들기 못 함");
r = post({ kind: "auto", key: "test-auto-1111", action: "status" });
ok(r.ok && r.cfg.state === "닫힘" && r.count === 6 && r.rows === undefined, "자동 현황(이름·점수 없이 제출 수만)");
r = post({ kind: "auto", key: "test-auto-1111", action: "open", round: "8회차", minutes: 50 });
ok(r.ok && r.cfg.open && r.cfg.minutes === 50, "자동 열기");
r = post({ kind: "auto", key: "test-auto-1111", action: "close" });
ok(r.ok && r.cfg.state === "닫힘" && !r.cfg.open, "자동 닫기");
r = post({ kind: "auto", key: "test-auto-1111", action: "rounds" });
{ const g = r.ok && r.rounds.find(x => x.round === "8회차");
  ok(g && g.count === 5 && /^\d{8}$/.test(g.date) && r.open === "", "자동 회차 목록(첫 응시 수·날짜)"); }
r = post({ kind: "auto", key: "test-auto-1111", action: "results", round: "8회차" });
ok(r.ok && r.rows.length === 5 && r.rows.every(x => typeof x.score === "number" && typeof x.leaves === "number"), "자동 회차 결과(첫 응시만)");
ok(post({ kind: "auto", key: "test-auto-1111", action: "results" }).error === "round", "회차 없이 결과 요청 거부");
r = post({ kind: "admin", pw: "test-pw-0000", action: "record", round: "8회차" });
ok(r.ok && sheets["기록표용"].getLastRow() === 6, "기록표용 만들기(첫 응시 5명)");
// 인정 답안 제안 (SPEC_1124 D): 문항 번호와 학생 답만 신고 탭에, 학번·이름은 남기지 않는다
r = post({ kind: "suggest", id: "g1|3", answer: "크레이터마모", shown: "주관식", name: "가나다" });
ok(r.ok, "인정 답안 제안 받기");
{ const rows = sheets["신고"].d.slice(1), last = rows[rows.length - 1];
  ok(last && last[1] === "g1|3" && String(last[3]).includes("인정 답안 제안") && String(last[3]).includes("크레이터마모"), "신고 탭에 인정 답안 제안 줄");
  ok(last && !last.join("|").includes("가나다"), "이름은 남기지 않음"); }
ok(post({ kind: "suggest", id: "g1|3", answer: "  " }).error === "bad data", "빈 답 제안 거부");
ok(post({ kind: "suggest", id: "", answer: "x" }).error === "bad data", "문항 번호 없는 제안 거부");
// 시험 점수 고치기 (SPEC_1124 D): 제출 때 남긴 문항별 채점(유형 글자 + o/x)으로 시트가 배점 기준 다시 계산
{
  post({ kind: "admin", pw: "test-pw-0000", action: "open", round: "10회차", minutes: 40 });
  // 앱의 EXAM_PLAN 대로 40문항을 모두 맞힌 채점표는 시트 계산으로 100점이어야 한다(배점 일치)
  const html = fs.readFileSync(path.join(__dirname, "..", "docs", "index.html"), "utf8");
  const plan = JSON.parse(/const EXAM_PLAN=(\[\[.*?\]\]);/.exec(html)[1]);
  const code = { "진위형": "T", "연결형": "M", "4지선다": "C", "단답형": "S", "계산형": "N" };
  const all = plan.flatMap(([t, n]) => Array(n).fill(code[t]));
  const full = all.map(c => c + "o").join("");
  const f0 = post({ kind: "exam", round: "10회차", name: "만점", score: 100, sid: "full000001", marks: full });
  ok(f0.ok && subRow("full000001")[0][col("점수")] === 100, "모두 맞힌 채점표는 시트 계산 100점(앱 배점과 같음)");
  // 31~38 단답형(4점), 39~40 계산형(4점). 31·32·33·39번만 틀림 → 100 - 16 = 84
  const wrong = new Set([31, 32, 33, 39]);
  const marks = all.map((c, i) => c + (wrong.has(i + 1) ? "x" : "o")).join("");
  const e0 = post({ kind: "exam", round: "10회차", name: "고치기", score: 100, sid: "fixtest001", marks });
  const row = () => subRow("fixtest001")[0];
  ok(e0.ok && row()[col("점수")] === 84, "학생 기기 점수(100)를 믿지 않고 문항별 채점으로 84점");
  ok(col("원래 점수") >= 0 && col("맞음 처리 문항") >= 0, "결과 탭에 원래 점수·맞음 처리 문항 칸");
  let f = post({ kind: "fix", sid: "fixtest001", nums: [31, 33], score: 100 });
  ok(f.ok && f.score === 92 && row()[col("점수")] === 92 && row()[col("원래 점수")] === 84 && row()[col("맞음 처리 문항")] === "31, 33", "고치기: 92점, 원래 84점, 31, 33");
  f = post({ kind: "fix", sid: "fixtest001", nums: [33, 31, 31] });
  ok(f.ok && row()[col("점수")] === 92 && subRow("fixtest001").length === 1, "같은 요청 두 번(순서·중복 달라도) 같은 결과");
  f = post({ kind: "fix", sid: "fixtest001", nums: [31] });
  ok(f.ok && row()[col("점수")] === 88 && row()[col("맞음 처리 문항")] === "31", "하나 되돌리기: 88점");
  ok(post({ kind: "fix", sid: "없는번호", nums: [31] }).error === "sid", "없는 제출 번호 거부");
  ok(post({ kind: "fix", sid: "fixtest002", nums: [31] }).error === "sid", "결과 탭에 없는 제출 번호 거부");
  ok(post({ kind: "fix", sid: "fixtest001", nums: [39] }).error === "num" && row()[col("점수")] === 88, "계산형 번호 거부, 점수 그대로");
  ok(post({ kind: "fix", sid: "fixtest001", nums: [34] }).error === "num", "이미 맞힌 문항 번호 거부");
  ok(post({ kind: "fix", sid: "fixtest001", nums: [1] }).error === "num", "다른 유형 번호 거부");
  ok(post({ kind: "fix", sid: "fixtest001", nums: [0] }).error === "num" && post({ kind: "fix", sid: "fixtest001", nums: [41] }).error === "num"
    && post({ kind: "fix", sid: "fixtest001", nums: "31" }).error === "num" && post({ kind: "fix", sid: "fixtest001", nums: [31.5] }).error === "num", "범위 밖·잘못된 문항 번호 거부");
  ok(post({ kind: "fix", sid: "k3x9a7qz2m", nums: [31] }).error === "old", "문항별 채점이 없는 예전 제출은 고칠 수 없음");
  post({ kind: "fix", sid: "fixtest001", nums: [31, 32, 33] });
  r = post({ kind: "admin", pw: "test-pw-0000", action: "record", round: "10회차" });
  ok(sheets["기록표용"].d.slice(1).some(x => x[0] === "고치기" && x[1] === 96), "기록표용 탭에 고친 점수(96)");
  const ar = r.rows.find(x => x.name === "고치기");
  ok(ar && ar.score === 96 && ar.orig === 84 && ar.self === "31, 32, 33", "교사 화면 결과 목록(CSV 원본)에 고친 점수·원래 점수·고친 문항");
  f = post({ kind: "fix", sid: "fixtest001", nums: [] });
  ok(f.ok && row()[col("점수")] === 84 && row()[col("원래 점수")] === "" && row()[col("맞음 처리 문항")] === "", "모두 되돌리면 원래 점수로, 옆 칸 비움");
  ok(post({ kind: "admin", pw: "test-pw-0000", action: "status", round: "10회차" }).rows.find(x => x.name === "고치기").orig === "", "되돌린 뒤 교사 화면 원래 점수 비움");
  ok(post({ kind: "exam", round: "10회차", name: "이상", score: 50, sid: "badmarks01", marks: "Zo=x" }).error === "bad data", "잘못된 채점표 거부");
}
// ---------- 작업표 13 검토 반영 ----------
{
  const html = fs.readFileSync(path.join(__dirname, "..", "docs", "index.html"), "utf8");
  const plan = JSON.parse(/const EXAM_PLAN=(\[\[.*?\]\]);/.exec(html)[1]);
  const code = { "진위형": "T", "연결형": "M", "4지선다": "C", "단답형": "S", "계산형": "N" };
  const all = plan.flatMap(([t, n]) => Array(n).fill(code[t]));
  const half = all.map((c, i) => c + (i >= 30 && i < 34 ? "x" : "o")).join("");   // 31~34 단답형 틀림 → 84점
  // 시험 도중 교사가 다음 회차를 열어도, 그 전 회차로 시작한 제출은 '마감 후'로 받는다
  post({ kind: "admin", pw: "test-pw-0000", action: "open", round: "11회차", minutes: 40 });
  const a1 = post({ kind: "exam", round: "11회차", name: "먼저낸", sid: "rnd11aaaa1", marks: half });
  post({ kind: "admin", pw: "test-pw-0000", action: "open", round: "12회차", minutes: 40 });
  const a2 = post({ kind: "exam", round: "11회차", name: "늦게낸", sid: "rnd11bbbb1", marks: half });
  ok(a1.ok && a2.ok && a2.status.includes("마감 후") && subRow("rnd11bbbb1").length === 1, "다음 회차를 연 뒤에도 이전 회차 제출을 '마감 후'로 받음");
  // 기록은 됐는데 응답을 못 받은 제출을 회차가 바뀐 뒤 다시 보내도 성공(줄은 늘지 않음)
  const a3 = post({ kind: "exam", round: "11회차", name: "먼저낸", sid: "rnd11aaaa1", marks: half });
  ok(a3.ok && a3.sid === "rnd11aaaa1" && subRow("rnd11aaaa1").length === 1, "회차가 바뀐 뒤 같은 제출 번호로 다시 보내기 성공");
  ok(post({ kind: "exam", round: "99회차", name: "가", sid: "rnd99aaaa1", marks: half }).error === "bad data", "열린 적 없는 회차 제출은 거부");
  // 모두 맞혀도 100점을 넘는 채점표는 거부(맞음 처리로 100점 초과 방지)
  ok(post({ kind: "exam", round: "12회차", name: "넘침", sid: "over000001", marks: half + "Sx" }).error === "bad data", "100점을 넘을 수 있는 채점표 거부");
  // 점수 고치기 순번: 늦게 도착한 예전 요청은 새 상태를 덮어쓰지 않는다
  const rowA = () => subRow("rnd11aaaa1")[0];
  ok(post({ kind: "fix", sid: "rnd11aaaa1", nums: [31, 32], seq: 2000 }).score === 92, "고치기(순번 2000) 92점");
  const st = post({ kind: "fix", sid: "rnd11aaaa1", nums: [31, 32, 33, 34], seq: 1000 });
  ok(st.ok && st.stale && rowA()[col("점수")] === 92 && rowA()[col("맞음 처리 문항")] === "31, 32", "늦게 온 예전 요청(순번 1000)은 무시");
  ok(post({ kind: "fix", sid: "rnd11aaaa1", nums: [], seq: 3000 }).score === 84 && rowA()[col("원래 점수")] === "", "새 요청(순번 3000) 되돌리기는 반영");
  Object.keys(cache).forEach(k => { if (k !== "pwfail") delete cache[k]; });   // 캐시가 비어도
  ok(post({ kind: "fix", sid: "rnd11aaaa1", nums: [31], seq: 2500 }).stale && rowA()[col("점수")] === 84 && rowA()[col("고침 순번")] === 3000, "순번은 결과 탭에 남아 캐시가 비어도 예전 요청 무시");
  // 설정 탭 B1을 시트에서 직접 바꿔도(교사 화면을 거치지 않아도) 이전 회차 제출을 받는다
  sheets["설정"].put(1, 2, "14회차"); ctx.doGet({ parameter: { action: "config" } });
  sheets["설정"].put(1, 2, "15회차"); ctx.doGet({ parameter: { action: "config" } });
  ok(post({ kind: "exam", round: "14회차", name: "직접", sid: "rnd14aaaa1", marks: half }).ok, "B1 직접 변경 뒤 이전 회차 제출 받음");
  // 기록표용은 상태가 '첫 응시'인 줄만(결과 탭을 정렬해 재응시가 위로 와도)
  post({ kind: "exam", round: "15회차", name: "정렬", sid: "sort000001", marks: half });
  post({ kind: "exam", round: "15회차", name: "정렬", sid: "sort000002", marks: all.map(c => c + "o").join("") });
  { const d = resTab().d, i1 = d.findIndex(r => r[col("제출 번호")] === "sort000001"), i2 = d.findIndex(r => r[col("제출 번호")] === "sort000002");
    [d[i1], d[i2]] = [d[i2], d[i1]]; }
  post({ kind: "admin", pw: "test-pw-0000", action: "record", round: "15회차" });
  ok(sheets["기록표용"].d.slice(1).some(x => x[0] === "정렬" && x[1] === 84), "기록표용은 정렬과 상관없이 첫 응시 점수(84)");
  // 동시 제출로 잠금을 못 얻으면 'busy'로 돌려준다(앱이 잠시 뒤 다시 보냄)
  lockFree = false;
  ok(post({ kind: "exam", round: "12회차", name: "대기", sid: "busy000001", marks: half }).error === "busy" && subRow("busy000001").length === 0, "잠금 대기 초과는 busy");
  lockFree = true;
  // 기록표용 탭에 다시 쓰는 이름도 수식으로 읽히지 않게
  post({ kind: "admin", pw: "test-pw-0000", action: "open", round: "13회차", minutes: 40 });
  post({ kind: "exam", round: "13회차", name: "=1+1", sid: "formula001", marks: half });
  subRow("formula001")[0][col("이름")] = "=1+1";   // 실제 시트는 읽을 때 앞의 ' 를 떼고 돌려준다
  post({ kind: "admin", pw: "test-pw-0000", action: "record", round: "13회차" });
  ok(sheets["기록표용"].d[1][0] === "'=1+1", "기록표용 이름 수식 방지");
  { const save = sheets["설정"].cell(1, 2); sheets["설정"].put(1, 2, "연습");
    ok(JSON.parse(ctx.doGet({ parameter: { action: "config" } }).s).open === false, "설정 탭에 '연습'을 직접 적어도 열리지 않음");
    sheets["설정"].put(1, 2, save); ctx.doGet({ parameter: { action: "config" } }); }
  ok(post({ kind: "admin", pw: "test-pw-0000", action: "open", round: "연습", minutes: 40 }).error === "demo", "'연습'은 회차 이름으로 열 수 없음");
  // 비밀번호: 맞게 들어오면 틀린 횟수를 지운다
  for (let i = 0; i < 9; i++) post({ kind: "admin", pw: "1", action: "status" });
  ok(post({ kind: "admin", pw: "test-pw-0000", action: "status" }).ok, "9번 틀린 뒤 맞으면 들어감");
  ok(post({ kind: "admin", pw: "1", action: "status" }).error === "pw" && post({ kind: "admin", pw: "test-pw-0000", action: "status" }).ok, "맞게 들어온 뒤에는 한 번 틀려도 잠기지 않음");
}
for (let i = 0; i < 10; i++) post({ kind: "admin", pw: "1", action: "status" });
ok(post({ kind: "admin", pw: "test-pw-0000", action: "status" }).error === "locked", "10번 틀리면 잠금");

// 자동 시간표(평일 8~21시·주말 10~21시, 매시 정각 열고 59분 닫기, 서울 시각)
{
  ok(triggers.length === 1 && triggers[0].getHandlerFunction() === "자동시간표_확인" && triggers[0].m === 1, "설정하기가 1분 트리거 하나를 만듦");
  ctx.자동시간표_켜기(); ok(triggers.length === 1, "다시 켜도 트리거는 하나");
  ok(ctx.nextRound_("8회차") === "9회차" && ctx.nextRound_("2차 12회차") === "2차 13회차" && ctx.nextRound_("") === "1회차" && ctx.nextRound_("연습") === "1회차", "다음 회차 이름");
  const at = s => ctx.자동시간표_확인(new Date(s + "+09:00"));
  const set = () => [sheets["설정"].cell(1, 2), sheets["설정"].cell(2, 2)].join("|");
  sheets["설정"].put(1, 2, "8회차"); sheets["설정"].put(2, 2, "닫힘");
  at("2026-11-30T07:59:00"); ok(set() === "8회차|닫힘", "월요일 7시 59분에는 그대로");
  at("2026-11-30T08:02:00"); ok(set() === "9회차|열림", "8시 칸 시작: 9회차로 열림");
  at("2026-11-30T08:07:00"); ok(set() === "9회차|열림", "같은 칸에서는 회차를 다시 올리지 않음");
  ok(JSON.parse(ctx.doGet({ parameter: { action: "config" } }).s).open === true, "학생 화면에 열림");
  sheets["설정"].put(2, 2, "닫힘"); at("2026-11-30T08:30:00"); ok(set() === "9회차|닫힘", "칸 안에서 직접 닫으면 다시 열지 않음");
  at("2026-11-30T08:59:00"); ok(set() === "9회차|닫힘", "칸 끝난 뒤 닫힘 유지");
  at("2026-11-30T09:00:00"); ok(set() === "10회차|열림", "평일 9시 정각: 10회차로 열림");
  at("2026-11-30T09:59:00"); ok(set() === "10회차|닫힘", "평일 9시 59분에 닫힘");
  at("2026-11-30T20:00:00"); ok(set() === "11회차|열림", "평일 20시 칸");
  at("2026-11-30T21:02:00"); ok(set() === "11회차|닫힘", "21시 지나면 닫힘");
  sheets["설정"].put(1, 2, "10회차");
  at("2026-12-01T08:01:00"); sheets["설정"].put(1, 2, "특강"); at("2026-12-01T08:59:00");
  ok(set() === "특강|열림", "선생님이 다른 회차로 바꿔 열었으면 닫지 않음");
  sheets["설정"].put(1, 2, "11회차"); sheets["설정"].put(2, 2, "닫힘");
  // 주말: 10시~21시 매시 정각~59분, 매시 새 회차
  at("2026-12-05T09:59:00"); ok(set() === "11회차|닫힘", "토요일 9시 59분에는 그대로");
  at("2026-12-05T10:00:00"); ok(set() === "12회차|열림", "토요일 10시 정각: 12회차로 열림");
  at("2026-12-05T10:30:00"); ok(set() === "12회차|열림", "같은 시간 안에서는 그대로");
  at("2026-12-05T10:59:00"); ok(set() === "12회차|닫힘", "10시 59분에 닫힘");
  at("2026-12-05T11:00:00"); ok(set() === "13회차|열림", "11시 정각: 13회차로 열림");
  at("2026-12-05T12:01:00"); ok(set() === "14회차|열림", "59분 확인을 놓쳐도 다음 정각에 새 회차로 열림");
  at("2026-12-06T20:00:00"); ok(set() === "15회차|열림", "일요일 20시 칸");
  at("2026-12-06T20:59:00"); ok(set() === "15회차|닫힘", "일요일 20시 59분에 닫힘");
  at("2026-12-06T21:00:00"); ok(set() === "15회차|닫힘", "21시 이후에는 열지 않음");
  sheets["설정"].put(1, 2, "11회차");
  const r = post({ kind: "auto", key: "test-auto-1111", action: "schedule_off" });
  ok(r.ok && r.cfg.schedule === "off", "자동 키로 시간표 끄기");
  at("2026-12-07T08:01:00"); ok(set() === "11회차|닫힘", "꺼 두면 열지 않음");
  ok(post({ kind: "auto", key: "test-auto-1111", action: "schedule_on" }).cfg.schedule === "on", "자동 키로 시간표 켜기");
  at("2026-12-07T08:06:00"); ok(set() === "12회차|열림", "다시 켜면 칸 안에서 바로 열림");
}
// 밀린 회차 이어 보기(kind:"missing", 제출 makeup)
{
  const A = o => post(Object.assign({ kind: "auto", key: "test-auto-1111" }, o)), miss = nm => post({ kind: "missing", name: nm });
  post({ kind: "auto", key: "test-auto-1111", action: "schedule_off" });
  A({ action: "open", round: "CBT 1회차", minutes: 60 });
  post({ kind: "exam", round: "CBT 1회차", name: "갑", score: 50, leaves: 0 });
  post({ kind: "exam", round: "CBT 1회차", name: "을", score: 60, leaves: 0 });
  A({ action: "open", round: "CBT 2회차", minutes: 60 });
  post({ kind: "exam", round: "CBT 2회차", name: "갑", score: 70, leaves: 1 });
  A({ action: "open", round: "CBT 3회차", minutes: 60 });
  A({ action: "open", round: "CBT 10회차", minutes: 60 });
  let m = miss("을");
  ok(m.ok && m.open && m.rounds.includes("CBT 2회차") && !m.rounds.includes("CBT 1회차") && !m.rounds.includes("CBT 10회차"), "밀린 회차: 본 회차·지금 회차는 빠짐");
  ok(!m.rounds.includes("CBT 3회차"), "밀린 회차: 아무도 안 본 회차는 빠짐");
  ok(m.rounds.indexOf("CBT 2회차") < m.rounds.indexOf("8회차"), "밀린 회차: 회차 숫자 차례(2 < 8)");
  m = miss("병");
  ok(m.rounds.includes("CBT 1회차") && m.rounds.includes("CBT 2회차") && m.rounds.indexOf("CBT 1회차") < m.rounds.indexOf("CBT 2회차"), "처음 보는 이름은 지난 회차 모두");
  ok(miss("").error === "bad data", "이름 없이 밀린 회차 요청 거부");
  let s = post({ kind: "exam", round: "CBT 2회차", name: "을", score: 66, leaves: 2, makeup: 1 });
  ok(s.ok && s.status === "첫 응시, 보충", "밀린 회차 제출은 첫 응시, 보충");
  ok(!miss("을").rounds.includes("CBT 2회차"), "보충으로 본 회차는 목록에서 빠짐");
  s = post({ kind: "exam", round: "CBT 1회차", name: "갑", score: 90, leaves: 0, makeup: 1 });
  ok(s.ok && s.status === "재응시", "이미 본 회차를 보충으로 내면 재응시");
  const res = post({ kind: "auto", key: "test-auto-1111", action: "results", round: "CBT 2회차" });
  ok(res.ok && res.rows.length === 2 && res.rows.find(x => x.score === 66).late === true && res.rows.find(x => x.score === 70).late === false, "자동 결과에 보충 표시");
  ok(res.rows.every(x => /^\d{8}$/.test(x.date)), "자동 결과에 학생별 제출 날짜(yyyyMMdd)");
  ok(post({ kind: "exam", round: "CBT 10회차", name: "을", score: 80, leaves: 0, makeup: 1 }).status === "첫 응시", "지금 회차는 makeup이 와도 보통 응시");
  A({ action: "close" });
  m = miss("병");
  ok(m.ok && m.open === false && m.rounds.includes("CBT 1회차") && m.rounds.includes("CBT 10회차") && m.minutes === 60, "닫혀 있어도 밀린 회차를 알려 줌(마지막 회차 포함)");
  ok(!miss("을").rounds.includes("CBT 10회차"), "닫힌 뒤에도 본 회차는 빠짐");
  ok(post({ kind: "exam", round: "CBT 1회차", name: "병", score: 40, leaves: 0, makeup: 1 }).status === "첫 응시, 보충", "닫힌 시간의 보충 제출은 첫 응시, 보충(마감 후 없음)");
  ok(post({ kind: "exam", round: "CBT 10회차", name: "병", score: 44, leaves: 0, makeup: 1 }).status === "첫 응시, 보충", "닫힌 뒤 마지막 회차도 보충으로 받음");
  ok(post({ kind: "exam", round: "CBT 10회차", name: "정", score: 30, leaves: 0 }).status === "첫 응시, 마감 후", "보충이 아닌 늦은 제출은 그대로 마감 후");
}
// 공개 점수표(auto board_put·board_code, 학생 kind:"board")
{
  const A = o => post(Object.assign({ kind: "auto", key: "test-auto-1111" }, o));
  ok(post({ kind: "board", code: "1234" }).error === "nocode", "코드 정하기 전에는 점수표 안 줌");
  ok(A({ action: "board_code", code: "12" }).error === "code", "짧은 코드 거부");
  ok(A({ action: "board_code", code: "4821" }).ok, "반 코드 정하기");
  ok(post({ kind: "board", code: "4821" }).error === "empty", "올리기 전에는 빈 점수표");
  const big = "=<!doctype html>" + "가나다라".repeat(25000) + "+끝";
  const up = A({ action: "board_put", html: big });
  ok(up.ok && up.parts === 3 && up.code === true, "점수표 올리기(여러 칸으로 나눔)");
  const g = post({ kind: "board", code: "4821" });
  ok(g.ok && g.html === big && g.at, "반 코드로 점수표 받기(그대로)");
  ok(post({ kind: "board", code: "0000" }).error === "code", "틀린 코드 거부");
  ok(post({ kind: "board", key: "x", code: "" }).error === "code", "빈 코드 거부");
  A({ action: "board_put", html: "<p>짧음</p>" });
  ok(post({ kind: "board", code: "4821" }).html === "<p>짧음</p>", "다시 올리면 예전 칸이 남지 않음");
  ok(post({ kind: "auto", key: "nope", action: "board_put", html: "x" }).ok === false, "자동 키 없이 올리기 거부");
  for (let i = 0; i < 30; i++) post({ kind: "board", code: "9999" });
  ok(post({ kind: "board", code: "4821" }).error === "locked", "30번 틀리면 잠금");
}
// 기록용 CBT 켜기·끄기, 신고 읽기·처리 칸 쓰기
{
  const A = o => post(Object.assign({ kind: "auto", key: "test-auto-1111" }, o));
  const T = o => post(Object.assign({ kind: "admin", pw: "test-pw-0000" }, o));
  const cfgNow = () => JSON.parse(ctx.doGet({ parameter: { action: "config" } }).s);
  A({ action: "open", round: "CBT 70회차", minutes: 30 });
  ok(cfgNow().open === true && cfgNow().cbt === "on", "켜져 있을 때 열림");
  Object.keys(cache).forEach(k => delete cache[k]);   // 앞 시험이 일부러 잠근 것을 푼다
  const off = T({ action: "cbt_off" });
  ok(off.ok && off.cfg.cbt === "off" && cfgNow().open === false && cfgNow().cbt === "off", "끄면 닫히고 cbt off");
  ok(props.AUTO_SCHEDULE === "off" && props.CBT_MODE === "off", "끄면 자동 시간표도 멈춤");
  ok(A({ action: "open", round: "CBT 71회차", minutes: 30 }).error === "cbtoff", "꺼진 동안 자동 열기 거부");
  ok(T({ action: "open", round: "CBT 71회차", minutes: 30 }).error === "cbtoff", "꺼진 동안 교사 열기 거부");
  ok(post({ kind: "missing", name: "병" }).error === "cbtoff", "꺼진 동안 밀린 회차 보충 거부");
  ok(post({ kind: "exam", round: "CBT 70회차", name: "늦게", score: 50, leaves: 0, sid: "late70abc1" }).ok, "끄기 전에 시작한 시험의 제출은 받음");
  ctx.자동시간표_확인(new Date("2026-12-07T01:05:00Z"));   // 월요일 10:05(서울)
  ok(cfgNow().open === false, "꺼진 동안 자동 시간표가 열지 않음");
  const on = A({ action: "cbt_on" });
  ok(on.ok && on.cfg.cbt === "on" && props.AUTO_SCHEDULE === "on" && triggers.some(t => t.getHandlerFunction() === "자동시간표_확인"), "켜면 자동 시간표 다시 돎");
  ok(A({ action: "open", round: "CBT 71회차", minutes: 30 }).cfg.open === true, "켠 뒤 열기");
  post({ kind: "report", id: "a|1", shown: "보기", memo: "정답이 이상함" });
  const rp = A({ action: "reports" });
  ok(rp.ok && rp.rows.length >= 1 && rp.rows.some(x => x.id === "a|1" && x.memo === "정답이 이상함" && x.row >= 2), "자동 키로 신고 읽기");
  const row = rp.rows.find(x => x.id === "a|1").row;
  ok(A({ action: "report_mark", marks: [{ row, text: "고침 abc123" }] }).marked === 1, "처리 칸 쓰기");
  ok(A({ action: "reports", from: row }).rows[0].done === "고침 abc123", "처리 칸 읽기");
  ok(post({ kind: "auto", key: "nope", action: "reports" }).ok === false, "자동 키 없이 신고 읽기 거부");
}
console.log(fails ? `실패 ${fails}건` : "Apps Script 가짜 시트 시험 모두 통과");
process.exit(fails ? 1 : 0);
