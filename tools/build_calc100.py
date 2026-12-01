r"""계산 문제 모음 100문제 만들기 (2026-12-01 선생님 결정)

python -I quiz_plus\tools\build_calc100.py

- 문제은행 계산형 41개(같은 지문 묶음)와 계산형 4지선다 7개, 모두 48개 원본에서 숫자만 바꾼 문제를 두 개씩(96)
  + 자주 나오는 네 유형(절삭 속도·회전수·이송 속도·가공 시간) 한 개씩 = 100문제.
- 숫자와 단위를 함께 입력한다. 같은 뜻의 단위 표기는 UNITS 표로 모두 받는다.
- π는 지문에 적는다(원본이 π = 3이면 3, 나머지 3.14). 나누어떨어지지 않으면 반올림 자리를 지문에 적는다.
- 학습·CBT 문제은행과 섞지 않는다. 출력: docs\data\calc100.json
- 정답 검산은 tools\check_calc100.py 가 따로 한다(이 파일의 계산을 쓰지 않고 다시 계산).
"""
import json, math, os, random, sys

sys.stdout.reconfigure(encoding="utf-8")
P = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

ORD = {0: "첫째", 1: "둘째", 2: "셋째", 3: "넷째"}

# 같은 뜻의 단위 표기(앱이 띄어쓰기·대소문자·괄호를 지우고 비교한다)
UNITS = {
    "mm": ["mm", "밀리미터", "㎜"],
    "m/min": ["m/min", "m/분", "미터/분", "m·min⁻¹"],
    "mm/min": ["mm/min", "mm/분", "밀리미터/분", "mm·min⁻¹"],
    "rpm": ["rpm", "r.p.m", "r.p.m.", "r/min", "rev/min", "회/분", "회전/분", "min-1", "min⁻¹", "1/min", "r·min⁻¹", "rev·min⁻¹"],
    "mm/날": ["mm/날", "mm/tooth", "mm/t", "mm/날1개", "mm·tooth⁻¹"],
    "mm/rev": ["mm/rev", "mm/회전", "mm/r", "mm/회", "mm·rev⁻¹"],
    "초": ["초", "s", "sec", "secs", "second", "seconds"],
    "cm³/min": ["cm³/min", "cm3/min", "cm^3/min", "cm³/분", "cm3/분", "cm^3/분", "㎤/min", "㎤/분", "cc/min", "cc/분", "ml/min", "ml/분", "cm³·min⁻¹"],
    "㎛": ["㎛", "μm", "µm", "um", "마이크로미터", "미크론"],
    "°": ["°", "도", "deg"],
}


def f(x):
    """보기 좋은 숫자 글자(끝 0 지움)."""
    if abs(x - round(x)) < 1e-9:
        return str(int(round(x)))
    s = f"{x:.6f}".rstrip("0").rstrip(".")
    return s


def sgn(x):
    if x == 0:
        return "0"
    return ("+" + f(x)) if x > 0 else ("−" + f(-x))


def answer(exact, rnd):
    """반올림 자리(rnd: 소수 자릿수)가 있으면 반올림한 값과 지문 꼬리, 없으면 그대로."""
    if rnd is None:
        return exact, ""
    v = round(exact + (1e-12 if exact >= 0 else -1e-12), rnd)
    if abs(v - exact) < 1e-9:
        return v, ""
    return v, f"소수점 {ORD[rnd]} 자리에서 반올림" if rnd >= 0 else ""


def rnd_txt(rnd):
    return f"소수점 {ORD[rnd]} 자리에서 반올림" if rnd and rnd > 0 else "소수점 첫째 자리에서 반올림"


# ---------------------------------------------------------------- 유형별 문제 만들기
# 각 함수는 (지문 안 값 dict) -> dict(value, unit, round, steps, note) 를 돌려준다. 지문 글은 SPEC 쪽 틀에서 채운다.

def k_vc(p):
    pi = p.get("pi", 3.14)
    ex = pi * p["D"] * p["N"] / 1000
    rn = 2
    v, _ = answer(ex, rn)
    return dict(value=v, exact=ex, unit="m/min", round=rn, steps=[
        "공식: V = πDN ÷ 1000",
        f"대입: V = {f(pi)} × {f(p['D'])} × {f(p['N'])} ÷ 1000",
        "단위: D[mm] × N[rpm] = mm/min, ÷ 1000 하면 m/min",
        f"답: {f(v)} m/min" if abs(v - ex) < 1e-9 else f"답: 약 {f(v)} m/min"])


def k_rpm(p):
    pi = p.get("pi", 3.14)
    ex = 1000 * p["V"] / (pi * p["D"])
    v, _ = answer(ex, 0)
    st = ["공식: N = 1000V ÷ (πD)",
          f"대입: N = 1000 × {f(p['V'])} ÷ ({f(pi)} × {f(p['D'])}) = {f(1000 * p['V'])} ÷ {f(pi * p['D'])}",
          "단위: V[m/min] × 1000 = mm/min, ÷ D[mm] 하면 1/min = rpm"]
    st.append(f"답: {f(v)} rpm" if abs(v - ex) < 1e-9 else f"답: 약 {f(v)} rpm (계산값 {ex:.3f}…에서 반올림)")
    return dict(value=v, exact=ex, unit="rpm", round=0, steps=st)


