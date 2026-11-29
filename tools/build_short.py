# -*- coding: utf-8 -*-
"""단답형 연습 문항 만들기·검사: src/short/*.json → docs/data/short.json

문항 한 개(원본 파일):
  b    개념 상자 번호(work/short/boxes.json의 B001…)
  q    지문
  a    [정답, 인정 답 …]  (첫째가 화면에 보이는 정답)
  u    (있으면 숫자 답) 단위. 숫자 답은 글자가 아니라 값으로 채점한다
  ex   해설 1~2문장
  from 근거가 된 문제은행 문항 id
  fig  (선택) 그림 경로(docs 기준)
검사: 필수 칸, 근거 id·그림 존재, 정답 길이, 정답 겹침(오류), 인정 답이 다른 문항 정답과 겹침(경고)
"""
import glob, json, os, re, sys, unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOCS = os.path.join(ROOT, "docs")

def norm(s):  # docs/index.html 의 norm 과 같게
    s = unicodedata.normalize("NFC", str(s or "").lower())
    s = re.sub(r"\([^)]*\)", "", s)
    return re.sub(r"[\s·,.\-_'\"“”‘’()（）\[\]]", "", s)

bank = {q["id"]: q for q in json.load(open(os.path.join(DOCS, "data", "questions.json"), encoding="utf-8"))["questions"]}
OLD = {i for i, q in bank.items() if q.get("src") == "old"}
base = lambda i: re.sub(r"[vt]\d+$", "", i)

items, err, warn = [], [], []
for f in sorted(glob.glob(os.path.join(ROOT, "src", "short", "*.json"))):
    for k, x in enumerate(json.load(open(f, encoding="utf-8"))):
        where = f"{os.path.basename(f)}#{k + 1}"
        for key in ("b", "q", "a", "ex", "from"):
            if not x.get(key):
                err.append(f"{where}: '{key}' 없음")
        a = x.get("a") or [""]
        if len(a[0]) > 24:
            warn.append(f"{where}: 정답이 길다({a[0]})")
        for i in x.get("from", []):
            if i not in bank:
                err.append(f"{where}: 근거 id 없음 {i}")
        if x.get("fig") and not os.path.exists(os.path.join(DOCS, x["fig"])):
            err.append(f"{where}: 그림 없음 {x['fig']}")
        it = {"id": f"{x.get('b')}:{norm(a[0])}", "q": x.get("q"), "a": a, "ex": x.get("ex")}
        if x.get("u") is not None:
            try:
                v = float(a[0])
            except ValueError:
                err.append(f"{where}: 숫자 답인데 정답이 숫자가 아님({a[0]})")
                v = None
            it["num"] = v
            it["unit"] = x["u"]
            dec = a[0].split(".")[1] if "." in a[0] else ""
            it["round"] = len(dec)
        if x.get("fig"):
            it["fig"] = x["fig"]
        if x.get("raw"):  # CNC 지령: 소수점·대소문자를 살려 비교(띄어쓰기·; 만 무시)
            it["raw"] = 1
        if x.get("cs"):  # H(구멍)와 h(축)처럼 대소문자가 답인 문항
            it["cs"] = 1
        n = len({base(i) for i in x.get("from", []) if base(i) in OLD})
        if n >= 2:
            it["cnt"] = n
        it["_where"] = where
        if x.get("k"):  # 같은 글자라도 다른 개념(예: 선반 G73과 머시닝센터 G73)일 때 겹침 기준을 따로 준다
            it["_k"] = x["k"]
            it["id"] = f"{x.get('b')}:{norm(x['k'])}"
        items.append(it)

# 겹침 검사: 글자 답만(숫자 답은 같은 값이어도 묻는 것이 다르다)
main = {}
for it in items:
    if "num" in it:
        continue
    k = it.get("_k") or norm(it["a"][0])
    if k in main:
        err.append(f"정답 겹침 '{it['a'][0]}': {main[k]['_where']} / {it['_where']}")
    else:
        main[k] = it
for it in items:
    if "num" in it:
        continue
    for alt in it["a"][1:]:
        o = main.get(norm(alt))
        if o and o is not it:
            warn.append(f"인정 답 '{alt}'({it['_where']})가 다른 문항 정답({o['_where']})과 같음")
ids = [it["id"] for it in items]
for i in set(ids):
    if ids.count(i) > 1:
        err.append(f"id 겹침 {i}")

for w in warn:
    print("경고:", w)
for e in err:
    print("오류:", e)
print(f"문항 {len(items)} (숫자 답 {sum('num' in it for it in items)}, 그림 {sum('fig' in it for it in items)}, 출제 2회 이상 {sum('cnt' in it for it in items)}) 오류 {len(err)} 경고 {len(warn)}")
if err:
    sys.exit(1)
for it in items:
    it.pop("_where")
    it.pop("_k", None)
json.dump({"ver": 1, "items": items}, open(os.path.join(DOCS, "data", "short.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("docs/data/short.json 저장")
