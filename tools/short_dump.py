# -*- coding: utf-8 -*-
"""단답형 연습 문항 작업용: 문제은행 1160문항을 개념 상자(tag.box)별로 묶어 짧게 펼친다.
출력: work/short/dump_NN.md (상자 40개씩), work/short/boxes.json (상자 순서)
"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "work", "short")
os.makedirs(OUT, exist_ok=True)

# 정답이 하나로 정해지지 않는다는 지적(선생님_판단목록 6-1, 3절)이 있는 문항은 근거로 쓰지 않는다
SKIP = {"g3|11", "g3|22", "m2|10", "b|40", "b|50", "scam|1",
        "c|CNC밀링조작-199-2", "c|CNC밀링조작-200-2", "c|CNC밀링조작-195-1"}

d = json.load(open(os.path.join(ROOT, "docs", "data", "questions.json"), encoding="utf-8"))
qs = [q for q in d["questions"] if q["id"] not in SKIP and not any(q.get("from", "") == s for s in SKIP)]

def cut(s, n=160):
    s = re.sub(r"\s+", " ", str(s or "")).strip()
    return s if len(s) <= n else s[:n] + "…"

boxes = {}
order = []
for q in qs:
    b = q["tag"].get("box") or "?"
    if b not in boxes:
        boxes[b] = {"items": [], "concept": None}
        order.append(b)
    boxes[b]["items"].append(q)
    c = (q.get("ex") or {}).get("개념")
    if c and not boxes[b]["concept"]:
        boxes[b]["concept"] = c

def line(q):
    t = q["t"]
    s = f"- `{q['id']}` [{t}] {cut(q['stem'])}"
    if t == "4지선다" and q.get("choices"):
        s += " / 보기: " + " | ".join(cut(c, 50) for c in q["choices"]) + f" / 답: {cut(q['ansText'], 60)}"
    elif t == "연결형":
        s += " / " + " ; ".join(f"{q['left'][i]}={cut(q['right'][j], 50)}" for i, j in enumerate(q["ans"]))
    else:
        s += f" / 답: {cut(q['ansText'], 80)}"
        if q.get("accept"):
            s += " (인정: " + ", ".join(q["accept"][:6]) + ")"
    if q.get("fig"):
        s += f" / 그림: {q['fig']}"
    return s

N = 40
for k in range(0, len(order), N):
    chunk = order[k:k + N]
    L = []
    for i, b in enumerate(chunk, k + 1):
        L.append(f"## B{i:03d} {b}")
        c = boxes[b]["concept"]
        if c:
            L.append("개념: " + cut(" / ".join(c.get("body", [])), 700))
        for q in boxes[b]["items"]:
            L.append(line(q))
        L.append("")
    open(os.path.join(OUT, f"dump_{k // N + 1:02d}.md"), "w", encoding="utf-8").write("\n".join(L))

json.dump([{"no": i + 1, "box": b, "ids": [q["id"] for q in boxes[b]["items"]]} for i, b in enumerate(order)],
          open(os.path.join(OUT, "boxes.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
print(len(qs), "문항", len(order), "상자", (len(order) + N - 1) // N, "묶음")