def k_g96(p):
    """G96 S(절삭속도) + X(지름) → 회전수. lim(G50 최고 회전수)이 있으면 넘지 않는다."""
    pi = 3.14
    ex = 1000 * p["S"] / (pi * p["X"])
    raw, _ = answer(ex, 0)
    st = ["공식: N = 1000V ÷ (πD), G96의 S는 절삭속도[m/min], X는 그때의 지름[mm]",
          f"대입: N = 1000 × {f(p['S'])} ÷ ({f(pi)} × {f(p['X'])}) = {f(1000 * p['S'])} ÷ {f(pi * p['X'])} ≈ {ex:.2f}",
          "단위: m/min × 1000 = mm/min, ÷ mm 하면 1/min = rpm"]
    lim = p.get("lim")
    if lim and ex > lim:
        st.append(f"최고 회전수: 계산값이 G50 S{lim}(최고 회전수 {lim} rpm)을 넘으므로 {lim} rpm으로 제한된다")
        return dict(value=float(lim), exact=float(lim), unit="rpm", round=0, steps=st + [f"답: {lim} rpm"], limited=True)
    if lim:
        st.append(f"최고 회전수: 계산값이 G50 S{lim}보다 작으므로 그대로 돈다")
    st.append(f"답: {f(raw)} rpm" if abs(raw - ex) < 1e-9 else f"답: 약 {f(raw)} rpm")
    return dict(value=raw, exact=ex, unit="rpm", round=0, steps=st)


def k_fz(p):
    ex = p["F"] / (p["Z"] * p["N"])
    return dict(value=ex, exact=ex, unit="mm/날", round=None, steps=[
        "공식: fz = F ÷ (Z × N)",
        f"대입: fz = {f(p['F'])} ÷ ({f(p['Z'])} × {f(p['N'])}) = {f(p['F'])} ÷ {f(p['Z'] * p['N'])}",
        "단위: mm/min ÷ (날/rev × rev/min) = mm/날 (날 수 Z는 1회전에 지나가는 날 수, 날/rev)"]
        + ([f"참고: 공구 지름 {f(p['D'])} mm는 이 계산에 쓰지 않는다"] if p.get("D") else []) + [
        f"답: {f(ex)} mm/날"])


def k_feedF(p):
    ex = p["fz"] * p["Z"] * p["N"]
    st = ["공식: F = fz × Z × N",
          f"대입: F = {f(p['fz'])} × {f(p['Z'])} × {f(p['N'])}",
          "단위: mm/날 × 날/rev × rev/min = mm/min (날 수 Z는 1회전에 지나가는 날 수)"]
    if p.get("D"):
        st.append(f"참고: 공구 지름 {f(p['D'])} mm는 이송속도 계산에 쓰지 않는다")
    st.append(f"답: {f(ex)} mm/min")
    return dict(value=ex, exact=ex, unit="mm/min", round=None, steps=st)


def k_feedFm(p):
    mm = p["fz"] * p["Z"] * p["N"]
    ex = mm / 1000
    return dict(value=ex, exact=ex, unit="m/min", round=None, steps=[
        "공식: F = fz × Z × N",
        f"대입: F = {f(p['fz'])} × {f(p['Z'])} × {f(p['N'])} = {f(mm)} mm/min",
        f"단위: mm/날 × 날/rev × rev/min = mm/min, m/min으로 바꾸려면 ÷ 1000 → {f(mm)} ÷ 1000",
        f"답: {f(ex)} m/min"])


def k_tapF(p):
    ex = p["N"] * p["pt"]
    return dict(value=ex, exact=ex, unit="mm/min", round=None, steps=[
        "공식: F = N × 리드 (1줄 나사는 리드 = 피치)",
        f"대입: F = {f(p['N'])} × {f(p['pt'])}",
        "단위: rev/min × mm/rev = mm/min",
        f"답: {f(ex)} mm/min"])


def k_millF(p):
    pi = 3.14
    n = 1000 * p["V"] / (pi * p["D"])
    ex = p["fz"] * p["Z"] * n
    v, _ = answer(ex, 2)
    return dict(value=v, exact=ex, unit="mm/min", round=2, steps=[
        "공식: N = 1000V ÷ (πD), F = fz × Z × N",
        f"대입: F = {f(p['fz'])} × {f(p['Z'])} × 1000 × {f(p['V'])} ÷ ({f(pi)} × {f(p['D'])}) = {f(p['fz'] * p['Z'] * 1000 * p['V'])} ÷ {f(pi * p['D'])} (회전수 약 {n:.2f} rpm을 반올림하지 않고 식째로 계산)",
        "단위: mm/날 × 날/rev × rev/min = mm/min",
        f"답: 약 {f(v)} mm/min"])


def k_turnF(p):
    q = p["Q"] * 1000
    vv = p["V"] * 1000
    ex = q / (vv * p["t"])
    rn = 2
    v, _ = answer(ex, rn)
    st = ["공식: Q = V × t × f → f = Q ÷ (V × t)",
          f"단위 맞추기: Q = {f(p['Q'])} cm³/min = {f(q)} mm³/min, V = {f(p['V'])} m/min = {f(vv)} mm/min",
          f"대입: f = {f(q)} ÷ ({f(vv)} × {f(p['t'])})",
          "단위: mm³/min ÷ (mm/min × mm) = mm, 이송 f는 공작물 한 바퀴에 공구가 나아가는 거리이므로 mm/rev"]
    if p.get("r"):
        st.append(f"참고: 노즈 반지름 {f(p['r'])} mm는 이 계산에 쓰지 않는다")
    st.append(f"답: {f(v)} mm/rev" if abs(v - ex) < 1e-9 else f"답: 약 {f(v)} mm/rev")
    return dict(value=v, exact=ex, unit="mm/rev", round=rn, steps=st)


def k_mrr(p):
    mm3 = p["w"] * p["d"] * p["F"]
    ex = mm3 / 1000
    return dict(value=ex, exact=ex, unit="cm³/min", round=None, steps=[
        "공식: Q = 폭 × 깊이 × 이송속도",
        f"대입: Q = {f(p['w'])} × {f(p['d'])} × {f(p['F'])} = {f(mm3)} mm³/min",
        f"단위: mm × mm × mm/min = mm³/min, cm³로 바꾸려면 ÷ 1000 → {f(mm3)} ÷ 1000",
        f"답: {f(ex)} cm³/min"])


