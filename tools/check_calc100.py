r"""계산 문제 모음 정답 검산 (build_calc100.py 와 따로 계산한다)

python -I quiz_plus\tools\check_calc100.py

- 지문 글에서 숫자를 다시 읽어 유형별 공식으로 다시 계산하고, 저장된 정답과 맞는지 본다(생성 때 쓴 값은 쓰지 않음).
- 반올림이 필요한 답이면 지문에 반올림 자리가 적혀 있는지, π를 쓰는 문제면 지문에 π 값이 있는지 본다.
- 해설 마지막 줄의 답, 지문이 묻는 단위, 같은 지문 겹침, 원본마다 2문제 이상인지 본다.
"""
import json, math, os, re, sys

sys.stdout.reconfigure(encoding="utf-8")
P = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = json.load(open(os.path.join(P, "docs", "data", "calc100.json"), encoding="utf-8"))
NUM = r"([−-]?\d+(?:\.\d+)?)"


def num(s):
    return float(s.replace("−", "-"))


def grab(pat, s, n=None):
    m = re.search(pat, s)
    if not m:
        raise ValueError(f"지문에서 못 찾음: {pat}")
    return [num(x) for x in m.groups() if x is not None]


def pi_of(s):
    m = re.search(r"π\s*=\s*(\d+(?:\.\d+)?)", s)
    return float(m.group(1)) if m else None


