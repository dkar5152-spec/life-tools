"""
로컬 검증 스크립트 (개발용)
- python3 -m http.server 로 사이트를 띄우고
- headless Chromium(Playwright)에서 5개 도구의 실제 계산·탭 전환·모바일 360px·다크모드를 확인
- screenshots/ 에 스크린샷 저장, 주요 결과는 downloads/ 로 복사

실행:
  PLAYWRIGHT_BROWSERS_PATH=/workspace/.cache/ms-playwright \
  LD_LIBRARY_PATH=/workspace/.cache/libs/usr/lib/x86_64-linux-gnu \
  python3 scripts/verify_ui.py
"""
import datetime as dt
import os
import shutil
import subprocess
import sys
import time
import urllib.request

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8791
BASE = f"http://127.0.0.1:{PORT}/"
SHOTS = os.path.join(ROOT, "screenshots")
DOWNLOADS = os.path.abspath(os.path.join(ROOT, "..", "..", "downloads"))
os.makedirs(SHOTS, exist_ok=True)
os.makedirs(DOWNLOADS, exist_ok=True)

server = subprocess.Popen(
    [sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
    cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
)
for _ in range(40):
    try:
        urllib.request.urlopen(BASE, timeout=1)
        break
    except Exception:
        time.sleep(0.3)

errors = []
results = []


def check(name, actual, expected):
    norm = lambda v: str(v).replace("\u00a0", " ").strip()
    ok = norm(actual) == norm(expected)
    results.append((ok, name, actual, expected))
    return ok


def check_true(name, cond, detail=""):
    results.append((bool(cond), name, detail if detail else cond, True))
    return bool(cond)


def http_status(url):
    try:
        with urllib.request.urlopen(url, timeout=5) as r:
            return r.status
    except Exception as exc:  # noqa: BLE001
        return f"ERR {exc}"


try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(viewport={"width": 1280, "height": 1000}, device_scale_factor=1)
        try:
            ctx.grant_permissions(["clipboard-read", "clipboard-write"])
        except Exception:
            pass
        page = ctx.new_page()
        page.on("console", lambda m: errors.append(f"console.{m.type}: {m.text}") if m.type in ("error", "warning") else None)
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        page.goto(BASE, wait_until="networkidle")

        # ---------- 기본 ----------
        check("title", page.title(), "생활 계산기 모음 | 연봉 실수령액·주휴수당·단가 비교·글자수·만 나이·랜덤 뽑기")
        check_true("h1", "생활 계산기 5종" in page.inner_text("h1"), page.inner_text("h1"))
        check_true("탭 5개", page.eval_on_selector_all(".tab", "els => els.length") == 5)
        page.screenshot(path=os.path.join(SHOTS, "01-desktop-pay.png"))
        page.screenshot(path=os.path.join(DOWNLOADS, "life-tools-preview.png"))

        # ---------- 1-A 실수령액 ----------
        check("pay net", page.inner_text("#payNet"), "2,644,620원")
        check("pay gross", page.inner_text("#payGross"), "3,000,000원")
        check("pay pension", page.inner_text("#dPension"), "142,500원")
        check("pay health", page.inner_text("#dHealth"), "107,850원")
        check("pay care", page.inner_text("#dCare"), "14,170원")
        check("pay employ", page.inner_text("#dEmploy"), "27,000원")
        check("pay ins sum", page.inner_text("#dInsSum"), "291,520원")
        check("pay income tax", page.inner_text("#dIncomeTax"), "58,060원")
        check("pay local tax", page.inner_text("#dLocalTax"), "5,800원")
        check("pay deduct", page.inner_text("#payDeduct"), "355,380원")
        check("pay rate", page.inner_text("#payDeductRate"), "11.8%")
        check("pay year net", page.inner_text("#payNetYear"), "3,173만 5,440원")
        page.query_selector("#pay-calc").screenshot(path=os.path.join(SHOTS, "02-pay-default.png"))

        # 고소득: 국민연금 상한 확인 (월 1,000만 → 기준소득월액 659만)
        page.fill("#paySalary", "12000")
        page.dispatch_event("#paySalary", "input")
        page.wait_for_timeout(120)
        check("pay high pension cap", page.inner_text("#dPension"), "313,020원")
        check_true("pay high net < gross", int(page.inner_text("#payNet").replace(",", "").replace("원", "")) < 10000000)
        page.fill("#paySalary", "3600")
        page.dispatch_event("#paySalary", "input")

        # 부양가족·자녀 변경 시 세금 감소
        before = page.inner_text("#dIncomeTax")
        page.select_option("#payFamily", "4")
        page.select_option("#payChild", "2")
        page.wait_for_timeout(120)
        after = page.inner_text("#dIncomeTax")
        check_true("pay family+child lowers tax", before != after, f"{before} → {after}")
        page.click('button[data-reset="pay"]')
        page.wait_for_timeout(120)
        check("pay reset", page.inner_text("#payNet"), "2,644,620원")

        # ---------- 1-B 시급·주휴수당 ----------
        check("hour holiday", page.inner_text("#hwHoliday"), "82,560원")
        check("hour month", page.inner_text("#hwMonth"), "2,156,880원")
        check("hour month hours", page.inner_text("#hwMonthHours"), "209시간")
        check("hour vs min", page.inner_text("#hwVsMin"), "100.0% (충족)")
        check("hour year", page.inner_text("#hwYear"), "2,588만 2,560원")
        page.query_selector("#hour-calc").screenshot(path=os.path.join(SHOTS, "03-hour-default.png"))

        page.fill("#hourWage", "9000")
        page.dispatch_event("#hourWage", "input")
        page.wait_for_timeout(120)
        check("hour below min", page.inner_text("#hwVsMin"), "87.2% (미달)")
        check_true("hour warn visible", page.is_visible("#hourWarn"))
        check_true("hour warn text", "최저임금" in page.inner_text("#hourWarn"))

        page.fill("#hourWage", "12000")
        page.fill("#hourWeek", "10")
        page.dispatch_event("#hourWeek", "input")
        page.wait_for_timeout(120)
        check("hour under 15h", page.inner_text("#hwHoliday"), "0원")
        check_true("hour under15 warn", "15시간 미만" in page.inner_text("#hourWarn"))
        page.click('button[data-reset="hour"]')

        # ---------- 탭 2 단가 ----------
        page.click("#tab-unit")
        page.wait_for_timeout(200)
        check_true("tab unit visible", page.is_visible("#panel-unit"))
        check_true("tab pay hidden", page.is_hidden("#panel-pay"))
        check("unit best", page.inner_text("#unitBest"), "B상품")
        check_true("unit best sub", "100g당 990원" in page.inner_text("#unitBestSub"), page.inner_text("#unitBestSub"))
        check("unit rank count", page.eval_on_selector_all("#unitRank li", "els => els.length"), 2)
        check_true("unit best badge", "최저가" in page.inner_text("#unitRank"))
        page.query_selector("#unit-calc").screenshot(path=os.path.join(SHOTS, "04-unit-default.png"))

        # 3번째 상품 추가 → 3개 비교
        page.click("#unitAdd")
        page.wait_for_timeout(120)
        check("unit rows 3", page.eval_on_selector_all("#unitRows .unit-row", "els => els.length"), 3)
        row3 = page.query_selector_all("#unitRows .unit-row")[2]
        row3.query_selector(".u-name").fill("C상품")
        row3.query_selector(".u-price").fill("9900")
        row3.query_selector(".u-qty").fill("500")
        row3.query_selector(".u-price").dispatch_event("input")
        page.wait_for_timeout(150)
        check("unit rows 3 rank", page.eval_on_selector_all("#unitRank li", "els => els.length"), 3)
        check_true("unit 3rd is not best", page.inner_text("#unitBest") in ("B상품", "A상품"), page.inner_text("#unitBest"))
        # 단위 섞기 → 순위 대신 안내
        page.select_option("#unitRows .unit-row:nth-child(3) .u-unit", "ea")
        page.wait_for_timeout(150)
        check("unit mixed", page.inner_text("#unitBest"), "단위 확인 필요")
        page.click('button[data-reset="unit"]')
        page.wait_for_timeout(120)
        check("unit reset rows", page.eval_on_selector_all("#unitRows .unit-row", "els => els.length"), 2)

        # ---------- 탭 2 할인 ----------
        check("disc final", page.inner_text("#discFinal"), "20,930원")
        check("disc save", page.inner_text("#discSave"), "8,970원")
        check("disc effective", page.inner_text("#discEffective"), "30.0%")
        page.fill("#discExtra", "10")
        page.dispatch_event("#discExtra", "input")
        page.wait_for_timeout(120)
        check("disc extra final", page.inner_text("#discFinal"), "18,837원")
        check("disc extra effective", page.inner_text("#discEffective"), "37.0%")
        page.query_selector("#disc-calc").screenshot(path=os.path.join(SHOTS, "05-discount.png"))

        page.click('[data-disc-mode="price"]')
        page.wait_for_timeout(120)
        check_true("disc reverse visible", page.is_visible("#discSaleField"))
        check_true("disc rate hidden in reverse", page.is_hidden("#discRateField"))
        check_true("disc extra still visible", page.is_visible("#discExtraField"))
        page.fill("#discSale", "20930")
        page.fill("#discExtra", "0")
        page.dispatch_event("#discSale", "input")
        page.wait_for_timeout(120)
        check("disc reverse rate", page.inner_text("#discEffective"), "30.0%")
        page.click('button[data-reset="disc"]')

        # ---------- 탭 3 글자수 ----------
        page.click("#tab-text")
        page.wait_for_timeout(150)
        page.fill("#textArea", "안녕하세요 반갑습니다")
        page.wait_for_timeout(120)
        check("text all", page.inner_text("#tcAll"), "11")
        check("text nospace", page.inner_text("#tcNoSpace"), "10")
        check("text utf8", page.inner_text("#tcUtf8"), "31")
        check("text euc", page.inner_text("#tcEuc"), "21")
        check("text words", page.inner_text("#tcWords"), "2")
        check("text hangul", page.inner_text("#tcHangul"), "10")
        page.select_option("#tcLimit", "500")
        page.wait_for_timeout(120)
        check_true("text progress", "489자 남음" in page.inner_text("#tcProgressText"), page.inner_text("#tcProgressText"))
        page.select_option("#tcMode", "byte")
        page.wait_for_timeout(120)
        check_true("text progress byte", "byte" in page.inner_text("#tcProgressText"), page.inner_text("#tcProgressText"))
        page.query_selector("#text-calc").screenshot(path=os.path.join(SHOTS, "06-text.png"))

        # 복사 버튼
        page.click('[data-copy="text"]')
        page.wait_for_timeout(250)
        check_true("text copy label", "복사됨" in page.inner_text('[data-copy="text"]'))
        page.click('button[data-reset="text"]')
        page.wait_for_timeout(120)
        check("text reset", page.inner_text("#tcAll"), "0")
        check_true("text progress hidden at no limit", page.is_hidden("#tcProgressWrap"))
        check_true("pay warn has no stray", page.is_hidden("#hourWarn"))

        # ---------- 탭 4 만 나이 ----------
        page.click("#tab-date")
        page.wait_for_timeout(150)
        page.fill("#ageRef", "2026-12-03")
        page.dispatch_event("#ageRef", "input")
        page.wait_for_timeout(120)
        check("age main", page.inner_text("#ageMain"), "30세")
        check("age detail", page.inner_text("#ageMainSub"), "30년 4개월 21일 (2026-12-03 기준)")
        check("age year age", page.inner_text("#ageYearAge"), "30세")
        check("age korean", page.inner_text("#ageKorean"), "31세")
        check("age weekday", page.inner_text("#ageWeekday"), "금요일")
        expected_days = (dt.date(2026, 12, 3) - dt.date(1996, 7, 12)).days + 1
        check("age living days", page.inner_text("#ageDays"), f"{expected_days:,}일")
        # 생일 전 기준일: 2026-07-11 → 만 29세
        page.fill("#ageRef", "2026-07-11")
        page.dispatch_event("#ageRef", "input")
        page.wait_for_timeout(120)
        check("age before birthday", page.inner_text("#ageMain"), "29세")

        # ---------- 탭 4 D-Day ----------
        page.fill("#ddayRef", "2026-12-03")
        page.fill("#ddayDate", "2026-12-25")
        page.fill("#ddayLabel", "크리스마스")
        page.dispatch_event("#ddayDate", "input")
        page.wait_for_timeout(120)
        check("dday main", page.inner_text("#ddayMain"), "D-22")
        check("dday name", page.inner_text("#ddayName"), "크리스마스")
        check("dday weekday", page.inner_text("#ddayWeekday"), "2026-12-25 (금요일)")
        check("dday incl", page.inner_text("#ddayInclToday"), "23일")
        page.fill("#ddayDate", "2026-12-03")
        page.dispatch_event("#ddayDate", "input")
        page.wait_for_timeout(120)
        check("dday today", page.inner_text("#ddayMain"), "D-DAY")
        page.fill("#ddayDate", "2026-11-03")
        page.dispatch_event("#ddayDate", "input")
        page.wait_for_timeout(120)
        check("dday past", page.inner_text("#ddayMain"), "D+30")
        page.query_selector("#age-calc").screenshot(path=os.path.join(SHOTS, "07-age.png"))
        page.query_selector("#dday-calc").screenshot(path=os.path.join(SHOTS, "08-dday.png"))
        page.click('button[data-reset="dday"]')

        # ---------- 탭 5 메뉴 ----------
        page.click("#tab-random")
        page.wait_for_timeout(150)
        check("menu chips", page.eval_on_selector_all("#menuChips .menu-chip", "els => els.length"), 12)
        page.fill("#menuInput", "순대국밥")
        page.click("#menuAdd")
        page.wait_for_timeout(100)
        check("menu added", page.eval_on_selector_all("#menuChips .menu-chip", "els => els.length"), 13)
        page.query_selector_all("#menuChips .menu-chip")[12].click()
        page.wait_for_timeout(100)
        check("menu deleted", page.eval_on_selector_all("#menuChips .menu-chip", "els => els.length"), 12)
        page.click("#menuRoll")
        page.wait_for_timeout(1300)
        check_true("menu rolled", page.inner_text("#menuResult") not in ("–", ""), page.inner_text("#menuResult"))

        # ---------- 탭 5 이름 ----------
        page.fill("#namePool", "김철수\n이영희\n박민수, 최지은\n정하늘")
        page.fill("#nameCount", "2")
        page.click("#namePick")
        page.wait_for_timeout(150)
        picked = page.eval_on_selector_all("#nameResult .picked", "els => els.map(e => e.textContent)")
        check("name picked count", len(picked), 2)
        check_true("name no dupe", len(set(picked)) == 2, picked)

        # ---------- 탭 5 사다리 ----------
        page.select_option("#ladderCount", "4")
        page.wait_for_timeout(150)
        page.fill("#ladderResults", "커피 사기\n자리 정리\n발표하기\n꽝")
        page.click("#ladderBtn")
        page.wait_for_timeout(250)
        ladder = page.evaluate("() => window.LT.ladder()")
        check_true("ladder mapping is permutation",
                   sorted(m["end"] for m in ladder["mapping"]) == [0, 1, 2, 3], ladder["mapping"])
        check("ladder paths", page.eval_on_selector_all("#ladderSvg .lad-path", "els => els.length"), 4)
        check("ladder labels", page.eval_on_selector_all("#ladderSvg .lad-goal", "els => els.length"), 4)
        check("ladder list masked", page.eval_on_selector_all("#ladderList li", "els => els.length"), 4)
        check_true("ladder results hidden", page.inner_text("#ladderList").count("?") == 4, page.inner_text("#ladderList"))
        page.click("#ladderReveal")
        page.wait_for_timeout(150)
        check("ladder list revealed", page.eval_on_selector_all("#ladderList li", "els => els.length"), 4)
        check_true("ladder no mask after reveal", "?" not in page.inner_text("#ladderList"), page.inner_text("#ladderList"))
        # 1번 클릭 → 경로 1개 강조
        page.evaluate("() => document.querySelectorAll('#ladderSvg .lad-hit')[0].dispatchEvent(new MouseEvent('click', {bubbles:true}))")
        page.wait_for_timeout(150)
        check("ladder highlight", page.eval_on_selector_all("#ladderSvg .lad-path.is-on", "els => els.length"), 1)
        page.screenshot(path=os.path.join(SHOTS, "09-ladder.png"))

        # 6명으로 변경
        page.select_option("#ladderCount", "6")
        page.wait_for_timeout(250)
        ladder6 = page.evaluate("() => window.LT.ladder()")
        check("ladder 6n", ladder6["n"], 6)
        check_true("ladder 6 permutation",
                   sorted(m["end"] for m in ladder6["mapping"]) == [0, 1, 2, 3, 4, 5], ladder6["mapping"])
        check("ladder 6 results padded", len(ladder6["results"]), 6)

        page.screenshot(path=os.path.join(SHOTS, "10-random.png"))

        # ---------- 다크 모드 ----------
        page.click("#tab-pay")
        page.click("#themeToggle")
        page.wait_for_timeout(250)
        check("theme dark", page.get_attribute("html", "data-theme"), "dark")
        page.screenshot(path=os.path.join(SHOTS, "11-dark-pay.png"))
        page.screenshot(path=os.path.join(DOWNLOADS, "life-tools-dark.png"))
        page.click("#tab-random")
        page.wait_for_timeout(200)
        page.screenshot(path=os.path.join(SHOTS, "12-dark-random.png"))
        page.click("#themeToggle")
        page.click("#tab-pay")

        # ---------- 모바일 360px ----------
        mob = browser.new_page(viewport={"width": 360, "height": 800}, device_scale_factor=2, has_touch=True)
        mob.on("console", lambda m: errors.append(f"mobile console.{m.type}: {m.text}") if m.type in ("error", "warning") else None)
        mob.on("pageerror", lambda e: errors.append(f"mobile pageerror: {e}"))
        mob.goto(BASE, wait_until="networkidle")
        overflow = mob.evaluate("() => document.documentElement.scrollWidth - document.documentElement.clientWidth")
        check_true("mobile 360 no h-scroll", overflow <= 1, f"overflow={overflow}")
        mob.screenshot(path=os.path.join(SHOTS, "13-mobile-top.png"))
        mob.screenshot(path=os.path.join(DOWNLOADS, "life-tools-mobile-360.png"))
        check("mobile pay net", mob.inner_text("#payNet"), "2,644,620원")
        # 카드 단독 캡처: sticky 헤더가 겹치지 않도록 캡처 중에만 숨김
        mob.add_style_tag(content="#topbar-hide .topbar{position:static!important}")
        mob.evaluate("() => document.body.id = 'topbar-hide'")
        mob.wait_for_timeout(120)
        mob.query_selector("#pay-calc").screenshot(path=os.path.join(SHOTS, "13-mobile-pay.png"))
        mob.click("#tab-unit")
        mob.wait_for_timeout(250)
        overflow2 = mob.evaluate("() => document.documentElement.scrollWidth - document.documentElement.clientWidth")
        check_true("mobile unit no h-scroll", overflow2 <= 1, f"overflow={overflow2}")
        mob.query_selector("#unit-calc").screenshot(path=os.path.join(SHOTS, "14-mobile-unit.png"))
        mob.click("#tab-random")
        mob.wait_for_timeout(250)
        overflow3 = mob.evaluate("() => document.documentElement.scrollWidth - document.documentElement.clientWidth")
        check_true("mobile random no h-scroll", overflow3 <= 1, f"overflow={overflow3}")
        mob.query_selector("#ladder-calc").screenshot(path=os.path.join(SHOTS, "15-mobile-ladder.png"))
        mob.fill("#namePool", "김철수\n이영희\n박민수\n최지은")
        mob.click("#namePick")
        mob.wait_for_timeout(150)
        mob.query_selector("#name-calc").screenshot(path=os.path.join(SHOTS, "15-mobile-random.png"))
        mob.evaluate("() => document.body.id = ''")
        mob.wait_for_timeout(120)
        # 라이트/다크 저장 확인 (맨 위로 올라간 뒤)
        mob.evaluate("() => window.scrollTo(0, 0)")
        mob.click("#themeToggle")
        mob.wait_for_timeout(200)
        mob.screenshot(path=os.path.join(SHOTS, "16-mobile-dark.png"))
        mob.reload(wait_until="networkidle")
        check("theme persisted", mob.get_attribute("html", "data-theme"), "dark")

        # ---------- 전체 페이지 ----------
        page.screenshot(path=os.path.join(SHOTS, "17-desktop-full.png"), full_page=True)
        page.screenshot(path=os.path.join(DOWNLOADS, "life-tools-desktop-full.png"), full_page=True)

        # ---------- 부가 페이지 ----------
        pv = browser.new_page(viewport={"width": 1280, "height": 900})
        pv.on("pageerror", lambda e: errors.append(f"privacy pageerror: {e}"))
        pv.on("console", lambda m: errors.append(f"privacy console.{m.type}: {m.text}") if m.type in ("error", "warning") else None)
        pv.goto(BASE + "privacy.html", wait_until="networkidle")
        check_true("privacy title", "개인정보처리방침" in pv.title(), pv.title())
        pv.screenshot(path=os.path.join(SHOTS, "18-privacy.png"))

        browser.close()

    # 파일 상태
    check("robots.txt", http_status(BASE + "robots.txt"), 200)
    check("sitemap.xml", http_status(BASE + "sitemap.xml"), 200)
    check("og-image", http_status(BASE + "assets/og-image.png"), 200)
    check("favicon-less 404 ignored", http_status(BASE + "style.css"), 200)
finally:
    server.terminate()
    try:
        server.wait(timeout=5)
    except Exception:
        server.kill()

# 미리보기 복사 (screenshots → downloads)
for src, dst in [
    ("01-desktop-pay.png", "life-tools-pay.png"),
    ("04-unit-default.png", "life-tools-unit.png"),
    ("09-ladder.png", "life-tools-ladder.png"),
]:
    s = os.path.join(SHOTS, src)
    if os.path.exists(s):
        shutil.copyfile(s, os.path.join(DOWNLOADS, dst))

print("\n=== 검증 결과 ===")
failed = 0
for ok, name, actual, expected in results:
    print(("PASS " if ok else "FAIL ") + name + f" | 실제: {actual!r} 기대: {expected!r}")
    if not ok:
        failed += 1
print(f"\n{len(results) - failed}/{len(results)} 통과")
if errors:
    print("\n콘솔 오류/경고:")
    for e in errors[:30]:
        print(" -", e)
else:
    print("\n콘솔 오류 없음")
sys.exit(1 if failed or errors else 0)
