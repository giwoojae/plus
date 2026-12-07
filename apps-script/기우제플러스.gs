/**
 * 기우제반 플러스 시험 기록 스크립트 (SPEC 7-2, 7-4, 9절)
 *
 * 붙이는 곳: script.google.com 에서 새 프로젝트(독립 프로젝트)
 * 처음 한 번: 함수 목록에서 '설정하기' 실행 → 배포 > 새 배포 > 웹 앱(실행: 나, 액세스: 모든 사용자)
 *            → 웹 앱 주소를 docs/index.html 의 SHEET_URL 에 넣는다.
 * 고친 뒤: 저장 + 배포 관리 > 수정 > 새 버전 (doGet·doPost가 바뀐 경우)
 * 교사용 화면: 앱 주소 뒤에 #teacher. 비밀번호는 TEACHER_PW_INIT에 적고 '설정하기'를 실행해 저장한다.
 *   시험 열기·닫기, 회차·제한 시간, 결과 보기, 기록표용 CSV 내려받기를 그 화면에서 한다(시트를 열 필요 없음).
 * 자동 열기·닫기: tools/시험_열고닫기.ps1 (kind:"auto", AUTO_KEY). 키는 그 스크립트의 '키만들기'가 만들어 붙여넣기 판에 넣는다.
 *
 * 탭
 *   설정    : B1 회차(기록표 회차 이름과 똑같이, 예: 8회차) / B2 상태(열림·닫힘) / B3 제한 시간(분)
 *   결과    : 제출 한 번에 한 줄. 회차 | 이름 | 점수 | 탭 이탈 | 상태 | 제출 시각 | 브라우저 | 제출 번호
 *             | 문항 채점 | 원래 점수 | 맞음 처리 문항 | 고침 순번
 *             고침 순번은 마지막으로 반영한 점수 고치기 요청의 순번(학생이 누른 시각)이다. 늦게 온 예전 요청을 무시하는 데 쓴다.
 *             제출 번호는 제출 응답으로 학생 기기에 돌려주며, 기기의 '내 시험 결과'와 이 줄을 잇는 열쇠다.
 *             문항 채점은 문항마다 유형 글자(T 진위·M 연결·C 4지선다·S 단답·N 계산·D 서술) + o/x 이다.
 *             점수는 학생 기기가 보낸 값이 아니라 이 채점과 시트의 배점(PTS)으로 계산한다.
 *             학생이 시험 결과 화면에서 '맞음으로 표시'를 누르면(kind:"fix") 점수 칸을 고친 점수로 바꾸고
 *             원래 점수·맞음 처리 문항 번호를 옆 칸에 남긴다. 모두 되돌리면 옆 칸을 비운다.
 *   기록표용 : '기록표용_만들기'를 실행하면 설정 회차의 첫 응시만 이름 | 점수 로 정리한다(CSV로 내려받아 점수표에 넣음)
 *   신고    : 학습 화면의 '이 문제 신고'. 시각 | 문항 id | 보인 내용 | 사유 | 처리
 *            '맞음으로 표시'를 누르면 사유 칸이 '인정 답안 제안: (학생 답)'인 줄이 들어간다(학번·이름 없음).
 */