def k_dwell(p):
    ex = 60 / p["N"] * p["k"]
    return dict(value=ex, exact=ex, unit="초", round=None, steps=[
        "공식: 드웰 시간[초] = 60 ÷ N × 회전수",
        f"대입: 60 ÷ {f(p['N'])} × {f(p['k'])}",
        "단위: N[rpm]은 1분(60초)에 도는 횟수이므로 60 ÷ N은 1회전에 걸리는 초",
        f"답: {f(ex)} 초"])


def k_tLin(p):
    mn = p["L"] / p["F"]
    ex = mn * 60
    return dict(value=ex, exact=ex, unit="초", round=None, steps=[
        "공식: T[초] = L ÷ F × 60 (L ÷ F는 분)",
        f"대입: T = {f(p['L'])} ÷ {f(p['F'])} × 60 = {f(p['L'] * 60)} ÷ {f(p['F'])}",
        "단위: mm ÷ mm/min = 분, 초로 바꾸려고 × 60",
        f"답: {f(ex)} 초"])


def k_tTurn(p):
    mn = p["L"] / (p["f"] * p["N"])
    ex = mn * 60
    rn = 2
    v, _ = answer(ex, rn)
    return dict(value=v, exact=ex, unit="초", round=rn, steps=[
        "공식: T[초] = L ÷ (f × N) × 60 (L ÷ (f × N)은 분)",
        f"대입: T = {f(p['L'])} ÷ ({f(p['f'])} × {f(p['N'])}) × 60 = {f(p['L'] * 60)} ÷ {f(p['f'] * p['N'])}",
        "단위: mm ÷ (mm/rev × rev/min) = 분, 초로 바꾸려고 × 60",
        f"답: {f(v)} 초" if abs(v - ex) < 1e-9 else f"답: 약 {f(v)} 초 (계산값 {ex:.3f}…에서 반올림)"])


def k_vern(p):
    """최소 눈금 = 어미자 k눈금 − 아들자 1눈금. 아들자 1눈금 = L ÷ n"""
    s, k = p.get("s", 1), p.get("k", 1)
    one = p["L"] / p["n"]
    ex = k * s - one
    return dict(value=round(ex, 6), exact=ex, unit="mm", round=None, steps=[
        "공식: 최소 눈금 = 어미자 기준 길이 − 아들자 1눈금 (아들자 1눈금 = 등분한 길이 ÷ 등분 수)",
        f"대입: 아들자 1눈금 = {f(p['L'])} ÷ {f(p['n'])} = {f(one)} mm, 최소 눈금 = {f(k * s)} − {f(one)}",
        "단위: mm − mm = mm",
        f"답: {f(ex)} mm"])


def k_microMin(p):
    ex = p["pt"] / p["n"]
    return dict(value=ex, exact=ex, unit="mm", round=None, steps=[
        "공식: 심블 한 눈금 값 = 나사 피치 ÷ 심블 등분 수",
        f"대입: {f(p['pt'])} ÷ {f(p['n'])}",
        "단위: mm ÷ 눈금 수 = 한 눈금당 mm",
        f"답: {f(ex)} mm"])


def k_microMove(p):
    one = p["pt"] / p["n"]
    ex = one * p["k"]
    return dict(value=ex, exact=ex, unit="mm", round=None, steps=[
        "공식: 이동량 = (피치 ÷ 심블 등분 수) × 돌린 눈금 수",
        f"대입: ({f(p['pt'])} ÷ {f(p['n'])}) × {f(p['k'])} = {f(one)} × {f(p['k'])}",
        "단위: 한 눈금당 mm × 눈금 수 = mm",
        f"답: {f(ex)} mm"])


def k_microTurn(p):
    ex = p["pt"] * p["k"]
    return dict(value=ex, exact=ex, unit="mm", round=None, steps=[
        "공식: 이동 길이 = 나사 피치 × 돌린 바퀴 수 (심블 1바퀴 = 피치만큼 이동)",
        f"대입: {f(p['pt'])} × {f(p['k'])}",
        "단위: mm/바퀴 × 바퀴 = mm",
        f"답: {f(ex)} mm"])


def k_microRead(p):
    one = 0.5 / 50
    ex = p["s"] + p["t"] * one
    return dict(value=round(ex, 6), exact=ex, unit="mm", round=None, steps=[
        "공식: 측정값 = 슬리브 눈금 + 심블 눈금 × 최소 눈금 (최소 눈금 = 0.5 ÷ 50 = 0.01 mm)",
        f"대입: {f(p['s'])} + {f(p['t'])} × 0.01 = {f(p['s'])} + {f(p['t'] * one)}",
        "단위: mm + mm = mm",
        f"답: {f(ex)} mm"])


def k_dial(p):
    ex = p["sc"] * p["k"]
    return dict(value=round(ex, 6), exact=ex, unit="mm", round=None, steps=[
        "공식: 이동 거리 = 한 눈금 값 × 눈금 수",
        f"대입: {f(p['sc'])} × {f(p['k'])}",
        "단위: mm/눈금 × 눈금 = mm",
        f"답: {f(ex)} mm"])


def k_corr(p):
    meas = p["T"] + p["d"]
    ex = p["T"] - meas
    return dict(value=round(ex, 6), exact=ex, unit="mm", round=None, steps=[
        "공식: 보정값 = 참값 − 측정값",
        f"대입: {f(p['T'])} − {f(meas)}",
        "단위: mm − mm = mm (부호까지 써야 한다)",
        f"답: {sgn(round(ex, 6))} mm"], sign=True)