def calc(it):
    s, k = it["stem"], it["kind"]
    pi = pi_of(s)
    if k == "vc":
        d, n = grab(r"지름(?:이)? " + NUM + r" ?mm.*?" + NUM + r" ?rpm", s)
        return pi * d * n / 1000, True
    if k == "rpm":
        v = grab(r"절삭속도(?:\(V\))?(?:가)? " + NUM + r" ?m/min", s)[0]
        d = grab(r"(?:지름|직경)(?:이|은)? " + NUM + r" ?mm|Φ" + NUM, s)
        d = [x for x in [d[0]] if x == x][0] if len(d) == 1 else d[0]
        return 1000 * v / (pi * d), True
    if k == "g96":
        S = grab(r"G96 S(\d+)", s)[0]
        X = re.findall(r"X(\d+)\.", s)
        lim = re.search(r"G50 [^;]*S(\d+)", s)
        # N06 블록 문제는 마지막 X, 나머지는 G01/G00 X
        x = float(X[-1])
        n = 1000 * S / (pi * x)
        if lim and n > float(lim.group(1)):
            return float(lim.group(1)), True
        return n, True
    if k == "fz":
        z = grab(r"(\d+)날", s)[0]
        n = grab(NUM + r" ?rpm", s)[0]
        f = grab(NUM + r" ?mm/min", s)[0]
        return f / (z * n), False
    if k in ("feedF", "feedFm"):
        fz = grab(r"이송(?:이)? " + NUM + r" ?mm", s)[0]
        z = grab(r"(\d+)날", s)[0]
        n = grab(NUM + r" ?(?:rpm|RPM)", s)[0]
        v = fz * z * n
        return (v / 1000 if k == "feedFm" else v), False
    if k == "tapF":
        p = grab(r"M\d+×" + NUM, s)[0]
        n = grab(NUM + r" ?rpm", s)[0]
        return p * n, False
    if k == "millF":
        v, d, z, fz = grab(r"절삭속도 " + NUM + r" m/min, 커터 지름 " + NUM + r" mm, 날수 " + NUM + r"개, 1날당 이송을 " + NUM, s)
        return fz * z * 1000 * v / (pi * d), True
    if k == "turnF":
        v = grab(r"V ?= ?" + NUM + r"m/min|절삭속도 " + NUM + r" m/min", s)
        v = [x for x in v if x is not None][0] if False else (v[0])
        q = grab(NUM + r" ?cm³/min", s)[0]
        t = grab(r"(?:절삭깊이가|절삭 깊이) " + NUM + r" ?mm", s)[0]
        return q * 1000 / (v * 1000 * t), False
    if k == "mrr":
        w, d, f = grab(r"폭 " + NUM + r" mm, 깊이 " + NUM + r" mm, 이송 " + NUM, s)
        return w * d * f / 1000, False
    if k == "dwell":
        n, r = grab(NUM + r"rpm으로 회전하는 스핀들이 " + NUM + r"회전", s)
        return r * 60 / n, False
    if k == "tLin":
        f, l = grab(r"F = " + NUM + r" mm/분으로 " + NUM + r" mm", s)
        return l / f * 60, False
    if k == "tTurn":
        l = grab(r"길이 " + NUM + r" mm", s)[0]
        n = grab(NUM + r" rpm", s)[0]
        f = grab(NUM + r" mm/rev", s)[0]
        return l / (f * n) * 60, False
    if k == "vern":
        m = re.search(r"어미자 1눈금(?:이|은) " + NUM, s)
        sc = num(m.group(1)) if m else 1.0
        L, n = grab(NUM + r" ?mm(?:의 눈금)?를? (?:아들자 )?" + NUM + r"등분", s) if re.search(NUM + r" ?mm(?:의 눈금)?를? (?:아들자 )?\d+등분", s) else grab(NUM + r"mm의 눈금을 " + NUM + r"등분", s)
        kk = re.search(r"어미자 (\d+)눈금 기준", s)
        kk = float(kk.group(1)) if kk else 1
        return kk * sc - L / n, False
    if k == "microMin":
        p, n = grab(r"피치가 " + NUM + r" ?mm이고 심블을 " + NUM + r"등분", s)
        return p / n, False
    if k == "microMove":
        p, n, c = grab(r"피치가 " + NUM + r" ?mm이고 심블을 " + NUM + r"등분.*?심블을 " + NUM + r"눈금", s)
        return p / n * c, False
    if k == "microTurn":
        p, c = grab(r"피치가 " + NUM + r" ?mm.*?심블을 " + NUM + r"바퀴", s)
        return p * c, False
    if k == "microRead":
        p, n, sl, th = grab(r"피치가 " + NUM + r" mm이고 심블을 " + NUM + r"등분.*?슬리브 눈금이 " + NUM + r" mm, 심블 눈금이 " + NUM, s)
        return sl + th * p / n, False
    if k == "dial":
        a, c = grab(r"눈금 간격이 " + NUM + r" mm일 때 " + NUM + r"눈금", s)
        return a * c, False
    if k == "corr":
        t, d = grab(r"참값이 " + NUM + r" mm인 기준 블록을 하이트게이지로 측정했더니 " + NUM + r" mm", s)
        big = "크게" in s
        meas = t + d if big else t - d
        return t - meas, False
    if k == "sine":
        H, h, L = grab(r"H = " + NUM + r"mm.*?h = " + NUM + r"mm.*?L = " + NUM, s)
        return math.degrees(math.asin((H - h) / L)), False
    if k == "sineH":
        L, a = grab(r"L = " + NUM + r"mm인 사인바로 " + NUM + r"°", s)
        return L * math.sin(math.radians(a)), False
    if k == "taper":
        T, L = grab(r"테이퍼 1/" + NUM + r".*?축과 평행하게 " + NUM + r" mm", s)
        return L / T / 2, False
    if k == "optic":
        b, a, lam = grab(r"b/a = " + NUM + r"/" + NUM + r".*?λ = " + NUM, s)
        return b / a * lam / 2, False
    if k == "ecc":
        return 2 * grab(r"회전 중심에서 " + NUM + r" mm 편심", s)[0], False
    if k == "tol":
        u, l = grab(r"위 치수 허용차 " + r"([+−-]?\d+(?:\.\d+)?)" + r", 아래 치수 허용차 " + r"([+−-]?\d+(?:\.\d+)?)", s)
        return u - l, False
    if k in ("maxI", "maxC"):
        B = grab(r"구멍 Ø" + NUM, s)[0]
        Bs = grab(r"축 Ø" + NUM, s)[0]   # 축 기준 지름은 따로 읽는다
        al = re.findall(r"위 치수 허용차 ([+−-]?\d+(?:\.\d+)?), 아래 치수 허용차 ([+−-]?\d+(?:\.\d+)?)", s)
        (hu, hl), (su, sl) = [(num(a), num(b)) for a, b in al]
        if k == "maxI":
            return (Bs + su) - (B + hl), False
        return (B + hu) - (Bs + sl), False
    if k == "tapD":
        d, p = grab(r"M" + NUM + r"×" + NUM, s)
        return d - p, False
    if k == "lead":
        p, n = grab(r"피치 " + NUM + r" mm인 " + NUM + r"줄", s)
        return p * n, False
    if k == "gear":
        m, z = grab(r"모듈 " + NUM + r", 잇수가 " + NUM, s)
        return m * (z + 2), False
    if k == "bear":
        c = re.search(r"\"(\d{4})\"", s).group(1)
        no = int(c[-2:])
        return {0: 10, 1: 12, 2: 15, 3: 17}.get(no, no * 5), False  # 00~03 특수값
    raise ValueError("모르는 유형 " + k)