const T_SET = '설정', T_RES = '결과', T_REC = '기록표용', T_REP = '신고', T_BOARD = '공개점수표';
// 공개 점수표: 학교 PC가 통합 점수표 HTML을 올리고(auto board_put), 학생은 반 코드로 앱에서 본다(kind:"board").
// HTML은 칸 하나에 다 안 들어가므로 BOARD_CHUNK 글자씩 A열에 나눠 둔다(수식으로 읽히지 않게 앞에 'x'를 붙임).
const BOARD_CHUNK = 40000, BOARD_FAIL_LIMIT = 30;
const HEAD = {
  [T_RES]: ['회차', '이름', '점수', '탭 이탈', '상태', '제출 시각', '브라우저', '제출 번호', '문항 채점', '원래 점수', '맞음 처리 문항', '고침 순번'],
  [T_REC]: ['이름', '점수'],
  [T_REP]: ['시각', '문항 id', '보인 내용', '사유', '처리']
};
const NCOL = 12;             // 결과 탭 칸 수
// 문항 유형 글자별 배점(앱의 EXAM_PLAN 배점과 같아야 한다. tools/mock_gas.js가 확인). S·D만 스스로 맞음 처리 대상
const PTS = { T: 2, M: 2, C: 2, S: 4, N: 4, D: 4 };
const SELF_OK = 'SD';
const REPORT_PER_DAY = 50;   // 같은 문항 신고를 하루에 받는 최대 수
// 교사용 화면(#teacher) 비밀번호. 붙여 넣은 뒤 여기에 적고 '설정하기'를 한 번 실행하면 스크립트 속성에 저장된다.
// 공개 저장소에는 비워 둔다(저장된 뒤에는 이 줄을 다시 비워도 된다).
const TEACHER_PW_INIT = '';
const PW_FAIL_LIMIT = 10;     // 10분 안에 비밀번호를 이만큼 틀리면 10분 동안 교사용 명령을 막는다
// 자동 열기·닫기 키(kind:"auto"). 교사 PC의 tools/시험_열고닫기.ps1 이 쓴다.
// 할 수 있는 일: 현황·열기·닫기·자동 시간표 켜고 끄기·기록용 CBT 켜고 끄기·회차별 첫 응시 결과 읽기(점수표 자동 만들기용)
// ·신고 목록 읽기와 처리 칸 쓰기(신고에는 학번·이름이 없다).
// 교사 비밀번호와 따로 둔다(비밀번호·기록표 만들기는 못 한다). 공개 저장소에는 비워 둔다.
const AUTO_KEY_INIT = '';
// 자동 시간표: 이 시간 동안 시험을 연다(시작 시각 포함, 끝 시각에 닫음). 시각은 서울 기준, 1분마다 확인한다.
// 평일은 월~금(공휴일 구분 없음) 8시~21시, 주말은 토·일 10시~21시. 둘 다 매시 정각에 열고 59분에 닫는다.
// 칸이 시작될 때마다 지금 회차의 숫자를 1 올린 새 회차로 연다(8회차 → 9회차). 제한 시간은 설정 탭 B3를 그대로 쓴다.
const hourly_ = hs => hs.map(h => { const p = ('0' + h).slice(-2); return [p + ':00', p + ':59']; });
const AUTO_SLOTS_WEEKDAY = hourly_([8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
const AUTO_SLOTS_WEEKEND = hourly_([10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
const AUTO_EVERY_MIN = 1;

/* ---------- 공통 ---------- */
function ss_() {
  const id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  if (id) return SpreadsheetApp.openById(id);
  const active = SpreadsheetApp.getActive();
  if (active) return active;
  throw new Error('먼저 편집기에서 설정하기를 실행하십시오.');
}
// 이름 비교는 띄어쓰기를 무시한다(홍 길동 = 홍길동)
function norm_(s) { return String(s == null ? '' : s).replace(/^'/, '').replace(/\s+/g, ''); }
// =, +, -, @로 시작하는 글이 수식으로 읽히지 않게 한다
function safe_(s) { s = String(s); return /^[=+@-]/.test(s) ? "'" + s : s; }
function tab_(ss, name) {
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    if (HEAD[name]) { sh.getRange(1, 1, 1, HEAD[name].length).setValues([HEAD[name]]).setFontWeight('bold'); sh.setFrozenRows(1); }
  }
  return sh;
}
function out_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
function config_(ss) {
  const v = tab_(ss, T_SET).getRange('B1:B3').getValues();
  const round = String(v[0][0]).trim();
  const open = String(v[1][0]).trim() === '열림';
  const minutes = Math.max(1, Math.round(Number(v[2][0]) || 30));
  // '연습'은 앱이 연습 화면(기록을 보내지 않음)으로 다루므로 실제 시험 회차로 열지 않는다(설정 탭에 직접 적은 경우)
  // 기록용 CBT가 꺼져 있으면(CBT_MODE off) 설정 탭이 '열림'이어도 닫힌 것으로 본다
  const on = cbtOn_();
  return { round: round, open: on && open && !!round && round !== '연습', minutes: minutes, cbt: on ? 'on' : 'off' };
}

/* ---------- 기록용 CBT 켜기·끄기 ---------- */
// 끄면: 시험을 닫고, 자동 시간표를 멈추고, 앱 첫 화면에서 '시험(CBT)'이 사라지고, 밀린 회차 보충도 막는다.
// 기록·점수표는 그대로 남는다. 켜면 자동 시간표도 다시 돈다.
function cbtOn_() { return PropertiesService.getScriptProperties().getProperty('CBT_MODE') !== 'off'; }
function setCbt_(ss, on) {
  const props = PropertiesService.getScriptProperties();
  props.setProperty('CBT_MODE', on ? 'on' : 'off');
  props.setProperty('AUTO_SCHEDULE', on ? 'on' : 'off');
  if (on) {
    if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === '자동시간표_확인'))
      ScriptApp.newTrigger('자동시간표_확인').timeBased().everyMinutes(AUTO_EVERY_MIN).create();
  } else {
    tab_(ss, T_SET).getRange('B2').setValue('닫힘');
    props.setProperty('AUTO_OPEN', '0');
  }
}
function 기록용CBT_켜기() { setCbt_(ss_(), true); Logger.log('기록용 CBT를 켰습니다(자동 시간표 포함).'); }
function 기록용CBT_끄기() { setCbt_(ss_(), false); Logger.log('기록용 CBT를 껐습니다(시험 닫힘, 자동 시간표 멈춤).'); }

/* ---------- 처음 설정 ---------- */
function 설정하기() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('SHEET_ID');
  const ss = id ? SpreadsheetApp.openById(id) : (SpreadsheetApp.getActive() || SpreadsheetApp.create('기우제플러스 기록'));
  props.setProperty('SHEET_ID', ss.getId());
  if (TEACHER_PW_INIT) { props.setProperty('TEACHER_PW', String(TEACHER_PW_INIT)); Logger.log('교사용 비밀번호를 저장했습니다.'); }
  if (AUTO_KEY_INIT) { props.setProperty('AUTO_KEY', String(AUTO_KEY_INIT)); Logger.log('자동 열기·닫기 키를 저장했습니다.'); }
  Logger.log('기록 시트 주소: ' + ss.getUrl());
  const st = tab_(ss, T_SET);
  st.getRange('A1:A3').setValues([['회차'], ['상태'], ['제한 시간(분)']]).setFontWeight('bold');
  if (!st.getRange('B2').getValue()) st.getRange('B2').setValue('닫힘');
  if (!st.getRange('B3').getValue()) st.getRange('B3').setValue(30);
  st.getRange('B2').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['열림', '닫힘'], true).build());
  st.getRange('A5').setValue('회차는 기록표의 회차 이름과 똑같이 적습니다(예: 8회차). 시험을 열 때 상태를 열림, 끝나면 닫힘으로 바꿉니다. 학생은 제출 직후 점수·정답·해설을 봅니다.');
  [T_RES, T_REC, T_REP].forEach(n => tab_(ss, n));
  noteRound_(config_(ss).round);   // 새 판을 붙여 넣은 뒤 지금 회차를 회차 기록의 시작으로 남긴다
  const s1 = ss.getSheetByName('시트1'); if (s1 && ss.getSheets().length > 1) ss.deleteSheet(s1);
  if (props.getProperty('AUTO_SCHEDULE') !== 'off') 자동시간표_켜기();
  Logger.log('설정 완료');
}