def k_sine(p):
    s = (p["H"] - p["h"]) / p["L"]
    ex = math.degrees(math.asin(s))
    return dict(value=round(ex, 6), exact=ex, unit="°", round=None, steps=[
        "공식: sin α = (H − h) ÷ L",
        f"대입: sin α = ({f(p['H'])} − {f(p['h'])}) ÷ {f(p['L'])} = {f(p['H'] - p['h'])} ÷ {f(p['L'])} = {f(s)}",
        "단위: mm ÷ mm 이므로 단위가 없는 비율, 이 비율의 각도를 구한다",
        f"답: α = sin⁻¹({f(s)}) = {f(ex)}°"])


def k_sineH(p):
    ex = p["L"] * math.sin(math.radians(p["a"]))
    return dict(value=round(ex, 6), exact=ex, unit="mm", round=None, steps=[
        "공식: sin α = (H − h) ÷ L → H − h = L × sin α",
        f"대입: H − h = {f(p['L'])} × sin {f(p['a'])}° = {f(p['L'])} × {f(math.sin(math.radians(p['a'])))}",
        "단위: mm × (단위 없는 비율) = mm",
        f"답: {f(ex)} mm"])


def k_taper(p):
    dd = p["L"] / p["T"]
    ex = dd / 2
    return dict(value=ex, exact=ex, unit="mm", round=None, steps=[
        f"공식: 테이퍼 1/{f(p['T'])} → 길이 {f(p['T'])} mm마다 지름 1 mm 변함, 다이얼 게이지는 한쪽 면만 재므로 지름 변화의 절반",
        f"대입: 지름 변화 = {f(p['L'])} ÷ {f(p['T'])} = {f(dd)} mm, 읽음 차이 = {f(dd)} ÷ 2",
        "단위: mm ÷ (mm/mm) = mm",
        f"답: {f(ex)} mm"])


def k_optic(p):
    r = p["b"] / p["a"]
    ex = r * p["lam"] / 2
    return dict(value=round(ex, 6), exact=ex, unit="㎛", round=None, steps=[
        "공식: 평면도 = (b ÷ a) × (λ ÷ 2)",
        f"대입: ({f(p['b'])}/{f(p['a'])}) × ({f(p['lam'])} ÷ 2) = {f(r)} × {f(p['lam'] / 2)}",
        "단위: 비율 × ㎛ = ㎛",
        f"답: {f(ex)} ㎛"])


def k_ecc(p):
    ex = 2 * p["e"]
    return dict(value=ex, exact=ex, unit="mm", round=None, steps=[
        "공식: 다이얼게이지 변위량 = 편심량 × 2 (중심이 e만큼 어긋나면 한 바퀴에 가장 높은 곳과 낮은 곳이 2e 차이)",
        f"대입: {f(p['e'])} × 2",
        "단위: mm × 2 = mm",
        f"답: {f(ex)} mm"])


def k_tol(p):
    ex = p["u"] - p["l"]
    return dict(value=round(ex, 6), exact=ex, unit="mm", round=None, steps=[
        "공식: 치수 공차 = 최대 허용 치수 − 최소 허용 치수 = 위 치수 허용차 − 아래 치수 허용차",
        f"대입: ({f(p['B'] + p['u'])}) − ({f(p['B'] + p['l'])}) = {f(ex)} (검산: {sgn(p['u'])} − ({sgn(p['l'])}) = {f(ex)})",
        "단위: mm − mm = mm",
        f"답: {f(ex)} mm"])


def k_maxI(p):
    smax, hmin = p["B"] + p["su"], p["B"] + p["hl"]
    ex = smax - hmin
    return dict(value=round(ex, 6), exact=ex, unit="mm", round=None, steps=[
        "공식: 최대 죔새 = 축의 최대 허용 치수 − 구멍의 최소 허용 치수",
        f"대입: 축 최대 = {f(p['B'])} + ({sgn(p['su'])}) = {f(smax)} mm, 구멍 최소 = {f(p['B'])} + ({sgn(p['hl'])}) = {f(hmin)} mm",
        f"단위: mm − mm = mm → {f(smax)} − {f(hmin)}",
        f"답: {f(ex)} mm"])


def k_maxC(p):
    hmax, smin = p["B"] + p["hu"], p["B"] + p["sl"]
    ex = hmax - smin
    return dict(value=round(ex, 6), exact=ex, unit="mm", round=None, steps=[
        "공식: 최대 틈새 = 구멍의 최대 허용 치수 − 축의 최소 허용 치수",
        f"대입: 구멍 최대 = {f(p['B'])} + ({sgn(p['hu'])}) = {f(hmax)} mm, 축 최소 = {f(p['B'])} + ({sgn(p['sl'])}) = {f(smin)} mm",
        f"단위: mm − mm = mm → {f(hmax)} − {f(smin)}",
        f"답: {f(ex)} mm"])


def k_tapD(p):
    ex = p["D"] - p["pt"]
    return dict(value=round(ex, 6), exact=ex, unit="mm", round=None, steps=[
        "공식: 기초 드릴 지름 d = 호칭 지름 D − 피치 p (간편식)",
        f"대입: d = {f(p['D'])} − {f(p['pt'])}",
        "단위: mm − mm = mm",
        f"답: {f(ex)} mm"])


def k_lead(p):
    ex = p["n"] * p["pt"] * p.get("turn", 1)
    t = p.get("turn", 1)
    return dict(value=ex, exact=ex, unit="mm", round=None, steps=[
        "공식: 리드 L = 줄 수 n × 피치 p" + (" , 이동 거리 = 리드 × 회전수" if t != 1 else ""),
        f"대입: L = {f(p['n'])} × {f(p['pt'])}" + (f" = {f(p['n'] * p['pt'])} mm, 이동 거리 = {f(p['n'] * p['pt'])} × {f(t)}" if t != 1 else ""),
        "단위: (줄 수) × mm = mm",
        f"답: {f(ex)} mm"])