QUNIT = {  # 지문이 묻는 단위 표기
    "mm": [r"\[mm\]", r"몇 mm"], "m/min": [r"\[m/min\]"], "mm/min": [r"\[mm/min\]"], "rpm": [r"\[rpm\]"],
    "mm/날": [r"\[mm/날\]"], "mm/rev": [r"\[mm/rev\]"], "초": [r"\[초\]", r"몇 초"], "cm³/min": [r"\[cm³/min\]"],
    "㎛": [r"\[㎛\]"], "°": [r"\[°\]"],
}


def main():
    errs, warn = [], []
    seen = {}
    for it in D["items"]:
        tag = f"{it['n']}번({it['src']})"
        try:
            ex, needs_pi = calc(it)
        except Exception as e:
            errs.append(f"{tag}: 다시 계산 실패 {e}")
            continue
        if needs_pi and pi_of(it["stem"]) is None:
            errs.append(f"{tag}: π 값이 지문에 없음")
        v, r = it["value"], it["round"]
        # 지문에 적힌 반올림 자리를 읽는다(첫째 자리에서 반올림 → 정수 0, 셋째 → 소수 둘째 2)
        m = re.search(r"소수점 (첫|둘|셋|넷)째 자리에서 반올림", it["stem"])
        sr = {"첫": 0, "둘": 1, "셋": 2, "넷": 3}[m.group(1)] if m else None
        if sr is None and r is not None:
            errs.append(f"{tag}: 지문에 반올림 안내가 없는데 round({r})가 있음")
        if sr is not None and r != sr:
            errs.append(f"{tag}: 지문 반올림 자리({sr})와 저장된 round({r})가 다름")
        want = round(ex + (1e-12 if ex >= 0 else -1e-12), sr) if sr is not None else ex
        if abs(want - v) > 1e-6:
            errs.append(f"{tag}: 정답 다름 저장 {v} / 다시 계산 {want} (반올림 전 {ex})")
        if sr is None and abs(round(ex, 6) - ex) > 1e-9:
            errs.append(f"{tag}: 끝나지 않는 소수인데 지문에 반올림 자리가 없음 ({ex})")
        if it["unit"] not in D["units"]:
            errs.append(f"{tag}: 단위 표에 없는 단위 {it['unit']}")
        if not any(re.search(p, it["stem"]) for p in QUNIT.get(it["unit"], [])):
            errs.append(f"{tag}: 지문이 묻는 단위와 정답 단위({it['unit']})가 다름")
        last = it["steps"][-1]
        mm = re.match(r"^답: (?:α = sin⁻¹\([^)]*\) = )?(?:약 )?([+−-]?\d+(?:\.\d+)?) ?(\S+)(?: \(계산값 [\d.]+…에서 반올림\))?$", last)
        if not mm:
            errs.append(f"{tag}: 해설 마지막 줄을 읽지 못함: {last}")
        else:
            lv, lu = num(mm.group(1)), mm.group(2)
            if abs(lv - v) > 1e-9:
                errs.append(f"{tag}: 해설 답 {lv} ≠ 정답 {v}")
            if lu != it["unit"]:
                errs.append(f"{tag}: 해설 답 단위 {lu} ≠ 정답 단위 {it['unit']}")
            if it.get("sign") and v > 0 and not mm.group(1).startswith("+"):
                errs.append(f"{tag}: 부호를 쓰는 문제인데 해설 답에 + 없음")
        if "부호" in it["stem"] and not it.get("sign"):
            errs.append(f"{tag}: 지문은 부호를 요구하는데 sign 표시 없음")
        k = it["stem"]
        if k in seen:
            errs.append(f"{tag}: {seen[k]}번과 지문이 같음")
        seen[k] = it["n"]
        heads = [s.split(":")[0] for s in it["steps"]]
        if "공식" not in heads or "단위" not in heads or "답" not in heads:
            errs.append(f"{tag}: 해설에 공식·단위·답 줄이 다 있지 않음 {heads}")
    from collections import Counter
    c = Counter(it["src"] for it in D["items"])
    errs += [f"원본 {s}: {n}문제뿐" for s, n in c.items() if n < 2]
    ns = [it["n"] for it in D["items"]]
    if ns != list(range(1, 101)):
        errs.append("번호가 1~100이 아님")
    for a, b in zip(D["items"], D["items"][1:]):
        if a["src"] == b["src"]:
            errs.append(f"{a['n']}·{b['n']}번: 같은 원본이 붙어 있음")
    print("\n".join(errs) if errs else f"검산 통과: {len(D['items'])}문제, 원본 {len(c)}개")
    sys.exit(1 if errs else 0)


if __name__ == "__main__":
    main()
