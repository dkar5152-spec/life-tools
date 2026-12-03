/* =========================================================
   생활 도구함 (life-tools) — app.js
   모든 계산은 브라우저 안에서만 이뤄집니다. (서버 전송 없음)
   ========================================================= */
(function () {
  "use strict";

  /* ---------------- 유틸 ---------------- */
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var num = function (v) { var n = parseFloat(v); return isFinite(n) ? n : 0; };
  var floor10 = function (n) { return Math.floor(n / 10 + 1e-9) * 10; };
  var round10 = function (n) { return Math.round(n / 10) * 10; };
  var fmt = function (n) {
    if (!isFinite(n)) return "–";
    return Math.round(n).toLocaleString("ko-KR");
  };
  var won = function (n) { return fmt(n) + "원"; };
  var manwon = function (n) {
    if (!isFinite(n)) return "–";
    var v = Math.round(n);
    if (Math.abs(v) >= 100000000) {
      var eok = Math.floor(v / 100000000);
      var rest = Math.round((v % 100000000) / 10000);
      return fmt(eok) + "억" + (rest ? " " + fmt(rest) + "만" : "") + "원";
    }
    if (Math.abs(v) >= 10000) {
      var man = Math.floor(v / 10000);
      var wonRest = Math.round(v % 10000);
      return fmt(man) + "만" + (wonRest ? " " + fmt(wonRest) : "") + "원";
    }
    return fmt(v) + "원";
  };
  var pct = function (n, digits) { return (Math.round(n * Math.pow(10, digits || 1)) / Math.pow(10, digits || 1)).toFixed(digits === 0 ? 0 : 1) + "%"; };
  var setText = function (sel, text) { var el = $(sel); if (el) el.textContent = text; };

  /* ---------------- 테마 ---------------- */
  var themeToggle = $("#themeToggle");
  var themeIcon = $("#themeIcon");
  function applyTheme(mode) {
    document.documentElement.setAttribute("data-theme", mode);
    if (themeIcon) themeIcon.textContent = mode === "dark" ? "☀️" : "🌙";
    if (themeToggle) themeToggle.setAttribute("aria-label", mode === "dark" ? "라이트 모드로 전환" : "다크 모드로 전환");
  }
  (function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem("lt-theme"); } catch (e) {}
    var prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    applyTheme(saved || (prefersDark ? "dark" : "light"));
  })();
  if (themeToggle) {
    themeToggle.addEventListener("click", function () {
      var next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(next);
      try { localStorage.setItem("lt-theme", next); } catch (e) {}
    });
  }

  /* ---------------- 탭 ---------------- */
  var TAB_KEYS = ["pay", "unit", "text", "date", "random"];
  var tabButtons = $$(".tab");
  var panels = { pay: $("#panel-pay"), unit: $("#panel-unit"), text: $("#panel-text"), date: $("#panel-date"), random: $("#panel-random") };

  function switchTab(key, focus) {
    if (TAB_KEYS.indexOf(key) < 0) key = "pay";
    tabButtons.forEach(function (btn) {
      var on = btn.getAttribute("data-tab") === key;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
      btn.tabIndex = on ? 0 : -1;
      if (on && focus) btn.focus();
    });
    TAB_KEYS.forEach(function (k) {
      if (panels[k]) panels[k].hidden = k !== key;
    });
    try { history.replaceState(null, "", "#" + key); } catch (e) {}
  }

  tabButtons.forEach(function (btn, i) {
    btn.addEventListener("click", function () { switchTab(btn.getAttribute("data-tab")); });
    btn.addEventListener("keydown", function (e) {
      var next = null;
      if (e.key === "ArrowRight") next = tabButtons[(i + 1) % tabButtons.length];
      if (e.key === "ArrowLeft") next = tabButtons[(i - 1 + tabButtons.length) % tabButtons.length];
      if (next) { e.preventDefault(); switchTab(next.getAttribute("data-tab"), true); }
    });
  });

  $$("[data-tab-link]").forEach(function (a) {
    a.addEventListener("click", function (e) {
      e.preventDefault();
      switchTab(a.getAttribute("data-tab-link"));
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });
  $$("[data-goto]").forEach(function (b) {
    b.addEventListener("click", function () {
      switchTab(b.getAttribute("data-goto"));
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });

  (function initTab() {
    var key = (location.hash || "").replace("#", "");
    if (TAB_KEYS.indexOf(key) < 0) key = "pay";
    tabButtons.forEach(function (btn) { btn.tabIndex = btn.getAttribute("data-tab") === key ? 0 : -1; });
    TAB_KEYS.forEach(function (k) { if (panels[k]) panels[k].hidden = k !== key; });
    var active = tabButtons.filter(function (b) { return b.getAttribute("data-tab") === key; })[0];
    if (active) {
      tabButtons.forEach(function (b) {
        var on = b === active;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-selected", on ? "true" : "false");
      });
    }
  })();

  /* ---------------- 복사 ---------------- */
  var copyTimers = {};
  function copyText(text, btn) {
    var done = function () {
      if (!btn) return;
      var original = btn.getAttribute("data-original") || btn.textContent;
      btn.setAttribute("data-original", original);
      btn.textContent = "✓ 복사됨";
      btn.classList.add("is-done");
      clearTimeout(copyTimers[original]);
      copyTimers[original] = setTimeout(function () {
        btn.textContent = original;
        btn.classList.remove("is-done");
      }, 1600);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopy(text, done); });
    } else {
      fallbackCopy(text, done);
    }
  }
  function fallbackCopy(text, done) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(ta);
    done();
  }

  /* =========================================================
     1-A. 연봉·월급 실수령액
     ========================================================= */
  var INS = {
    pension: 0.0475,
    pensionMin: 410000,
    pensionMax: 6590000,
    health: 0.03595,
    healthMin: 10080,
    healthMax: 4591740,
    careRatio: 0.9448 / 7.19,
    employ: 0.009
  };

  function earnedIncomeDeduction(gross) {
    if (gross <= 5000000) return gross * 0.7;
    if (gross <= 15000000) return 3500000 + (gross - 5000000) * 0.4;
    if (gross <= 45000000) return 7500000 + (gross - 15000000) * 0.15;
    if (gross <= 100000000) return 12000000 + (gross - 45000000) * 0.05;
    return 14750000 + (gross - 100000000) * 0.02;
  }

  function baseIncomeTax(base) {
    var b = [
      [14000000, 0.06, 0],
      [50000000, 0.15, 1260000],
      [88000000, 0.24, 5760000],
      [150000000, 0.35, 15440000],
      [300000000, 0.38, 19940000],
      [500000000, 0.40, 25940000],
      [1000000000, 0.42, 35940000],
      [Infinity, 0.45, 65940000]
    ];
    for (var i = 0; i < b.length; i++) {
      if (base <= b[i][0]) return Math.max(0, base * b[i][1] - b[i][2]);
    }
    return 0;
  }

  function workTaxCredit(tax, grossYear) {
    var credit = tax <= 1300000 ? tax * 0.55 : 1300000 * 0.55 + (tax - 1300000) * 0.3;
    var limit = grossYear <= 33000000 ? 740000 : grossYear <= 70000000 ? 660000 : 500000;
    return Math.min(credit, limit);
  }

  function childTaxCredit(n) {
    if (n <= 0) return 0;
    if (n === 1) return 250000;
    if (n === 2) return 550000;
    return 550000 + 400000 * (n - 2);
  }

  function calcPay() {
    var annual = num($("#paySalary").value) * 10000;
    var nonTaxMonth = Math.max(0, num($("#payNonTax").value) * 10000);
    var family = Math.max(1, Math.round(num($("#payFamily").value) || 1));
    var child = Math.round(num($("#payChild").value) || 0);

    var gross = Math.round(annual / 12);
    var nonTax = Math.min(nonTaxMonth, gross);
    var taxableMonth = gross - nonTax;
    var taxableYear = taxableMonth * 12;

    var pensionBase = Math.min(Math.max(gross, INS.pensionMin), INS.pensionMax);
    var pension = floor10(pensionBase * INS.pension);
    var health = floor10(Math.min(Math.max(gross * INS.health, INS.healthMin), INS.healthMax));
    var care = floor10(health * INS.careRatio);
    var employ = floor10(gross * INS.employ);
    var insSum = pension + health + care + employ;

    var incomeAmount = Math.max(0, taxableYear - earnedIncomeDeduction(taxableYear));
    var basicDeduction = 1500000 * family;
    var insuranceDeduction = (pension + health + care + employ) * 12;
    var taxBase = Math.max(0, incomeAmount - basicDeduction - insuranceDeduction);

    var tax = baseIncomeTax(taxBase);
    var credit = workTaxCredit(tax, taxableYear);
    var annualTax = Math.max(0, tax - credit - childTaxCredit(child) - 130000);
    var monthTax = floor10(annualTax / 12);
    var localTax = floor10(monthTax * 0.1);

    var deduct = insSum + monthTax + localTax;
    var net = gross - deduct;

    var employerSide = pension + health + care + employ + employ + floor10(gross * 0.0025);

    return {
      gross: gross, net: net, deduct: deduct, insSum: insSum,
      pension: pension, health: health, care: care, employ: employ,
      incomeTax: monthTax, localTax: localTax, annualTax: annualTax, taxBase: taxBase,
      yearNet: net * 12, deductRate: gross > 0 ? (deduct / gross) * 100 : 0,
      employerTotal: gross + employerSide
    };
  }

  function renderPay() {
    var r = calcPay();
    setText("#payNet", won(r.net));
    setText("#payNetSub", "세전 " + won(r.gross) + " 기준 · 연 실수령 " + manwon(r.yearNet));
    setText("#payGross", won(r.gross));
    setText("#payDeduct", won(r.deduct));
    setText("#payNetYear", manwon(r.yearNet));
    setText("#payDeductRate", r.gross > 0 ? pct(r.deductRate) : "–");
    setText("#dPension", won(r.pension));
    setText("#dHealth", won(r.health));
    setText("#dCare", won(r.care));
    setText("#dEmploy", won(r.employ));
    setText("#dInsSum", won(r.insSum));
    setText("#dIncomeTax", won(r.incomeTax));
    setText("#dLocalTax", won(r.localTax));
    setText("#dTotal", won(r.deduct));
    setText("#payEmployer", manwon(r.employerTotal));
  }

  function paySummary() {
    var r = calcPay();
    return [
      "[연봉 실수령액 계산]",
      "세전 월급: " + won(r.gross),
      "국민연금: " + won(r.pension) + " / 건강보험: " + won(r.health),
      "장기요양: " + won(r.care) + " / 고용보험: " + won(r.employ),
      "소득세: " + won(r.incomeTax) + " / 지방소득세: " + won(r.localTax),
      "월 공제 합계: " + won(r.deduct) + " (" + pct(r.deductRate) + ")",
      "월 실수령액: " + won(r.net),
      "연 실수령액: " + won(r.yearNet),
      "※ 2026년 요율 기준 간이 계산 · 생활 도구함"
    ].join("\n");
  }

  ["#paySalary", "#payNonTax"].forEach(function (sel) {
    var el = $(sel);
    if (el) el.addEventListener("input", renderPay);
  });
  ["#payFamily", "#payChild"].forEach(function (sel) {
    var el = $(sel);
    if (el) el.addEventListener("change", renderPay);
  });

  /* =========================================================
     1-B. 시급·주휴수당
     ========================================================= */
  var MIN_WAGE_2026 = 10320;

  function calcHour() {
    var wage = Math.max(0, num($("#hourWage").value));
    var week = Math.min(68, Math.max(0, num($("#hourWeek").value)));
    var days = Math.max(1, Math.round(num($("#hourDays").value) || 1));

    var holidayHours = week >= 15 ? (Math.min(week, 40) / 40) * 8 : 0;
    var weekPay = wage * week;
    var holidayPay = wage * holidayHours;
    var weekTotal = weekPay + holidayPay;
    var monthHours = Math.round((week + holidayHours) * 4.345);
    var monthPay = wage * monthHours;
    var dayPay = week > 0 ? wage * (week / days) : 0;

    return {
      wage: wage, week: week, days: days, holidayHours: holidayHours,
      weekPay: weekPay, holidayPay: holidayPay, weekTotal: weekTotal,
      monthHours: monthHours, monthPay: monthPay, dayPay: dayPay,
      yearPay: monthPay * 12, vsMin: wage / MIN_WAGE_2026 * 100
    };
  }

  function renderHour() {
    var r = calcHour();
    setText("#hwHoliday", won(r.holidayPay));
    setText("#hwHolidaySub", r.holidayHours > 0
      ? "주휴 " + (Math.round(r.holidayHours * 100) / 100) + "시간 × " + won(r.wage)
      : "주 15시간 미만 · 주휴수당 없음");
    setText("#hwWeek", won(r.weekPay));
    setText("#hwWeekTotal", won(r.weekTotal));
    setText("#hwMonthHours", r.monthHours + "시간");
    setText("#hwMonth", won(r.monthPay));
    setText("#hwHolidayHours", (Math.round(r.holidayHours * 100) / 100) + "시간");
    setText("#hwDay", won(r.dayPay));
    setText("#hwYear", manwon(r.yearPay));
    setText("#hwVsMin", r.wage > 0 ? pct(r.vsMin) + (r.wage >= MIN_WAGE_2026 ? " (충족)" : " (미달)") : "–");

    var warn = $("#hourWarn");
    var msgs = [];
    if (r.wage > 0 && r.wage < MIN_WAGE_2026) {
      msgs.push("시급이 2026년 최저임금 " + fmt(MIN_WAGE_2026) + "원보다 낮습니다. 최저임금 위반일 수 있으니 확인하세요.");
    }
    if (r.week > 0 && r.week < 15) {
      msgs.push("1주 소정근로시간이 15시간 미만이라 주휴수당이 발생하지 않습니다.");
    }
    if (warn) {
      warn.hidden = msgs.length === 0;
      warn.textContent = msgs.join(" ");
    }

    var note;
    if (r.week === 40 && r.wage === MIN_WAGE_2026) {
      note = "주 40시간 · 최저시급 기준 월 209시간 = 2,156,880원으로 2026년 최저임금 월 환산액과 같습니다.";
    } else if (r.week === 0) {
      note = "주 소정근로시간을 입력하면 주휴수당과 월 급여가 계산됩니다.";
    } else {
      note = "월 환산은 (주 소정근로시간 + 주휴시간) × 4.345주로 계산했습니다. 실제 급여는 회사 급여 규정에 따라 다를 수 있습니다.";
    }
    setText("#hwNote", note);
  }

  function hourSummary() {
    var r = calcHour();
    return [
      "[시급·주휴수당 계산]",
      "시급: " + won(r.wage) + " · 주 " + r.week + "시간 / " + r.days + "일",
      "주휴시간: " + (Math.round(r.holidayHours * 100) / 100) + "시간",
      "주휴수당: " + won(r.holidayPay),
      "주 총액: " + won(r.weekTotal),
      "월 환산: " + r.monthHours + "시간 · " + won(r.monthPay),
      "연 환산: " + won(r.yearPay),
      "2026 최저임금 대비: " + pct(r.vsMin),
      "※ 생활 도구함"
    ].join("\n");
  }

  ["#hourWage", "#hourWeek", "#hourDays"].forEach(function (sel) {
    var el = $(sel);
    if (el) el.addEventListener("input", renderHour);
  });
  $$("[data-wage]").forEach(function (b) {
    b.addEventListener("click", function () {
      $("#hourWage").value = b.getAttribute("data-wage");
      renderHour();
    });
  });

  /* =========================================================
     2-A. 단가 비교
     ========================================================= */
  var UNIT_ROWS = 2;
  var UNIT_DEFS = [
    { name: "A상품", price: 12900, qty: 1000, unit: "g" },
    { name: "B상품", price: 19800, qty: 2000, unit: "g" }
  ];
  var UNIT_LABELS = { g: "100g당", ml: "100ml당", ea: "1개당", sheet: "1매당", tab: "1정당", pack: "1팩당" };

  function unitRowHTML(i, d) {
    d = d || { name: "", price: "", qty: "", unit: "g" };
    var tag = String.fromCharCode(65 + i);
    var opts = [["g", "g"], ["ml", "ml"], ["ea", "개"], ["sheet", "매"], ["tab", "정"], ["pack", "팩"]]
      .map(function (o) { return '<option value="' + o[0] + '"' + (d.unit === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("");
    return '' +
      '<div class="unit-row" data-idx="' + i + '">' +
        '<span class="unit-tag">' + tag + "</span>" +
        '<input type="text" class="u-name" maxlength="24" placeholder="상품명" value="' + escapeAttr(d.name) + '" aria-label="' + tag + ' 상품명">' +
        '<div class="num-unit u-price-wrap"><input type="number" class="u-price" min="0" step="10" inputmode="numeric" placeholder="가격" value="' + escapeAttr(d.price) + '" aria-label="' + tag + ' 가격(원)"><span>원</span></div>' +
        '<input type="number" class="u-qty" min="0" step="0.1" inputmode="decimal" placeholder="용량" value="' + escapeAttr(d.qty) + '" aria-label="' + tag + ' 용량">' +
        '<select class="u-unit" aria-label="' + tag + ' 단위">' + opts + "</select>" +
        '<button type="button" class="del-btn" aria-label="' + tag + ' 삭제">✕</button>' +
      "</div>";
  }
  function escapeAttr(v) {
    return String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function renderUnitRows() {
    var wrap = $("#unitRows");
    if (!wrap) return;
    var html = "";
    for (var i = 0; i < UNIT_ROWS; i++) html += unitRowHTML(i, UNIT_DEFS[i]);
    wrap.innerHTML = html;
    var addBtn = $("#unitAdd");
    if (addBtn) addBtn.disabled = UNIT_ROWS >= 4;
    $$("#unitRows .del-btn").forEach(function (b) {
      b.disabled = UNIT_ROWS <= 2;
      b.addEventListener("click", function () {
        var idx = parseInt(b.closest(".unit-row").getAttribute("data-idx"), 10);
        UNIT_DEFS.splice(idx, 1);
        UNIT_ROWS -= 1;
        renderUnitRows();
        renderUnit();
      });
    });
    $$("#unitRows .unit-row").forEach(function (row, idx) {
      $$("input, select", row).forEach(function (inp) {
        inp.addEventListener("input", function () {
          var d = UNIT_DEFS[idx];
          d.name = $(".u-name", row).value;
          d.price = $(".u-price", row).value;
          d.qty = $(".u-qty", row).value;
          d.unit = $(".u-unit", row).value;
          renderUnit();
        });
        inp.addEventListener("change", function () {
          var d = UNIT_DEFS[idx];
          d.unit = $(".u-unit", row).value;
          renderUnit();
        });
      });
      // 값이 바뀌면 상태에 반영
      var updateUnitHint = function () {};
      updateUnitHint();
      $(".u-unit", row).addEventListener("change", updateUnitHint);
    });
  }

  function unitPriceOf(d) {
    var price = num(d.price), qty = num(d.qty), unit = d.unit || "g";
    if (price <= 0 || qty <= 0) return null;
    var per100 = unit === "g" || unit === "ml";
    return {
      name: (d.name || "").trim() || "이름 없음",
      unit: unit,
      per: per100 ? 100 : 1,
      value: per100 ? (price / qty) * 100 : price / qty,
      price: price,
      qty: qty
    };
  }

  function renderUnit() {
    var list = UNIT_DEFS.map(unitPriceOf).filter(Boolean);
    var rank = $("#unitRank");
    var bestEl = $("#unitBest");
    var noteEl = $("#unitNote");
    if (!rank || !bestEl) return;

    $$("#unitRows .unit-row").forEach(function (row, idx) {
      var d = UNIT_DEFS[idx] || {};
      var hint = $(".row-unit-price", row);
      if (!hint) {
        hint = document.createElement("div");
        hint.className = "row-unit-price";
        row.appendChild(hint);
      }
      var info = unitPriceOf(d);
      if (info) {
        hint.innerHTML = "<span>" + (UNIT_LABELS[info.unit] || "단가") + "</span><b>" + won(info.value) + "</b>";
      } else {
        hint.innerHTML = "<span>" + (UNIT_LABELS[d.unit] || "단가") + "</span><b>–</b>";
      }
    });

    rank.innerHTML = "";
    if (list.length < 2) {
      setText("#unitBest", "–");
      setText("#unitBestSub", "상품 2개 이상 입력");
      noteEl.textContent = "상품을 2개 이상 입력하면 순위가 나옵니다.";
      return;
    }

    var units = list.map(function (x) { return x.unit; });
    var sameUnit = units.every(function (u) { return u === units[0]; });
    var sorted = list.slice().sort(function (a, b) { return a.value - b.value; });
    var maxVal = sorted[sorted.length - 1].value || 1;

    if (sameUnit) {
      var best = sorted[0];
      var second = sorted[1];
      setText("#unitBest", best.name);
      var diff = second.value > 0 ? ((second.value - best.value) / second.value) * 100 : 0;
      setText("#unitBestSub", (UNIT_LABELS[best.unit] || "단가") + " " + won(best.value) + " · 2위보다 " + pct(diff) + " 저렴");
      noteEl.textContent = "같은 단위(" + best.unit + ")로 비교했습니다. 배송비·쿠폰이 있으면 실제 가성비는 달라집니다.";
    } else {
      setText("#unitBest", "단위 확인 필요");
      setText("#unitBestSub", "g·ml·개 단위가 섞여 있습니다");
      noteEl.textContent = "단위가 다르면 순위를 매길 수 없습니다. 같은 단위로 맞추면 가장 싼 상품을 알려드립니다.";
    }

    sorted.forEach(function (item, i) {
      var li = document.createElement("li");
      if (sameUnit && i === 0) li.className = "is-best";
      var top = document.createElement("div");
      top.className = "rank-top";
      var nameWrap = document.createElement("span");
      nameWrap.className = "rank-name";
      var badge = document.createElement("span");
      badge.className = "rank-badge" + (sameUnit && i === 0 ? " best" : "");
      badge.textContent = sameUnit ? (i === 0 ? "최저가" : i + 1 + "위") : "–";
      nameWrap.appendChild(badge);
      nameWrap.appendChild(document.createTextNode(item.name));
      var priceEl = document.createElement("span");
      priceEl.className = "rank-price";
      priceEl.textContent = won(item.value);
      top.appendChild(nameWrap);
      top.appendChild(priceEl);

      var bar = document.createElement("div");
      bar.className = "rank-bar";
      var fill = document.createElement("i");
      fill.style.width = Math.max(6, (item.value / maxVal) * 100) + "%";
      bar.appendChild(fill);

      var meta = document.createElement("div");
      meta.className = "rank-meta";
      meta.textContent = (UNIT_LABELS[item.unit] || "단가") + " · " + won(item.price) + " / " + fmt(item.qty) + (item.unit === "ea" ? "개" : item.unit === "sheet" ? "매" : item.unit === "tab" ? "정" : item.unit === "pack" ? "팩" : item.unit);

      li.appendChild(top);
      li.appendChild(bar);
      li.appendChild(meta);
      rank.appendChild(li);
    });
  }

  function unitSummary() {
    var list = UNIT_DEFS.map(unitPriceOf).filter(Boolean);
    if (!list.length) return "[단가 비교] 입력된 상품이 없습니다.";
    var sorted = list.slice().sort(function (a, b) { return a.value - b.value; });
    return ["[단가 비교]"].concat(sorted.map(function (x) {
      return x.name + ": " + (UNIT_LABELS[x.unit] || "단가") + " " + won(x.value);
    })).concat(["※ " + sorted[0].name + "이(가) 가장 저렴 · 생활 도구함"]).join("\n");
  }

  if ($("#unitAdd")) {
    $("#unitAdd").addEventListener("click", function () {
      if (UNIT_ROWS >= 4) return;
      UNIT_DEFS.push({ name: "", price: "", qty: "", unit: UNIT_DEFS[0] ? UNIT_DEFS[0].unit : "g" });
      UNIT_ROWS += 1;
      renderUnitRows();
      renderUnit();
    });
  }

  /* =========================================================
     2-B. 할인율
     ========================================================= */
  var discMode = "rate";

  function calcDiscount() {
    var list = Math.max(0, num($("#discList").value));
    var extra = Math.min(100, Math.max(0, num($("#discExtra").value)));
    var final = 0, rate = 0, sale = 0;

    if (discMode === "rate") {
      rate = Math.min(100, Math.max(0, num($("#discRate").value)));
      sale = list * (1 - rate / 100);
      final = sale * (1 - extra / 100);
    } else {
      sale = Math.max(0, num($("#discSale").value));
      final = sale * (1 - extra / 100);
      rate = list > 0 ? (1 - final / list) * 100 : 0;
    }
    var save = list - final;
    return {
      list: list, sale: sale, final: Math.round(final), save: Math.round(save),
      effective: list > 0 ? (save / list) * 100 : 0, extra: extra, rate: rate, mode: discMode
    };
  }

  function renderDiscount() {
    var r = calcDiscount();
    setText("#discFinal", won(r.final));
    setText("#discFinalSub", r.mode === "rate" ? "정가 " + won(r.list) + " · 할인 " + fmt(r.rate) + "%" : "판매가 기준 · 총 " + pct(r.effective) + " 할인");
    setText("#discSave", won(r.save));
    setText("#discEffective", pct(r.effective));
    setText("#discListOut", won(r.list));
    setText("#discPer10k", won(r.list > 0 ? (r.effective * 100) : 0));
    setText("#discNote", r.extra > 0
      ? "추가 할인은 1차 할인 후 남은 금액에 적용했습니다. 할인율을 더하지 않도록 주의하세요 (예: 30% + 10% = 37%)."
      : "정가에서 할인율만큼 뺀 금액입니다. 쿠폰·카드 할인이 있으면 추가 할인 칸에 넣으세요.");
  }

  $$("[data-disc-mode]").forEach(function (b) {
    b.addEventListener("click", function () {
      discMode = b.getAttribute("data-disc-mode");
      $$("[data-disc-mode]").forEach(function (x) { x.classList.toggle("is-active", x === b); });
      $("#discRateField").hidden = discMode !== "rate";
      $("#discSaleField").hidden = discMode !== "price";
      renderDiscount();
    });
  });
  $$("[data-rate]").forEach(function (b) {
    b.addEventListener("click", function () {
      $("#discRate").value = b.getAttribute("data-rate");
      renderDiscount();
    });
  });
  ["#discList", "#discRate", "#discSale", "#discExtra"].forEach(function (sel) {
    var el = $(sel);
    if (el) el.addEventListener("input", renderDiscount);
  });

  /* =========================================================
     3. 글자수·바이트
     ========================================================= */
  function eucBytes(str) {
    var n = 0;
    for (var i = 0; i < str.length; i++) n += str.charCodeAt(i) < 128 ? 1 : 2;
    return n;
  }
  function utf8Bytes(str) {
    if (window.TextEncoder) return new TextEncoder().encode(str).length;
    return unescape(encodeURIComponent(str)).length;
  }

  function renderText() {
    var ta = $("#textArea");
    if (!ta) return;
    var v = ta.value;
    var all = v.length;
    var noSpace = v.replace(/\s/g, "").length;
    var words = v.trim() ? v.trim().split(/\s+/).filter(Boolean).length : 0;
    var lines = v ? v.split(/\n/).length : 0;
    var breaks = (v.match(/\n/g) || []).length;
    var utf8 = utf8Bytes(v);
    var euc = eucBytes(v);

    setText("#tcAll", fmt(all));
    setText("#tcNoSpace", fmt(noSpace));
    setText("#tcUtf8", fmt(utf8));
    setText("#tcEuc", fmt(euc));
    setText("#tcWords", fmt(words));
    setText("#tcLines", fmt(lines));
    setText("#tcHangul", fmt((v.match(/[가-힣]/g) || []).length));
    setText("#tcBreaks", fmt(breaks));

    var limit = Math.round(num($("#tcLimit").value));
    var mode = $("#tcMode").value;
    var cur = mode === "without" ? noSpace : mode === "byte" ? utf8 : all;
    var wrap = $("#tcProgressWrap"), bar = $("#tcBar"), textEl = $("#tcProgressText");
    if (!wrap) return;
    if (!limit) {
      wrap.hidden = true;
      return;
    }
    wrap.hidden = false;
    var ratio = cur / limit;
    bar.style.width = Math.min(100, ratio * 100) + "%";
    bar.classList.toggle("is-over", cur > limit);
    textEl.classList.toggle("is-over", cur > limit);
    var unitTxt = mode === "byte" ? "byte" : "자";
    textEl.textContent = cur > limit
      ? fmt(cur) + " / " + fmt(limit) + unitTxt + " · " + fmt(cur - limit) + unitTxt + " 초과"
      : fmt(cur) + " / " + fmt(limit) + unitTxt + " · " + fmt(limit - cur) + unitTxt + " 남음";
  }

  function textStats() {
    var v = $("#textArea").value;
    return [
      "[글자수 통계]",
      "공백 포함: " + fmt(v.length) + "자",
      "공백 제외: " + fmt(v.replace(/\s/g, "").length) + "자",
      "UTF-8: " + fmt(utf8Bytes(v)) + "byte",
      "EUC-KR: " + fmt(eucBytes(v)) + "byte",
      "단어 수: " + fmt(v.trim() ? v.trim().split(/\s+/).filter(Boolean).length : 0),
      "줄 수: " + fmt(v ? v.split(/\n/).length : 0),
      "※ 생활 도구함"
    ].join("\n");
  }

  if ($("#textArea")) {
    $("#textArea").addEventListener("input", renderText);
    $("#tcLimit").addEventListener("change", renderText);
    $("#tcMode").addEventListener("change", renderText);
  }

  /* =========================================================
     4. 만 나이 · D-Day
     ========================================================= */
  var WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

  function parseDate(str) {
    if (!str) return null;
    var p = str.split("-").map(Number);
    if (p.length !== 3 || !p[0] || !p[1] || !p[2]) return null;
    return new Date(p[0], p[1] - 1, p[2]);
  }
  function ymd(d) {
    var p = function (x) { return (x < 10 ? "0" : "") + x; };
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }
  function diffDays(a, b) {
    var ua = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
    var ub = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
    return Math.round((ub - ua) / 86400000);
  }
  function ageParts(birth, ref) {
    var y = ref.getFullYear() - birth.getFullYear();
    var m = ref.getMonth() - birth.getMonth();
    var d = ref.getDate() - birth.getDate();
    if (d < 0) {
      m -= 1;
      d += new Date(ref.getFullYear(), ref.getMonth(), 0).getDate();
    }
    if (m < 0) { y -= 1; m += 12; }
    return { y: y, m: m, d: d };
  }
  function today() {
    var n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate());
  }

  function renderAge() {
    var birth = parseDate($("#ageBirth").value);
    var ref = parseDate($("#ageRef").value) || today();
    if (!birth) {
      setText("#ageMain", "–");
      setText("#ageMainSub", "생년월일을 선택하세요");
      return;
    }
    if (diffDays(birth, ref) < 0) {
      setText("#ageMain", "–");
      setText("#ageMainSub", "기준일이 생년월일보다 빠릅니다");
      return;
    }
    var a = ageParts(birth, ref);
    setText("#ageMain", a.y + "세");
    setText("#ageMainSub", a.y + "년 " + a.m + "개월 " + a.d + "일 (" + ymd(ref) + " 기준)");
    setText("#ageYearAge", ref.getFullYear() - birth.getFullYear() + "세");
    setText("#ageKorean", ref.getFullYear() - birth.getFullYear() + 1 + "세");
    setText("#ageWeekday", WEEKDAYS[birth.getDay()] + "요일");
    setText("#ageDays", fmt(diffDays(birth, ref) + 1) + "일");

    var thisYear = new Date(ref.getFullYear(), birth.getMonth(), birth.getDate());
    var next = thisYear;
    if (diffDays(ref, thisYear) < 0) next = new Date(ref.getFullYear() + 1, birth.getMonth(), birth.getDate());
    setText("#ageNextBirth", ymd(next) + " (" + WEEKDAYS[next.getDay()] + ")");
    var dd = diffDays(ref, next);
    setText("#ageNextDday", dd === 0 ? "D-DAY · 오늘!" : dd > 0 ? "D-" + dd + "일" : "–");
    setText("#ageThisBirth", thisYear.getFullYear() + "년 · " + (diffDays(ref, thisYear) <= 0 ? "지났음" : "예정"));
  }

  function ageSummary() {
    var birth = parseDate($("#ageBirth").value);
    if (!birth) return "[만 나이] 생년월일이 없습니다.";
    var ref = parseDate($("#ageRef").value) || today();
    var a = ageParts(birth, ref);
    return [
      "[만 나이 계산]",
      "생년월일: " + ymd(birth) + " (" + WEEKDAYS[birth.getDay()] + ")",
      "기준일: " + ymd(ref),
      "만 나이: " + a.y + "세 (" + a.y + "년 " + a.m + "개월 " + a.d + "일)",
      "연 나이: " + (ref.getFullYear() - birth.getFullYear()) + "세 / 세는 나이: " + (ref.getFullYear() - birth.getFullYear() + 1) + "세",
      "살아온 날: " + fmt(diffDays(birth, ref) + 1) + "일",
      "※ 생활 도구함"
    ].join("\n");
  }

  function renderDday() {
    var target = parseDate($("#ddayDate").value);
    var ref = parseDate($("#ddayRef").value) || today();
    var label = ($("#ddayLabel").value || "").trim();
    setText("#ddayName", label || "D-Day");
    if (!target) {
      setText("#ddayMain", "–");
      setText("#ddayWeekday", "목표일을 선택하세요");
      setText("#ddayInclToday", "–");
      setText("#ddayDiff", "–");
      setText("#ddayPassed", "–");
      setText("#ddayWeeks", "–");
      setText("#ddayNote", "목표일을 고르면 바로 계산됩니다.");
      return;
    }
    var d = diffDays(ref, target);
    var main = d > 0 ? "D-" + d : d === 0 ? "D-DAY" : "D+" + Math.abs(d);
    setText("#ddayMain", main);
    setText("#ddayWeekday", ymd(target) + " (" + WEEKDAYS[target.getDay()] + "요일)");
    setText("#ddayInclToday", d >= 0 ? fmt(d + 1) + "일" : "이미 지남");
    setText("#ddayDiff", fmt(Math.abs(d)) + "일");
    setText("#ddayPassed", d < 0 ? "D+" + Math.abs(d) + "일" : "아직 오지 않음");
    var w = Math.floor(Math.abs(d) / 7), rest = Math.abs(d) % 7;
    setText("#ddayWeeks", d >= 0 ? w + "주" + (rest ? " " + rest + "일" : "") + " 남음" : w + "주" + (rest ? " " + rest + "일" : "") + " 지남");
    setText("#ddayNote", d > 0 ? "오늘을 제외한 남은 일수입니다. 오늘 포함은 " + fmt(d + 1) + "일입니다." : d === 0 ? "오늘이 목표일입니다." : "목표일이 " + fmt(Math.abs(d)) + "일 지났습니다.");
  }

  function ddaySummary() {
    var target = parseDate($("#ddayDate").value);
    if (!target) return "[D-Day] 목표일이 없습니다.";
    var ref = parseDate($("#ddayRef").value) || today();
    var d = diffDays(ref, target);
    var label = ($("#ddayLabel").value || "").trim() || "D-Day";
    return [
      "[" + label + "]",
      "기준일: " + ymd(ref),
      "목표일: " + ymd(target) + " (" + WEEKDAYS[target.getDay()] + ")",
      (d > 0 ? "D-" + d : d === 0 ? "D-DAY" : "D+" + Math.abs(d)),
      "오늘 포함 " + fmt(d + 1) + "일",
      "※ 생활 도구함"
    ].join("\n");
  }

  ["#ageBirth", "#ageRef"].forEach(function (sel) {
    var el = $(sel);
    if (el) el.addEventListener("input", renderAge);
    if (el) el.addEventListener("change", renderAge);
  });
  ["#ddayDate", "#ddayRef", "#ddayLabel"].forEach(function (sel) {
    var el = $(sel);
    if (el) el.addEventListener("input", renderDday);
    if (el) el.addEventListener("change", renderDday);
  });
  $$("[data-dday]").forEach(function (b) {
    b.addEventListener("click", function () {
      var base = parseDate($("#ddayRef").value) || today();
      var add = parseInt(b.getAttribute("data-dday"), 10);
      var t = new Date(base.getFullYear(), base.getMonth(), base.getDate() + add);
      $("#ddayDate").value = ymd(t);
      renderDday();
    });
  });

  /* =========================================================
     5-A. 메뉴 추첨
     ========================================================= */
  var DEFAULT_MENUS = ["김치찌개", "된장찌개", "제육볶음", "돈까스", "짜장면", "짬뽕", "김밥", "라면", "샐러드", "버거", "초밥", "칼국수"];
  var menus = DEFAULT_MENUS.slice();
  var rolling = false;

  function renderMenus() {
    var wrap = $("#menuChips");
    if (!wrap) return;
    wrap.innerHTML = "";
    menus.forEach(function (m, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "menu-chip";
      b.textContent = m;
      b.setAttribute("data-idx", i);
      b.setAttribute("aria-label", m + " 삭제");
      b.addEventListener("click", function () {
        if (rolling) return;
        menus.splice(i, 1);
        renderMenus();
      });
      wrap.appendChild(b);
    });
    if (!menus.length) {
      var p = document.createElement("p");
      p.className = "note";
      p.textContent = "목록이 비었습니다. 메뉴를 추가해 주세요.";
      wrap.appendChild(p);
    }
  }

  function rollMenu() {
    if (rolling) return;
    if (!menus.length) {
      setText("#menuResult", "메뉴 없음");
      setText("#menuResultSub", "메뉴를 먼저 추가하세요");
      return;
    }
    rolling = true;
    var res = $("#menuResult");
    var sub = $("#menuResultSub");
    var btn = $("#menuRoll");
    var chips = $$("#menuChips .menu-chip");
    var count = 14;
    var i = 0;
    if (btn) btn.disabled = true;
    res.classList.remove("is-done");
    res.classList.add("is-rolling");
    sub.textContent = "섞는 중…";

    var tick = setInterval(function () {
      chips.forEach(function (c) { c.classList.remove("is-hit"); });
      var pick = Math.floor(Math.random() * menus.length);
      if (chips[pick]) chips[pick].classList.add("is-hit");
      res.textContent = menus[pick];
      i++;
      if (i >= count) {
        clearInterval(tick);
        var finalPick = Math.floor(Math.random() * menus.length);
        chips.forEach(function (c) { c.classList.remove("is-hit"); });
        if (chips[finalPick]) chips[finalPick].classList.add("is-hit");
        res.textContent = menus[finalPick];
        res.classList.remove("is-rolling");
        res.classList.add("is-done");
        sub.textContent = "오늘은 이걸로! 다시 누르면 새로 뽑습니다";
        rolling = false;
        if (btn) btn.disabled = false;
      }
    }, 60);
  }

  if ($("#menuAdd")) {
    $("#menuAdd").addEventListener("click", function () {
      var inp = $("#menuInput");
      var v = (inp.value || "").trim();
      if (!v) return;
      if (menus.length >= 20) { setText("#menuResultSub", "메뉴는 20개까지 넣을 수 있습니다"); return; }
      if (menus.indexOf(v) >= 0) { setText("#menuResultSub", "이미 있는 메뉴입니다"); inp.value = ""; return; }
      menus.push(v);
      inp.value = "";
      inp.focus();
      renderMenus();
    });
    $("#menuInput").addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); $("#menuAdd").click(); }
    });
    $("#menuRoll").addEventListener("click", rollMenu);
  }

  /* =========================================================
     5-B. 이름 추첨
     ========================================================= */
  function parseNames() {
    var v = $("#namePool").value || "";
    return v.split(/[\n,、]+/).map(function (s) { return s.trim(); }).filter(Boolean);
  }

  function pickNames() {
    var pool = parseNames();
    var count = Math.max(1, Math.round(num($("#nameCount").value) || 1));
    var allowDupe = $("#nameDupe").value === "yes";
    var resEl = $("#nameResult"), subEl = $("#nameResultSub");
    if (!pool.length) {
      resEl.textContent = "–";
      subEl.textContent = "참가자를 먼저 입력하세요";
      return;
    }
    var note = "";
    if (!allowDupe && count > pool.length) {
      count = pool.length;
      note = " 참가자가 " + pool.length + "명뿐이라 전원을 뽑았습니다.";
    }
    var picked = [];
    if (allowDupe) {
      for (var i = 0; i < count; i++) picked.push(pool[Math.floor(Math.random() * pool.length)]);
    } else {
      var copy = pool.slice();
      for (var j = 0; j < count; j++) {
        var k = Math.floor(Math.random() * copy.length);
        picked.push(copy.splice(k, 1)[0]);
      }
    }
    resEl.innerHTML = "";
    picked.forEach(function (p) {
      var span = document.createElement("span");
      span.className = "picked";
      span.textContent = p;
      resEl.appendChild(span);
    });
    subEl.textContent = pool.length + "명 중 " + picked.length + "명 추첨 · 다시 누르면 새로 뽑습니다" + note;
  }

  if ($("#namePick")) {
    $("#namePick").addEventListener("click", pickNames);
  }

  /* =========================================================
     5-C. 사다리타기
     ========================================================= */
  var SVG_NS = "http://www.w3.org/2000/svg";
  var ladder = null; // { n, rungs, results, mapping, revealed }

  function buildLadder() {
    var n = Math.max(2, Math.min(6, Math.round(num($("#ladderCount").value) || 2)));
    var raw = ($("#ladderResults").value || "").split(/\n/).map(function (s) { return s.trim(); }).filter(Boolean);
    var results = [];
    for (var i = 0; i < n; i++) results.push(raw[i] || ("결과 " + (i + 1)));

    var levels = 7;
    var rungs = [];
    for (var r = 0; r < levels; r++) {
      var c = 0;
      while (c < n - 1) {
        if (Math.random() < 0.45) { rungs.push({ row: r, col: c }); c += 2; }
        else { c += 1; }
      }
    }

    var topY = 62, botY = 330;
    var step = (botY - topY) / (levels + 1);
    var x0 = 52, x1 = 348, gap = n > 1 ? (x1 - x0) / (n - 1) : 0;
    var xOf = function (col) { return x0 + gap * col; };

    var mapping = [];
    for (var p = 0; p < n; p++) {
      var col = p;
      var path = [{ x: col, y: topY }];
      for (var k = 0; k < levels; k++) {
        var y = topY + step * (k + 1);
        var right = rungs.some(function (g) { return g.row === k && g.col === col; });
        var left = rungs.some(function (g) { return g.row === k && g.col === col - 1; });
        path.push({ x: col, y: y });
        if (right) { col += 1; path.push({ x: col, y: y }); }
        else if (left) { col -= 1; path.push({ x: col, y: y }); }
      }
      path.push({ x: col, y: botY });
      mapping.push({ start: p, end: col, path: path });
    }

    ladder = { n: n, rungs: rungs, results: results, mapping: mapping, levels: levels, topY: topY, botY: botY, step: step, xOf: xOf, revealed: false };
    drawLadder();
    var revealBtn = $("#ladderReveal");
    if (revealBtn) revealBtn.disabled = false;
    renderLadderList(null, true);
  }

  function el(tag, attrs, text) {
    var node = document.createElementNS(SVG_NS, tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { node.setAttribute(k, attrs[k]); });
    if (text != null) node.textContent = text;
    return node;
  }

  function drawLadder() {
    var svg = $("#ladderSvg");
    if (!svg || !ladder) return;
    svg.innerHTML = "";
    var L = ladder;

    // 세로 기둥
    for (var c = 0; c < L.n; c++) {
      svg.appendChild(el("line", {
        x1: L.xOf(c), y1: L.topY, x2: L.xOf(c), y2: L.botY, class: "lad-base"
      }));
    }
    // 가로 발판
    L.rungs.forEach(function (g) {
      var y = L.topY + L.step * (g.row + 1);
      svg.appendChild(el("line", {
        x1: L.xOf(g.col), y1: y, x2: L.xOf(g.col + 1), y2: y, class: "lad-rung"
      }));
    });
    // 경로
    L.mapping.forEach(function (m, i) {
      var d = m.path.map(function (p, idx) {
        return (idx === 0 ? "M" : "L") + L.xOf(p.x).toFixed(1) + " " + p.y.toFixed(1);
      }).join(" ");
      var p = el("path", { d: d, class: "lad-path", "data-p": i, stroke: "currentColor" });
      svg.appendChild(p);
    });
    // 위쪽 번호 + 클릭 영역
    L.mapping.forEach(function (m, i) {
      var x = L.xOf(i);
      svg.appendChild(el("circle", { cx: x, cy: L.topY - 16, r: 13, class: "lad-top" }));
      svg.appendChild(el("text", { x: x, y: L.topY - 11.5, "text-anchor": "middle", class: "lad-label" }, String(i + 1)));
      var hit = el("rect", { x: x - 24, y: L.topY - 40, width: 48, height: 40, class: "lad-hit", "data-p": i, role: "button", "aria-label": (i + 1) + "번 경로 보기" });
      hit.addEventListener("click", function () { highlightPath(i); });
      svg.appendChild(hit);
    });
    // 아래쪽 결과
    var labelSize = L.n >= 6 ? 10.5 : L.n === 5 ? 11 : 12;
    var maxChars = L.n >= 6 ? 4 : L.n === 5 ? 5 : 7;
    L.mapping.forEach(function (m, i) {
      var x = L.xOf(i);
      svg.appendChild(el("circle", { cx: x, cy: L.botY + 14, r: 4, class: "lad-dot" }));
      var txt = L.results[i].length > maxChars ? L.results[i].slice(0, maxChars - 1) + "…" : L.results[i];
      var t = el("text", { x: x, y: L.botY + 34, "text-anchor": "middle", class: "lad-goal", "font-size": labelSize }, txt);
      svg.appendChild(t);
    });
  }

  function highlightPath(idx) {
    if (!ladder) return;
    var svg = $("#ladderSvg");
    $$(".lad-path", svg).forEach(function (p) {
      p.classList.toggle("is-on", p.getAttribute("data-p") === String(idx));
    });
    ladder.revealed = true;
    renderLadderList(idx);
    var btn = $("#ladderReveal");
    if (btn) btn.disabled = false;
  }

  function renderLadderList(only, mask) {
    var wrap = $("#ladderList");
    if (!wrap || !ladder) return;
    wrap.innerHTML = "";
    ladder.mapping.forEach(function (m, i) {
      if (only != null && only !== i) return;
      var li = document.createElement("li");
      if (mask) li.className = "is-hidden";
      var left = document.createElement("span");
      left.textContent = (i + 1) + "번";
      var right = document.createElement("b");
      right.textContent = mask ? "?" : ladder.results[m.end];
      li.appendChild(left);
      li.appendChild(right);
      wrap.appendChild(li);
    });
  }

  function revealAll() {
    if (!ladder) return;
    ladder.revealed = true;
    $$(".lad-path", $("#ladderSvg")).forEach(function (p) { p.classList.remove("is-on"); });
    renderLadderList();
  }

  if ($("#ladderBtn")) {
    $("#ladderBtn").addEventListener("click", buildLadder);
    $("#ladderCount").addEventListener("change", buildLadder);
    $("#ladderReveal").addEventListener("click", revealAll);
  }

  /* =========================================================
     초기화 · 복사 연결
     ========================================================= */
  function resetPay() {
    $("#paySalary").value = 3600;
    $("#payNonTax").value = 20;
    $("#payFamily").value = "1";
    $("#payChild").value = "0";
    renderPay();
  }
  function resetHour() {
    $("#hourWage").value = 10320;
    $("#hourWeek").value = 40;
    $("#hourDays").value = 5;
    renderHour();
  }
  function resetUnit() {
    UNIT_ROWS = 2;
    UNIT_DEFS = [
      { name: "A상품", price: 12900, qty: 1000, unit: "g" },
      { name: "B상품", price: 19800, qty: 2000, unit: "g" }
    ];
    renderUnitRows();
    renderUnit();
  }
  function resetDisc() {
    discMode = "rate";
    $$("[data-disc-mode]").forEach(function (x) { x.classList.toggle("is-active", x.getAttribute("data-disc-mode") === "rate"); });
    $("#discRateField").hidden = false;
    $("#discSaleField").hidden = true;
    $("#discList").value = 29900;
    $("#discRate").value = 30;
    $("#discSale").value = 20930;
    $("#discExtra").value = 0;
    renderDiscount();
  }
  function resetText() {
    $("#textArea").value = "";
    $("#tcLimit").value = "0";
    $("#tcMode").value = "with";
    renderText();
  }
  function resetAge() {
    $("#ageBirth").value = "1996-07-12";
    $("#ageRef").value = "";
    renderAge();
  }
  function resetDday() {
    $("#ddayLabel").value = "";
    $("#ddayDate").value = "";
    $("#ddayRef").value = "";
    renderDday();
  }
  function resetMenu() {
    menus = DEFAULT_MENUS.slice();
    renderMenus();
    setText("#menuResult", "–");
    setText("#menuResultSub", "버튼을 누르면 뽑습니다");
  }
  function resetName() {
    $("#namePool").value = "";
    $("#nameCount").value = 1;
    $("#nameDupe").value = "no";
    setText("#nameResult", "–");
    setText("#nameResultSub", "참가자를 넣고 뽑아 보세요");
  }
  function resetLadder() {
    buildLadder();
  }

  var RESET_MAP = { pay: resetPay, hour: resetHour, unit: resetUnit, disc: resetDisc, text: resetText, age: resetAge, dday: resetDday, menu: resetMenu, name: resetName, ladder: resetLadder };
  $$("[data-reset]").forEach(function (b) {
    b.addEventListener("click", function () {
      var fn = RESET_MAP[b.getAttribute("data-reset")];
      if (fn) fn();
    });
  });

  $$("[data-copy]").forEach(function (b) {
    b.addEventListener("click", function () {
      var key = b.getAttribute("data-copy");
      var text = "";
      if (key === "pay") text = paySummary();
      else if (key === "hour") text = hourSummary();
      else if (key === "unit") text = unitSummary();
      else if (key === "disc") {
        var d = calcDiscount();
        text = ["[할인 계산]", "정가: " + won(d.list), "최종가: " + won(d.final), "할인액: " + won(d.save), "실제 할인율: " + pct(d.effective), "※ 생활 도구함"].join("\n");
      } else if (key === "text") text = $("#textArea").value;
      else if (key === "text-stats") text = textStats();
      else if (key === "age") text = ageSummary();
      else if (key === "dday") text = ddaySummary();
      copyText(text, b);
    });
  });

  /* =========================================================
     초기 실행
     ========================================================= */
  renderPay();
  renderHour();
  renderUnitRows();
  renderUnit();
  renderDiscount();
  renderText();
  renderAge();
  renderDday();
  renderMenus();
  buildLadder();

  /* 테스트·디버그용 ( 읽기 전용 ) */
  window.LT = {
    calcPay: calcPay,
    calcHour: calcHour,
    calcDiscount: calcDiscount,
    switchTab: switchTab,
    ladder: function () {
      return ladder ? {
        n: ladder.n,
        rungs: ladder.rungs,
        results: ladder.results.slice(),
        mapping: ladder.mapping.map(function (m) { return { start: m.start, end: m.end }; })
      } : null;
    },
    unitRows: function () { return UNIT_DEFS.slice(); },
    menus: function () { return menus.slice(); },
    today: function () { return ymd(today()); }
  };
})();