def k_gear(p):
    ex = p["m"] * (p["Z"] + 2)
    return dict(value=ex, exact=ex, unit="mm", round=None, steps=[
        "공식: 이끝원 지름 Dk = m × (Z + 2)",
        f"대입: Dk = {f(p['m'])} × ({f(p['Z'])} + 2) = {f(p['m'])} × {f(p['Z'] + 2)}",
        "단위: 모듈 m은 mm 단위이므로 mm × (잇수) = mm",
        f"답: {f(ex)} mm"])


def k_bear(p):
    no = int(p["c"][-2:])
    if no < 4:
        raise ValueError("안지름 번호 00~03은 특수값(10·12·15·17)이라 이 유형에 쓰지 않는다")
    ex = no * 5
    return dict(value=ex, exact=ex, unit="mm", round=None, steps=[
        "공식: 안지름 번호(끝 두 자리)가 04 이상이면 안지름 = 번호 × 5",
        f"대입: {p['c']} → 안지름 번호 {p['c'][-2:]} → {no} × 5",
        "단위: 번호 × 5 mm = mm",
        f"답: {ex} mm"])


# ---------------------------------------------------------------- 원본 48개와 바꾼 숫자
# (원본 id, 묶음, 유형 함수, 지문 틀, [값 묶음, 값 묶음 (, 덧붙인 값 묶음)])
G = ["절삭 속도·회전수", "이송", "가공 시간", "측정기", "공차·끼워맞춤", "나사·기어·베어링"]
PI = " (π = 3.14)"
PIR = " (π = 3.14, 소수점 첫째 자리에서 반올림)"