/* ---------- 앱이 읽는 설정 ---------- */
function doGet(e) {
  if (e && e.parameter && e.parameter.action === 'config') {
    try { const c = config_(ss_()); noteRound_(c.round); c.ok = true; return out_(c); }
    catch (err) { return out_({ ok: false, error: String(err) }); }
  }
  return ContentService.createTextOutput('기우제반 플러스 기록 서버가 동작 중입니다.');
}

/* ---------- 앱이 보내는 기록 ---------- */
function doPost(e) {
  try {
    const d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const lock = LockService.getScriptLock();
    // 시험이 끝나는 순간 한 반이 한꺼번에 제출하므로 넉넉히 기다린다. 못 얻으면 'busy'(앱이 잠시 뒤 다시 보냄)
    if (!lock.tryLock(30000)) return out_({ ok: false, error: 'busy' });
    try {
      const ss = ss_();
      let r;
      if (d.kind === 'exam') r = exam_(ss, d);
      else if (d.kind === 'report') r = report_(ss, d);
      else if (d.kind === 'suggest') r = suggest_(ss, d);
      else if (d.kind === 'fix') r = fix_(ss, d);
      else if (d.kind === 'missing') r = missing_(ss, d);
      else if (d.kind === 'board') r = board_(ss, d);
      else if (d.kind === 'admin') r = admin_(ss, d);
      else if (d.kind === 'auto') r = auto_(ss, d);
      else r = { ok: false, error: 'kind' };
      SpreadsheetApp.flush();   // 잠금을 풀기 전에 쓴 내용을 반영한다(다음 요청이 바로 읽도록)
      return out_(r);
    } finally { lock.releaseLock(); }
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  }
}

function exam_(ss, d) {
  const name = String(d.name || '').replace(/\s+/g, ' ').trim().slice(0, 20);
  const marks = d.marks == null ? '' : String(d.marks);
  // 문항 채점은 모두 맞혀도 100점을 넘지 않아야 한다(맞음 처리 뒤에도 100점 이하)
  if (marks && (!marksOk_(marks) || marksScore_(marks.replace(/x/g, 'o'), []) > 100)) return { ok: false, error: 'bad data' };
  const score = marks ? marksScore_(marks, []) : Number(d.score), leaves = Math.max(0, Math.round(Number(d.leaves) || 0));
  const round = String(d.round || '').trim();
  const cfg = config_(ss);
  noteRound_(cfg.round);
  const sh = resTab_(ss);
  const n = sh.getLastRow();
  const rows = n >= 2 ? sh.getRange(2, 1, n - 1, 8).getValues() : [];
  // 앱이 만든 제출 번호를 쓴다. 같은 번호가 이미 있으면 다시 보낸 것이므로 줄을 늘리지 않는다.
  // 회차 검사보다 먼저 본다: 기록은 됐는데 응답을 못 받은 사이 교사가 다음 회차를 열어도 다시 보내기가 성공한다.
  const sid = /^[a-z0-9]{6,24}$/.test(String(d.sid || '')) ? String(d.sid) : newSid_();
  const dup = rows.find(r => String(r[7]) === sid);
  if (dup) return { ok: true, status: String(dup[4]), sid: sid };
  // 지금 회차가 아니어도, 예전에 열었던 회차(교사 화면에서 다음 회차를 열기 전 회차, 결과 탭에 이미 있는 회차)면 받는다.
  // 시험 도중 교사가 다음 회차를 열었을 때 그 전에 시작한 학생의 제출이 사라지지 않게 한다('마감 후'로 남김).
  const current = round === cfg.round;
  const known = current || pastRounds_().indexOf(round) >= 0 || rows.some(r => String(r[0]).replace(/^'/, '') === round);
  if (!name || !Number.isInteger(score) || score < 0 || score > 100 || !round || !known)
    return { ok: false, error: 'bad data' };
  const again = rows.some(r => String(r[0]) === round && norm_(r[1]) === norm_(name));
  const st = [again ? '재응시' : '첫 응시'];
  // 밀린 회차 이어 보기(kind:"missing"으로 받은 지난 회차): 처음 보는 회차면 '보충'으로 남긴다(첫 응시로 점수표에 들어감).
  // 시험이 닫혀 있어도 언제든 볼 수 있다(닫힌 뒤의 마지막 회차도 지난 회차로 본다). 보충은 '마감 후'를 붙이지 않는다.
  const makeup = !!d.makeup && (!current || !cfg.open);
  if (makeup && !again) st.push('보충');
  if (!makeup && (!cfg.open || !current)) st.push('마감 후');
  const when = d.submitted ? new Date(d.submitted) : new Date();
  sh.appendRow([safe_(round), safe_(name), score, leaves, st.join(', '), isNaN(when) ? new Date() : when, safe_(String(d.browser || '').slice(0, 60)), sid, marks, '', '', '']);
  return { ok: true, status: st.join(', '), sid: sid };
}
// 밀린 회차: 결과 탭에 첫 응시가 있는 지난 회차 가운데 이 이름으로 낸 줄이 없는 회차(오래된 것부터).
// 시험이 닫혀 있어도 알려 준다(언제든 보충 응시). 열려 있으면 지금 회차는 빼고, 닫혀 있으면 마지막 회차도 넣는다.
// 돌려주는 것은 회차 이름과 제한 시간뿐이다.
function missing_(ss, d) {
  const name = norm_(String(d.name || '').slice(0, 40));
  if (!name) return { ok: false, error: 'bad data' };
  if (!cbtOn_()) return { ok: false, error: 'cbtoff' };
  const cfg = config_(ss);
  const sh = resTab_(ss);
  const n = sh.getLastRow();
  const rows = n >= 2 ? sh.getRange(2, 1, n - 1, 5).getValues() : [];
  const num = k => { const m = /(\d+)(?!.*\d)/.exec(k); return m ? Number(m[1]) : 0; };
  const cur = num(cfg.round), all = {}, mine = {};
  rows.forEach(r => {
    const k = String(r[0]).replace(/^'/, '').trim();
    if (!k || k === '연습') return;
    if (String(r[4]).indexOf('첫 응시') >= 0) all[k] = true;
    if (norm_(r[1]) === name) mine[k] = true;
  });
  const list = Object.keys(all).filter(k => !mine[k] && (cfg.open ? k !== cfg.round && (!cur || num(k) < cur) : (!cur || num(k) <= cur)))
    .sort((a, b) => num(a) - num(b) || (a < b ? -1 : a > b ? 1 : 0));
  return { ok: true, open: cfg.open, round: cfg.round, minutes: cfg.minutes, rounds: list.slice(0, 50) };
}
// 결과 탭(예전 판이면 새 칸 제목을 채운다)
function resTab_(ss) {
  const sh = tab_(ss, T_RES);
  const h = sh.getRange(1, 1, 1, NCOL).getValues()[0];
  HEAD[T_RES].forEach((t, i) => { if (!h[i]) sh.getRange(1, i + 1).setValue(t).setFontWeight('bold'); });
  return sh;
}
// 교사 화면에서 다른 회차를 열 때 이전 회차를 최근 10개까지 스크립트 속성에 남긴다
function pastRounds_() {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('PAST_ROUNDS') || '[]'); } catch (e) { return []; }
}
function addPastRound_(r) {
  if (!r || r === '연습') return;
  const list = pastRounds_().filter(x => x !== r); list.push(r);
  PropertiesService.getScriptProperties().setProperty('PAST_ROUNDS', JSON.stringify(list.slice(-10)));
}
// 설정 탭 B1을 시트에서 직접 바꾼 경우에도 이전 회차를 남긴다(학생이 시험 정보를 읽을 때 확인)
function noteRound_(r) {
  const props = PropertiesService.getScriptProperties(), prev = props.getProperty('CUR_ROUND') || '';
  if (r === prev) return;
  if (prev) addPastRound_(prev);
  props.setProperty('CUR_ROUND', r);
}
function marksOk_(m) { return m.length <= 200 && /^([TMCSND][ox])+$/.test(m); }
// 문항 채점 + 맞음 처리한 문항 번호(1부터)로 점수를 계산한다
function marksScore_(m, nums) {
  let s = 0;
  for (let i = 0; i < m.length / 2; i++) if (m[2 * i + 1] === 'o' || nums.indexOf(i + 1) >= 0) s += PTS[m[2 * i]];
  return s;
}

/* 시험 점수 고치기(SPEC_1124 D): 제출 번호 + 지금 맞음 처리한 문항 번호 집합. 같은 요청이 두 번 와도 같은 결과 */
function fix_(ss, d) {
  const sid = String(d.sid || '');
  if (!/^[a-z0-9]{6,24}$/.test(sid)) return { ok: false, error: 'sid' };
  const sh = resTab_(ss);
  const n = sh.getLastRow();
  const rows = n >= 2 ? sh.getRange(2, 1, n - 1, NCOL).getValues() : [];
  const k = rows.findIndex(r => String(r[7]) === sid);
  if (k < 0) return { ok: false, error: 'sid' };
  const m = String(rows[k][8] || '');
  if (!marksOk_(m)) return { ok: false, error: 'old' };
  if (!Array.isArray(d.nums) || d.nums.length > 100) return { ok: false, error: 'num' };
  const nums = [];
  for (const x of d.nums) {
    const i = Number(x);
    if (!Number.isInteger(i) || i < 1 || i > m.length / 2) return { ok: false, error: 'num' };
    if (SELF_OK.indexOf(m[2 * i - 2]) < 0 || m[2 * i - 1] !== 'x') return { ok: false, error: 'num' };
    if (nums.indexOf(i) < 0) nums.push(i);
  }
  nums.sort((a, b) => a - b);
  const orig = marksScore_(m, []), score = marksScore_(m, nums);
  if (score > 100) return { ok: false, error: 'num' };
  // 순번(seq, 학생이 누른 시각): 늦게 도착한 예전 요청이 더 새 상태를 덮어쓰지 않게 한다(다른 탭·새로고침 전 요청)
  // 마지막 순번은 결과 탭 '고침 순번' 칸에 남긴다(캐시는 사라질 수 있어 쓰지 않는다)
  const seq = Number(d.seq) || 0, last = Number(rows[k][11]) || 0;
  if (seq && last && seq < last) return { ok: true, sid: sid, stale: true, score: Number(rows[k][2]) };
  sh.getRange(k + 2, 3).setValue(score);
  sh.getRange(k + 2, 10, 1, 2).setValues([nums.length ? [orig, nums.join(', ')] : ['', '']]);
  if (seq) sh.getRange(k + 2, 12).setValue(seq);
  return { ok: true, sid: sid, score: score, orig: orig, nums: nums };
}
// 제출 번호: 영문 소문자·숫자 12자(시각 + 무작위)
function newSid_() { return (Date.now().toString(36) + Math.random().toString(36).slice(2, 8) + '000000').slice(0, 12); }

function report_(ss, d) {
  const id = String(d.id || '').slice(0, 60);
  if (!id) return { ok: false, error: 'bad data' };
  return addReport_(ss, id, String(d.shown || ''), String(d.memo || '').slice(0, 100));
}

/* 인정 답안 제안(SPEC_1124 D): '맞음으로 표시'를 누르면 문항 번호와 학생 답만 신고 탭에 남긴다 */
function suggest_(ss, d) {
  const id = String(d.id || '').slice(0, 60);
  const answer = String(d.answer || '').replace(/\s+/g, ' ').trim().slice(0, 100);
  if (!id || !answer) return { ok: false, error: 'bad data' };
  return addReport_(ss, id, String(d.shown || ''), '인정 답안 제안: ' + answer);
}

function addReport_(ss, id, shown, memo) {
  const sh = tab_(ss, T_REP);
  const n = sh.getLastRow();
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const rows = n >= 2 ? sh.getRange(2, 1, n - 1, 2).getValues() : [];
  const cnt = rows.filter(r => String(r[1]) === id && new Date(r[0]) >= today).length;
  if (cnt >= REPORT_PER_DAY) return { ok: true, skipped: true };
  sh.appendRow([new Date(), safe_(id), safe_(shown.slice(0, 200)), safe_(memo), '']);
  return { ok: true };
}

/* ---------- 교사용 화면(#teacher) ---------- */
// action: status(현황만) | open(회차·시간을 적고 열림) | close(닫힘) | record(기록표용 탭 만들기)
function admin_(ss, d) {
  const pw = PropertiesService.getScriptProperties().getProperty('TEACHER_PW') || '';
  const cache = CacheService.getScriptCache();
  const fails = Number(cache.get('pwfail') || 0);
  if (!pw) return { ok: false, error: 'nopw' };
  if (fails >= PW_FAIL_LIMIT) return { ok: false, error: 'locked' };
  if (String(d.pw || '') !== pw) { cache.put('pwfail', String(fails + 1), 600); return { ok: false, error: 'pw' }; }
  if (fails) cache.remove('pwfail');   // 맞게 들어오면 틀린 횟수를 지운다
  const st = tab_(ss, T_SET);
  const a = String(d.action || 'status');
  if (a === 'open') {
    const r = String(d.round || '').replace(/\s+/g, ' ').trim().slice(0, 20);
    const m = Math.max(1, Math.min(180, Math.round(Number(d.minutes) || 30)));
    if (!r) return { ok: false, error: 'round' };
    if (r === '연습') return { ok: false, error: 'demo' };   // 앱이 '연습'을 연습 화면(기록 안 보냄)으로 다룬다
    if (!cbtOn_()) return { ok: false, error: 'cbtoff' };   // 기록용 CBT를 켠 뒤에 연다
    const before = config_(ss).round;
    if (before && before !== r) addPastRound_(before);
    st.getRange('B1:B3').setValues([[safe_(r)], ['열림'], [m]]);
  } else if (a === 'close') {
    st.getRange('B2').setValue('닫힘');
  } else if (a === 'cbt_on' || a === 'cbt_off') {
    setCbt_(ss, a === 'cbt_on');
  } else if (a === 'record') {
    기록표용_만들기(String(d.round || '').trim() || undefined);
  }
  const cfg = config_(ss);
  cfg.state = String(st.getRange('B2').getValue()).trim();
  const round = String(d.round || '').trim() || cfg.round;
  const sh = tab_(ss, T_RES);
  const n = sh.getLastRow();
  const all = n >= 2 ? sh.getRange(2, 1, n - 1, NCOL).getValues() : [];
  const rounds = [];
  all.forEach(r => { const k = String(r[0]).replace(/^'/, ''); if (k && rounds.indexOf(k) < 0) rounds.push(k); });
  const rows = all.filter(r => String(r[0]).replace(/^'/, '') === round).map(r => ({
    name: String(r[1]).replace(/^'/, ''), score: r[2], leaves: r[3], status: String(r[4]),
    at: r[5] instanceof Date ? r[5].toISOString() : String(r[5]),
    orig: r[9], self: String(r[10] || '')
  }));
  return { ok: true, cfg: cfg, round: round, rows: rows, rounds: rounds };
}

/* ---------- 자동 열기·닫기(kind:"auto") ---------- */
// action: status | open(round·minutes) | close. 돌려주는 것은 설정과 지금 회차 제출 수뿐(이름·점수 없음)
function auto_(ss, d) {
  const key = PropertiesService.getScriptProperties().getProperty('AUTO_KEY') || '';
  const cache = CacheService.getScriptCache();
  const fails = Number(cache.get('autofail') || 0);
  if (!key) return { ok: false, error: 'nokey' };
  if (fails >= PW_FAIL_LIMIT) return { ok: false, error: 'locked' };
  if (String(d.key || '') !== key) { cache.put('autofail', String(fails + 1), 600); return { ok: false, error: 'key' }; }
  if (fails) cache.remove('autofail');
  const st = tab_(ss, T_SET);
  const a = String(d.action || 'status');
  if (a === 'open') {
    const r = String(d.round || '').replace(/\s+/g, ' ').trim().slice(0, 20);
    const m = Math.max(1, Math.min(180, Math.round(Number(d.minutes) || 30)));
    if (!r) return { ok: false, error: 'round' };
    if (r === '연습') return { ok: false, error: 'demo' };
    if (!cbtOn_()) return { ok: false, error: 'cbtoff' };
    const before = config_(ss).round;
    if (before && before !== r) addPastRound_(before);
    st.getRange('B1:B3').setValues([[safe_(r)], ['열림'], [m]]);
  } else if (a === 'close') {
    st.getRange('B2').setValue('닫힘');
  } else if (a === 'schedule_on' || a === 'schedule_off') {
    PropertiesService.getScriptProperties().setProperty('AUTO_SCHEDULE', a === 'schedule_on' ? 'on' : 'off');
  } else if (a === 'cbt_on' || a === 'cbt_off') {
    setCbt_(ss, a === 'cbt_on');
  } else if (a === 'reports') {
    // 신고 탭(학번·이름 없음): 줄 번호와 함께 돌려준다. from(줄 번호)부터만 받을 수 있다
    const rp = tab_(ss, T_REP), last = rp.getLastRow(), from = Math.max(2, Math.round(Number(d.from) || 2));
    const vals = last >= from ? rp.getRange(from, 1, last - from + 1, 5).getValues() : [];
    return { ok: true, rows: vals.map((r, i) => ({ row: from + i, at: r[0] instanceof Date ? r[0].toISOString() : String(r[0]),
      id: String(r[1]).replace(/^'/, ''), shown: String(r[2]).replace(/^'/, ''), memo: String(r[3]).replace(/^'/, ''), done: String(r[4]).replace(/^'/, '') })) };
  } else if (a === 'report_mark') {
    // 처리 칸 쓰기: marks = [{row, text}]
    const rp = tab_(ss, T_REP), last = rp.getLastRow();
    const marks = Array.isArray(d.marks) ? d.marks.slice(0, 500) : [];
    let n = 0;
    marks.forEach(m => { const r = Math.round(Number(m.row)); if (r >= 2 && r <= last) { rp.getRange(r, 5).setValue(safe_(String(m.text || '').slice(0, 100))); n++; } });
    return { ok: true, marked: n };
  } else if (a === 'board_put') {
    return boardPut_(ss, d);
  } else if (a === 'board_code') {
    const c = String(d.code || '').trim();
    if (!/^\d{4,8}$/.test(c)) return { ok: false, error: 'code' };
    PropertiesService.getScriptProperties().setProperty('BOARD_CODE', c);
    return { ok: true };
  } else if (a === 'rounds' || a === 'results') {
    return autoResults_(ss, a, String(d.round || '').trim());
  } else if (a !== 'status') return { ok: false, error: 'action' };
  const cfg = config_(ss);
  noteRound_(cfg.round);
  cfg.state = String(st.getRange('B2').getValue()).trim();
  cfg.schedule = PropertiesService.getScriptProperties().getProperty('AUTO_SCHEDULE') === 'off' ? 'off' : 'on';
  const sh = tab_(ss, T_RES);
  const n = sh.getLastRow();
  const col = n >= 2 ? sh.getRange(2, 1, n - 1, 1).getValues() : [];
  const count = col.filter(r => String(r[0]).replace(/^'/, '') === cfg.round).length;
  return { ok: true, cfg: cfg, count: count };
}

// rounds: 회차마다 첫 응시 수·바뀜 표시(sig)·첫 제출 날짜, 지금 열린 회차
// results: 한 회차의 첫 응시만 이름·점수(맞음 처리 반영)·탭 이탈
// 제출 시각 → 'yyyyMMdd'(서울). 못 읽으면 ''
function day_(v) {
  const t = v instanceof Date ? v : new Date(v);
  return isNaN(t) ? '' : Utilities.formatDate(t, 'Asia/Seoul', 'yyyyMMdd');
}
function autoResults_(ss, a, want) {
  const cfg = config_(ss);
  const sh = resTab_(ss);
  const n = sh.getLastRow();
  const all = n >= 2 ? sh.getRange(2, 1, n - 1, NCOL).getValues() : [];
  const first = all.filter(r => String(r[4]).indexOf('첫 응시') >= 0);
  const rk = r => String(r[0]).replace(/^'/, '').trim();
  if (a === 'results') {
    if (!want) return { ok: false, error: 'round' };
    return { ok: true, round: want, rows: first.filter(r => rk(r) === want).map(r => ({
      name: String(r[1]).replace(/^'/, ''), score: Number(r[2]) || 0, leaves: Number(r[3]) || 0,
      late: String(r[4]).indexOf('보충') >= 0, date: day_(r[5]) })) };
  }
  const map = {};
  first.forEach(r => {
    const k = rk(r); if (!k) return;
    const m = map[k] || (map[k] = { round: k, count: 0, sum: 0, date: '' });
    m.count++; m.sum += (Number(r[2]) || 0) * 1000 + (Number(r[3]) || 0);
    const ds = day_(r[5]);
    if (ds && (!m.date || ds < m.date)) m.date = ds;
  });
  const rounds = Object.keys(map).map(k => ({ round: k, count: map[k].count, sig: map[k].count + ':' + map[k].sum, date: map[k].date }));
  return { ok: true, open: cfg.open ? cfg.round : '', rounds: rounds };
}

/* ---------- 공개 점수표 ---------- */
function boardPut_(ss, d) {
  const html = String(d.html || '');
  if (!html || html.length > 2000000) return { ok: false, error: 'html' };
  const sh = tab_(ss, T_BOARD);
  sh.clearContents();
  const parts = [];
  for (let i = 0; i < html.length; i += BOARD_CHUNK) parts.push(['x' + html.slice(i, i + BOARD_CHUNK)]);
  sh.getRange(1, 1, parts.length, 1).setValues(parts);
  const props = PropertiesService.getScriptProperties();
  props.setProperty('BOARD_N', String(parts.length));
  props.setProperty('BOARD_AT', new Date().toISOString());
  return { ok: true, parts: parts.length, code: !!props.getProperty('BOARD_CODE') };
}
// 학생이 반 코드를 넣으면 점수표 HTML을 돌려준다. 코드를 10분에 30번 넘게 틀리면 10분 동안 막는다.
function board_(ss, d) {
  const props = PropertiesService.getScriptProperties(), code = props.getProperty('BOARD_CODE') || '';
  const cache = CacheService.getScriptCache(), fails = Number(cache.get('boardfail') || 0);
  if (!code) return { ok: false, error: 'nocode' };
  if (fails >= BOARD_FAIL_LIMIT) return { ok: false, error: 'locked' };
  if (String(d.code || '').trim() !== code) { cache.put('boardfail', String(fails + 1), 600); return { ok: false, error: 'code' }; }
  const n = Number(props.getProperty('BOARD_N') || 0);
  if (!n) return { ok: false, error: 'empty' };
  const html = tab_(ss, T_BOARD).getRange(1, 1, n, 1).getValues().map(r => String(r[0]).slice(1)).join('');
  return { ok: true, html: html, at: props.getProperty('BOARD_AT') || '' };
}

/* ---------- 자동 시간표(시간 트리거) ---------- */
// 편집기에서 한 번 실행하면 5분마다 '자동시간표_확인'이 돈다('설정하기'도 이것을 부른다). 여러 번 실행해도 트리거는 하나.
function 자동시간표_켜기() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === '자동시간표_확인').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('자동시간표_확인').timeBased().everyMinutes(AUTO_EVERY_MIN).create();
  PropertiesService.getScriptProperties().setProperty('AUTO_SCHEDULE', 'on');
  Logger.log('자동 시간표를 켰습니다: 평일 8시~21시, 주말 10시~21시 매시 정각~59분');
}
function 자동시간표_끄기() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === '자동시간표_확인').forEach(t => ScriptApp.deleteTrigger(t));
  PropertiesService.getScriptProperties().setProperty('AUTO_SCHEDULE', 'off');
  Logger.log('자동 시간표를 껐습니다.');
}
// 회차 이름의 마지막 숫자를 1 올린다(8회차 → 9회차). 숫자가 없거나 비었거나 '연습'이면 1회차
function nextRound_(r) {
  r = String(r || '').trim();
  if (!r || r === '연습' || !/\d/.test(r)) return '1회차';
  return r.replace(/(\d+)(?!.*\d)/, n => String(Number(n) + 1));
}
// 지금 시각이 들어 있는 칸 이름(날짜#평일·주말#칸 번호). 칸 밖이면 ''
function slotNow_(now) {
  const day = Number(Utilities.formatDate(now, 'Asia/Seoul', 'u'));   // 1=월 … 7=일
  const kind = day > 5 ? 'E' : 'D', slots = day > 5 ? AUTO_SLOTS_WEEKEND : AUTO_SLOTS_WEEKDAY;
  const hm = Utilities.formatDate(now, 'Asia/Seoul', 'HH:mm'), date = Utilities.formatDate(now, 'Asia/Seoul', 'yyyy-MM-dd');
  const i = slots.findIndex(s => hm >= s[0] && hm < s[1]);
  return i < 0 ? '' : date + '#' + kind + i;
}
// 칸이 새로 시작되면 다음 회차로 열고, 칸이 끝났으면 자동으로 연 회차를 닫는다.
// 칸 안에서 선생님이 직접 닫으면 그 칸에는 다시 열지 않는다. 선생님이 다른 회차로 바꿔 열었으면 닫지 않는다.
function 자동시간표_확인(now) {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('AUTO_SCHEDULE') === 'off' || props.getProperty('CBT_MODE') === 'off') return;
  // 1분마다 돌므로 할 일이 없으면 시트를 열지 않고 바로 끝낸다(트리거 실행 시간 한도 절약)
  const slot = slotNow_(now instanceof Date ? now : new Date());
  const lastSlot = props.getProperty('AUTO_SLOT') || '';
  if (slot ? slot === lastSlot : props.getProperty('AUTO_OPEN') !== '1') return;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return;   // 다음 확인 때 다시 한다
  try {
    const ss = ss_(), st = tab_(ss, T_SET), cfg = config_(ss);
    const autoRound = props.getProperty('AUTO_ROUND') || '';
    if (slot && slot !== lastSlot) {
      const next = nextRound_(cfg.round);
      if (cfg.round && cfg.round !== next) addPastRound_(cfg.round);
      st.getRange('B1:B2').setValues([[safe_(next)], ['열림']]);
      noteRound_(next);
      props.setProperty('AUTO_SLOT', slot); props.setProperty('AUTO_ROUND', next); props.setProperty('AUTO_OPEN', '1');
    } else if (!slot && props.getProperty('AUTO_OPEN') === '1') {
      if (cfg.round === autoRound) st.getRange('B2').setValue('닫힘');
      props.setProperty('AUTO_OPEN', '0');
    }
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
}

/* ---------- 기록표에 넣기 ---------- */
// 설정 탭의 회차(또는 인자로 준 회차)의 '첫 응시'만 골라 기록표용 탭에 이름 | 점수 로 쓴다.
function 기록표용_만들기(round) {
  const ss = ss_();
  round = String(round || config_(ss).round).trim();
  const sh = tab_(ss, T_RES);
  const n = sh.getLastRow();
  const rows = n >= 2 ? sh.getRange(2, 1, n - 1, 5).getValues() : [];
  const seen = {}, out = [];
  rows.forEach(r => {
    if (String(r[0]) !== round || !/첫 응시/.test(String(r[4]))) return;   // 결과 탭을 정렬해도 재응시 점수가 들어가지 않게
    const key = norm_(r[1]);
    if (seen[key]) return;                       // 첫 응시 점수만 인정
    seen[key] = true;
    out.push([safe_(r[1]), r[2]]);               // 결과 탭에서 읽은 이름을 다시 쓸 때도 수식으로 읽히지 않게
  });
  const rec = tab_(ss, T_REC);
  rec.clearContents();
  rec.getRange(1, 1, 1, 2).setValues([HEAD[T_REC]]).setFontWeight('bold');
  if (out.length) rec.getRange(2, 1, out.length, 2).setValues(out);
  rec.getRange(1, 4).setValue(safe_(round + ' 첫 응시 ' + out.length + '명'));
  Logger.log(round + ' 첫 응시 ' + out.length + '명을 기록표용 탭에 썼습니다.');
  return out.length;
}