SPEC = [
    # 1. 절삭 속도·회전수
    ("g4|39", 0, k_vc, "회전커터의 지름이 {D}mm, 회전수가 {N}rpm일 때 절삭속도[m/min]는?" + PI,
     [dict(D=80, N=500), dict(D=125, N=400)]),
    ("m2|35", 0, k_vc, "회전커터의 지름이 {D}mm, 회전수가 {N}rpm일 때 절삭속도[m/min]는?" + PI,
     [dict(D=60, N=1500), dict(D=20, N=3000)]),
    ("g4|39v1", 0, k_vc, "지름 {D} mm인 엔드밀이 {N} rpm으로 회전할 때 절삭속도[m/min]는?" + PI,
     [dict(D=10, N=3500), dict(D=12, N=2000)]),
    ("g4|39+", 0, k_vc, "선반에서 지름 {D} mm인 공작물을 주축 회전수 {N} rpm으로 깎을 때 절삭속도[m/min]는?" + PI,
     [dict(D=45, N=600)]),
    ("g2|39", 0, k_rpm, "선반가공에서 절삭속도가 {V}m/min, 공작물 지름이 {D}mm일 때, 주축의 회전수[rpm]는?" + PI,
     [dict(V=157, D=25), dict(V=188.4, D=60)]),
    ("g5|40", 0, k_rpm, "CNC선반에서 절삭속도 {V}m/min, 공작물 직경 {D}mm일 때 주축회전수[rpm]는?" + PIR,
     [dict(V=100, D=30), dict(V=60, D=45)]),
    ("m2|36", 0, k_rpm, "CNC선반에서 절삭속도 {V}m/min, 공작물 직경 {D}mm일 때 주축회전수[rpm]는?" + PI,
     [dict(V=251.2, D=40), dict(V=141.3, D=30)]),
    ("g2|39v1", 0, k_rpm, "선반 가공에서 절삭속도가 {V} m/min, 공작물 지름이 {D} mm일 때 주축 회전수[rpm]는?" + PI,
     [dict(V=47.1, D=10), dict(V=219.8, D=35)]),
    ("a|54", 0, k_rpm, "Φ{D}mm SM45C 재질의 가공물을 초경합금 바이트로 CNC 선반에서 작업할 때 추천된 절삭속도가 {V}m/min라면 명령할 스핀들 회전수[rpm]는?" + PIR,
     [dict(D=80, V=150), dict(D=35, V=120)]),
    ("scam|6", 0, k_rpm, "머시닝 센터 가공 시 절삭속도(V) {V}m/min를 유지하며 가공하기 위한 공구의 회전수[rpm]는? (단, 공구 직경은 {D}mm, π = 3으로 계산한다)",
     [dict(V=45, D=10, pi=3), dict(V=60, D=25, pi=3)]),
    ("g2|39+", 0, k_rpm, "밀링에서 지름 {D} mm인 커터로 절삭속도 {V} m/min를 내려면 주축 회전수[rpm]는?" + PIR,
     [dict(D=32, V=90)]),
    ("a|11", 0, k_g96, "아래 CNC 선반 프로그램에서 N20 블록의 끝점(X{X}.)에서 지령되는 주축 회전수[rpm]는? (X는 지름 값[mm], G96의 S는 절삭속도[m/min], 회전수 상한에 걸리지 않는다고 가정, π = 3.14, 소수점 첫째 자리에서 반올림)\nN10 G96 S{S} M03;\nN20 G00 X{X}. Z20.;",
     [dict(S=150, X=50), dict(S=200, X=80)]),
    ("a|55", 0, k_g96, "다음 CNC 선반 프로그램의 N06 블록 끝점(X{X}.)에서 지령되는 주축 회전수[rpm]는? (X는 지름 값[mm], G96의 S는 절삭속도[m/min], G50 S는 주축 최고 회전수, π = 3.14, 소수점 첫째 자리에서 반올림)\nN02 G50 S{lim};\nN03 G96 S{S} M03;\nN04 G00 X66. Z10. T0101;\nN05 G01 X50. F0.2;\nN06 X{X}.;",
     [dict(lim=1500, S=200, X=30), dict(lim=2000, S=150, X=35)]),
    ("c|CNC선반조작-203-4", 0, k_g96, "CNC 선반 작업 시 G96 S{S} M03; 으로 명령하였다. G01 X{X}.; 위치에서 지령되는 주축 회전수[rpm]는? (X는 지름 값[mm], G96의 S는 절삭속도[m/min], 회전수 상한에 걸리지 않는다고 가정, π = 3.14)",
     [dict(S=471, X=50), dict(S=157, X=20)]),
    # 2. 이송
    ("g1|39", 1, k_fz, "머시닝센터에서 {D}∅ {Z}날 엔드밀을 이용하여 가공하고 있다. 회전수가 {N}rpm이고, 이송속도가 {F}mm/min일 때 밀링커터 날 1개의 이송[mm/날]은?",
     [dict(D=12, Z=3, N=2000, F=300), dict(D=16, Z=4, N=1200, F=480)]),
    ("g1|39v1", 1, k_fz, "머시닝센터에서 {Z}날 엔드밀로 가공하고 있다. 회전수가 {N} rpm이고 이송속도가 {F} mm/min일 때 날 1개의 이송[mm/날]은?",
     [dict(Z=2, N=1500, F=150), dict(Z=3, N=800, F=192)]),
    ("g4|40", 1, k_feedFm, "한 날당 이송이 {fz}mm인 {Z}날 공구가 {N}rpm으로 회전하고 있을 때 이송속도[m/min]는?",
     [dict(fz=0.1, Z=4, N=1500), dict(fz=0.05, Z=3, N=2000)]),
    ("g5|39", 1, k_feedF, "한 날당 이송이 {fz}mm/tooth인 {Z}날 엔드밀이 {N}rpm으로 회전할 때 이송속도[mm/min]는?",
     [dict(fz=0.08, Z=3, N=1500), dict(fz=0.1, Z=2, N=800)]),
    ("g5|39+", 1, k_feedF, "날당 이송 {fz} mm/날, 회전수 {N} rpm으로 {Z}날 엔드밀을 돌릴 때 이송속도[mm/min]는?",
     [dict(fz=0.06, Z=4, N=2500)]),
    ("scam|7", 1, k_feedF, "머시닝 센터 가공 시 날당 이송 {fz}mm/날로 가공할 때 이송속도[mm/min]는? (단, 주축 회전수 {N}rpm, 직경 {D}mm, {Z}날 엔드밀)",
     [dict(fz=0.12, N=400, D=20, Z=3), dict(fz=0.2, N=500, D=16, Z=2)]),
    ("g2|40", 1, k_tapF, "머시닝센터 가공에서 M{M}×{pt} 1줄 나사의 탭 가공을 위해 주축을 {N}rpm으로 회전시킨 경우 이송속도[mm/min]는?",
     [dict(M=12, pt=1.75, N=200), dict(M=6, pt=1, N=500)]),
    ("g2|40v1", 1, k_tapF, "머시닝센터에서 M{M}×{pt} 1줄 나사를 주축 {N} rpm으로 탭 가공할 때 이송속도[mm/min]는?",
     [dict(M=16, pt=2, N=150), dict(M=20, pt=2.5, N=100)]),
    ("tb|5-36", 1, k_millF, "밀링에서 절삭속도 {V} m/min, 커터 지름 {D} mm, 날수 {Z}개, 1날당 이송을 {fz} mm로 할 때, 테이블 이송속도[mm/min]는 약 얼마인가? (π = 3.14, 소수점 셋째 자리에서 반올림)",
     [dict(V=30, D=60, Z=8, fz=0.1), dict(V=25, D=40, Z=6, fz=0.15)]),
    ("g1|40", 1, k_turnF, "선반가공에서 노즈 반지름(r)은 {r}mm, 절삭속도 V={V}m/min, 분당 절삭량(Q)은 {Q}cm³/min, 절삭깊이가 {t}mm인 경우 이송량[mm/rev]은?",
     [dict(r=0.8, V=120, Q=48, t=2), dict(r=0.4, V=90, Q=54, t=2)]),
    ("g1|40v1", 1, k_turnF, "선반 가공에서 절삭속도 {V} m/min, 절삭 깊이 {t} mm, 분당 절삭량이 {Q} cm³/min일 때 이송량[mm/rev]은?",
     [dict(V=100, t=3, Q=75), dict(V=150, t=1.5, Q=45)]),
    ("tb|9-39", 1, k_mrr, "폭 {w} mm, 깊이 {d} mm, 이송 {F} mm/분으로 깎을 때 재료 제거율[cm³/min]은?",
     [dict(w=30, d=4, F=200), dict(w=60, d=2.5, F=400)]),
    # 3. 가공 시간
    ("a|52", 2, k_dwell, "CNC 선반에서 {N}rpm으로 회전하는 스핀들이 {k}회전하는 동안 드웰(휴지)할 때 드웰 시간[초]은?",
     [dict(N=1200, k=2), dict(N=600, k=3)]),
    ("tb|9-38", 2, k_tLin, "이송속도 F = {F} mm/분으로 {L} mm를 가공할 때 가공 시간은 몇 초인가?",
     [dict(F=300, L=450), dict(F=600, L=250)]),
    ("mock|1-46", 2, k_tTurn, "길이 {L} mm의 피삭재를 주축 회전수 {N} rpm, 이송 {f} mm/rev 조건으로 한 번 절삭할 때 걸리는 절삭 시간[초]은?",
     [dict(L=150, N=600, f=0.25), dict(L=80, N=1200, f=0.2)]),
    ("mock|1-46+", 2, k_tTurn, "길이 {L} mm를 주축 회전수 {N} rpm, 이송 {f} mm/rev로 한 번 깎을 때 절삭 시간[초]은? (소수점 셋째 자리에서 반올림)",
     [dict(L=100, N=700, f=0.15)]),
    # 4. 측정기
    ("g3|39", 3, k_vern, "{L}mm의 눈금을 {n}등분한 버니어 캘리퍼스의 최소 눈금의 크기[mm]는? (어미자 1눈금은 1 mm)",
     [dict(L=9, n=10), dict(L=49, n=50)]),
    ("g3|39v5", 3, k_vern, "어미자 1눈금이 {s} mm이고, 어미자 {L} mm를 아들자 {n}등분한 버니어 캘리퍼스의 최소 눈금[mm]은? (어미자 {k}눈금 기준)",
     [dict(L=19, n=10, s=1, k=2), dict(L=39, n=20, s=1, k=2)]),
    ("g2|11v1", 3, k_vern, "어미자 1눈금이 {s} mm이고, 어미자 {L} mm를 아들자 {n}등분한 버니어 캘리퍼스의 최소 눈금[mm]은?",
     [dict(L=19, n=20, s=1), dict(L=12, n=25, s=0.5)]),
    ("g1|18v1", 3, k_microMove, "나사 피치가 {pt} mm이고 심블을 {n}등분한 마이크로미터에서 심블을 {k}눈금 돌렸을 때 스핀들의 이동량[mm]은?",
     [dict(pt=0.5, n=50, k=35), dict(pt=0.5, n=50, k=12)]),
    ("m1|26v2", 3, k_microRead, "나사 피치가 0.5 mm이고 심블을 50등분한 외측 마이크로미터에서 슬리브 눈금이 {s} mm, 심블 눈금이 {t}일 때 측정값[mm]은?",
     [dict(s=12.5, t=37), dict(s=5, t=8)]),
    ("tb|9-35", 3, k_dial, "다이얼게이지의 눈금 간격이 {sc} mm일 때 {k}눈금 이동한 거리는 몇 mm인가?",
     [dict(sc=0.01, k=25), dict(sc=0.001, k=40)]),
    ("tb|9-37", 3, k_corr, "참값이 {T} mm인 기준 블록을 하이트게이지로 측정했더니 {dd} mm {dir} 나왔다면 보정값은 몇 mm인가? (+, − 부호까지 쓴다)",
     [dict(T=100, d=-0.02), dict(T=25, d=0.03)]),
    ("m2|40", 3, k_sine, "사인바로 각도를 만들었다. 높은 쪽 블록게이지 높이 H = {H}mm, 낮은 쪽 블록게이지 높이 h = {h}mm, 롤러 중심 거리 L = {L}mm일 때 각도 α[°]는?",
     [dict(H=150, h=50, L=200)]),
    ("m2|40", 3, k_sineH, "롤러 중심 거리 L = {L}mm인 사인바로 {a}°를 만들 때 필요한 두 블록게이지의 높이 차(H − h)[mm]는?",
     [dict(L=200, a=30)]),
    ("g1|18", 3, k_microMin, "나사 피치가 {pt}mm이고 심블을 {n}등분한 마이크로미터의 심블 한 눈금 값(최소 눈금)[mm]은?",
     [dict(pt=0.5, n=50), dict(pt=1, n=100)]),
    ("m1|26", 3, k_microTurn, "나사 피치가 {pt} mm인 마이크로미터의 심블을 {k}바퀴 돌렸을 때 스핀들이 움직이는 길이[mm]는?",
     [dict(pt=0.5, k=3), dict(pt=0.5, k=6)]),
    ("b|74", 3, k_taper, "테이퍼 1/{T}인 공작물을 중심축이 수평이 되게 양 센터로 받치고, 다이얼 게이지 측정자를 공작물 중심축 바로 위에서 윗면에 대고, 측정자 축을 연직(위아래 방향)으로 유지한 채 게이지를 공작물 중심축과 평행하게 {L} mm 옮겼다. 다이얼 게이지 읽음의 차이[mm]는?",
     [dict(T=20, L=60), dict(T=50, L=100)]),
    ("b|122", 3, k_optic, "옵티컬 플랫으로 블록 게이지의 평면도를 측정하였더니 간섭무늬가 휘어 있었다. 무늬 간격 a와, 무늬 양 끝을 잇는 직선에서 무늬가 가장 많이 벗어난 거리 b의 비가 b/a = {b}/{a}였다. 빛의 파장 λ = {lam}㎛일 때 평면도[㎛]는?",
     [dict(b=1, a=2, lam=0.64), dict(b=3, a=4, lam=0.6)]),
    ("tb|5-20", 3, k_ecc, "단면이 진원인 원통 공작물이 회전 중심에서 {e} mm 편심되어 있다. 측정자가 회전 중심을 향하게 다이얼게이지를 바깥 둘레에 대고 한 바퀴 돌릴 때, 최대 지시값과 최소 지시값의 차이[mm]는?",
     [dict(e=0.25), dict(e=1.5)]),
    # 5. 공차·끼워맞춤
    ("g3|40", 4, k_maxI, "구멍 Ø{B} (위 치수 허용차 {hu}, 아래 치수 허용차 {hl})에 축 Ø{B} (위 치수 허용차 {su}, 아래 치수 허용차 {sl})이 조립될 때 최대 죔새[mm]는? (치수와 허용차의 단위는 mm)",
     [dict(B=25, hu=0.021, hl=0, su=0.035, sl=0.022), dict(B=50, hu=0.025, hl=0, su=0.042, sl=0.026)]),
    ("c|도면해독-191-4", 4, k_tol, "기준 치수 {B} mm, 위 치수 허용차 {u}, 아래 치수 허용차 {l}인 치수의 공차[mm]는? (허용차 단위는 mm)",
     [dict(B=45, u=0.03, l=-0.02), dict(B=20, u=0.021, l=0)]),
    ("g2|16v1", 4, k_tol, "구멍의 치수가 Ø{B} (위 치수 허용차 {u}, 아래 치수 허용차 {l})일 때 치수 공차[mm]는? (허용차 단위는 mm)",
     [dict(B=60, u=0.046, l=0), dict(B=15, u=0.027, l=0)]),
    ("g3|8v1", 4, k_maxC, "구멍 Ø{B} (위 치수 허용차 {hu}, 아래 치수 허용차 {hl})에 축 Ø{B} (위 치수 허용차 {su}, 아래 치수 허용차 {sl})이 끼워질 때 최대 틈새[mm]는? (치수와 허용차의 단위는 mm)",
     [dict(B=30, hu=0.021, hl=0, su=-0.007, sl=-0.020), dict(B=50, hu=0.039, hl=0, su=-0.025, sl=-0.050)]),
    # 6. 나사·기어·베어링
    ("g1|26v1", 5, k_tapD, "M{D}×{pt} 암나사를 탭으로 가공하려 한다. 간편식(호칭 지름 − 피치)으로 구한 기초 드릴 지름[mm]은?",
     [dict(D=16, pt=2), dict(D=20, pt=2.5)]),
    ("g1|26", 5, k_tapD, "M{D}×{pt} 암나사를 가공하기 위한 기초 드릴 지름[mm]을 간편식(호칭 지름 − 피치)으로 구하면?",
     [dict(D=6, pt=1), dict(D=8, pt=1.25)]),
    ("tb|3-39", 5, k_lead, "피치 {pt} mm인 {n}줄 나사를 1회전시켰을 때의 리드는 몇 mm인가?",
     [dict(pt=2, n=2), dict(pt=1.5, n=3)]),
    ("tb|3-40", 5, k_gear, "모듈 {m}, 잇수가 {Z}인 표준 평기어의 이끝원 지름은 몇 mm인가?",
     [dict(m=3, Z=30), dict(m=2, Z=45)]),
    ("g3|14", 5, k_bear, "베어링의 호칭번호가 \"{c}\"일 때 안지름의 치수[mm]는?",
     [dict(c="6208"), dict(c="6310")]),
]


# 묶음 안 순서: 한 단계 공식 → 두 단계(단위 바꾸기·G50 제한 등)
HARD = {"g96": 1, "millF": 1, "turnF": 1, "mrr": 1, "feedFm": 1, "sine": 1, "sineH": 1, "taper": 1, "optic": 1,
        "maxI": 1, "maxC": 1, "vern": 1, "corr": 1}


def fill(tpl, p):
    q = dict(p)
    for k, v in list(q.items()):
        if isinstance(v, (int, float)) and not isinstance(v, bool):
            q[k] = sgn(v) if k in ("u", "l", "hu", "hl", "su", "sl") else f(v)
    if "d" in p and "T" in p:   # 하이트게이지: 크게/작게
        q["dd"] = f(abs(p["d"]))
        q["dir"] = "크게" if p["d"] > 0 else "작게"
    return tpl.format(**q)


def main():
    items = []
    for oid, g, fn, tpl, plist in SPEC:
        for p in plist:
            r = fn(p)
            stem = fill(tpl, p)
            if r["round"] is not None and "반올림" not in stem and abs(round(r["exact"], 6) - r["exact"]) < 1e-9:
                r["round"] = None   # 나누어떨어지고 지문에 반올림 안내가 없으면 정확한 값만 정답
            items.append(dict(src=oid.rstrip("+"), extra=oid.endswith("+"), g=g, kind=fn.__name__[2:], p=p, stem=stem,
                              value=round(r["value"], 6), unit=r["unit"], round=r["round"], steps=r["steps"], sign=r.get("sign", False)))
    if len(items) != 100:
        sys.exit(f"문제 수가 100이 아님: {len(items)}")
    # 묶음 순서대로, 묶음 안에서는 같은 원본이 붙지 않게 섞는다(고정 씨앗)
    rng = random.Random(20261201)
    out = []
    for g in range(len(G)):
        pool = [it for it in items if it["g"] == g]
        for _ in range(2000):
            rng.shuffle(pool)
            pool.sort(key=lambda it: HARD.get(it["kind"], 0))   # 묶음 안에서 쉬운 유형 먼저(같은 단계 안에서는 섞임)
            if all(pool[i]["src"] != pool[i + 1]["src"] for i in range(len(pool) - 1)) and (not out or out[-1]["src"] != pool[0]["src"]):
                break
        else:
            sys.exit(f"묶음 {G[g]}: 같은 원본이 붙지 않게 섞지 못함")
        out += pool
    for i, it in enumerate(out, 1):
        it["n"] = i
    data = {"_설명": "계산 문제 모음 100문제. tools/build_calc100.py 가 만든다. 직접 고치지 말 것.",
            "groups": G, "units": UNITS,
            "items": [dict({k: it[k] for k in ("n", "g", "src", "kind", "p", "stem", "value", "unit", "round", "steps")}, **({"sign": True} if it["sign"] else {})) for it in out]}
    path = os.path.join(P, "docs", "data", "calc100.json")
    json.dump(data, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    cnt = {G[g]: sum(it["g"] == g for it in out) for g in range(len(G))}
    print(f"100문제 저장: {path}\n묶음별 {cnt}\n원본 {len({it['src'] for it in out})}개")


if __name__ == "__main__":
    main()
