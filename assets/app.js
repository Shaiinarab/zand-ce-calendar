(function () {
  "use strict";

  var monthNames = ["فروردین","اردیبهشت","خرداد","تیر","مرداد","شهریور","مهر","آبان","آذر","دی","بهمن","اسفند"];
  var weekdayNames = ["شنبه","یکشنبه","دوشنبه","سه‌شنبه","چهارشنبه","پنجشنبه","جمعه"];
  var formatter = new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn", {
    year: "numeric", month: "numeric", day: "numeric", timeZone: "Asia/Tehran"
  });
  var numberFormatter = new Intl.NumberFormat("fa-IR");
  var data = null;
  var selectedKey = null;
  var viewYear = null;
  var viewMonth = null;
  var storageKey = "sace-calendar-local-draft-v1";

  function jalaliParts(date) {
    var parts = {};
    formatter.formatToParts(date).forEach(function (part) {
      if (part.type === "year" || part.type === "month" || part.type === "day") {
        parts[part.type] = Number(part.value);
      }
    });
    return parts;
  }

  function makeKey(year, month, day) {
    return String(year).padStart(4, "0") + "-" +
      String(month).padStart(2, "0") + "-" +
      String(day).padStart(2, "0");
  }

  function keyOf(parts) {
    return makeKey(parts.year, parts.month, parts.day);
  }

  function parseKey(value) {
    var parts = value.split("-").map(Number);
    return { year: parts[0], month: parts[1], day: parts[2] };
  }

  function toPersianDigits(value) {
    return numberFormatter.format(value);
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "\"": "&quot;",
        "'": "&#39;"
      }[ch];
    });
  }

  function monthDates(year, month) {
    var start = Date.UTC(year + 621, 0, 1, 12);
    var end = Date.UTC(year + 623, 0, 1, 12);
    var dates = [];
    for (var ms = start; ms < end; ms += 86400000) {
      var date = new Date(ms);
      var parts = jalaliParts(date);
      if (parts.year === year && parts.month === month) dates.push(date);
    }
    return dates;
  }

  function isInPeriod(dateKey, period) {
    return dateKey >= period.start && dateKey <= period.end;
  }

  function blackoutFor(dateKey) {
    return (data.policy.blackout_periods || []).find(function (period) {
      return isInPeriod(dateKey, period);
    }) || null;
  }

  function exactEvents(dateKey) {
    return (data.events || []).filter(function (event) {
      return event.date === dateKey && event.status !== "cancelled";
    });
  }

  function statusLabel(status) {
    var labels = {
      "proposed-unconfirmed": "پیشنهادی، تأییدنشده",
      "concept-after-blackout": "ایده پس از بازگشایی",
      "recurring-concept": "چرخه پیشنهادی",
      "confirmed": "تأییدشده",
      "cancelled": "لغوشده"
    };
    return labels[status] || status;
  }

  function renderSelectedDay(dateKey) {
    var parts = parseKey(dateKey);
    var blackout = blackoutFor(dateKey);
    var events = exactEvents(dateKey);
    var title = monthNames[parts.month - 1] + " " +
      toPersianDigits(parts.year) + "، " + toPersianDigits(parts.day);
    var html = "<b>" + escapeHtml(title) + "</b>";

    if (blackout) {
      html += "<span class='blocked-label'>⛔ " +
        escapeHtml(blackout.reason_fa || "بازه بدون برنامه") + "</span>";
    }
    if (events.length) {
      events.forEach(function (event) {
        html += "<span>" + escapeHtml(event.title) + " · " +
          escapeHtml(statusLabel(event.status)) + "</span>";
      });
    }
    if (!blackout && !events.length) html += "<span>رویداد قطعی ثبت نشده است.</span>";
    document.getElementById("selectedDay").innerHTML = html;
  }

  function sameMonth(dateKey, year, month) {
    if (!dateKey) return false;
    var parts = parseKey(dateKey);
    return parts.year === year && parts.month === month;
  }

  function renderCalendar() {
    if (!data) return;
    var dates = monthDates(viewYear, viewMonth);
    if (!dates.length) return;

    document.getElementById("monthTitle").textContent =
      monthNames[viewMonth - 1] + " " + toPersianDigits(viewYear);
    document.getElementById("monthSub").textContent =
      toPersianDigits(dates.length) + " روز";

    var firstDate = dates[0];
    var offset = (firstDate.getUTCDay() + 1) % 7;
    var gridStart = new Date(firstDate.getTime() - offset * 86400000);
    var html = weekdayNames.map(function (name) {
      return "<div class='weekday'>" + escapeHtml(name) + "</div>";
    }).join("");

    for (var index = 0; index < 42; index++) {
      var date = new Date(gridStart.getTime() + index * 86400000);
      var parts = jalaliParts(date);
      var dateKey = keyOf(parts);
      var isCurrentMonth = parts.year === viewYear && parts.month === viewMonth;
      var blackout = blackoutFor(dateKey);
      var events = exactEvents(dateKey);
      var todayKey = keyOf(jalaliParts(new Date()));
      var className = "calendar-day" +
        (isCurrentMonth ? "" : " outside") +
        (dateKey === todayKey ? " today" : "") +
        (blackout ? " blocked" : "") +
        (dateKey === selectedKey ? " selected" : "");
      var aria = monthNames[parts.month - 1] + " " + parts.day + " " + parts.year;
      if (blackout) aria += "، بازه ممنوع";
      if (events.length) aria += "، " + events.map(function (event) { return event.title; }).join("، ");

      html += "<button type='button' class='" + className + "' data-day='" +
        dateKey + "' aria-label='" + escapeHtml(aria) + "'>";
      html += "<span class='day-number'>" + toPersianDigits(parts.day) + "</span>";
      if (blackout) {
        html += "<span class='day-label blocked-label'>عدم برنامه</span>";
      } else if (events.length) {
        html += "<span class='event-marker'>" + escapeHtml(events[0].title) + "</span>";
      }
      html += "</button>";
    }

    document.getElementById("calendarGrid").innerHTML = html;
    document.querySelectorAll("[data-day]").forEach(function (button) {
      button.addEventListener("click", function () {
        selectedKey = button.dataset.day;
        renderCalendar();
        renderSelectedDay(selectedKey);
      });
    });

    if (!sameMonth(selectedKey, viewYear, viewMonth)) selectedKey = keyOf(jalaliParts(dates[0]));
    renderSelectedDay(selectedKey);
  }

  function renderEvents() {
    var list = document.getElementById("eventList");
    var events = data.events || [];
    if (!events.length) {
      list.textContent = "رویدادی ثبت نشده است.";
      return;
    }

    list.innerHTML = events.map(function (event) {
      var when = event.date ? "تاریخ: " + event.date :
        event.window ? "پنجره پیشنهادی: " + event.window.start + " تا " + event.window.end :
        event.planning_window ? "دوره برنامه‌ریزی: " + event.planning_window.start + " تا " + event.planning_window.end :
        event.available_after ? "زودتر از " + event.available_after + " برنامه‌ریزی نشود" :
        "بدون تاریخ";
      var topics = event.topics ? "<ul>" + event.topics.map(function (topic) {
        return "<li>" + escapeHtml(topic) + "</li>";
      }).join("") + "</ul>" : "";
      var sessions = event.sessions ? "<div class='session-list'>" + event.sessions.map(function (session) {
        var sessionWhen = session.date ? escapeHtml(session.date) : "روز " + toPersianDigits(session.day);
        return "<div class='session'><b>" + sessionWhen + " · " +
          escapeHtml(session.title) + "</b><span>" +
          session.topics.map(escapeHtml).join(" · ") + "</span></div>";
      }).join("") + "</div>" : "";

      return "<article class='event-card'><div class='event-meta'><span>" +
        escapeHtml(event.type) + "</span><span>" +
        escapeHtml(statusLabel(event.status)) + "</span><span>" +
        escapeHtml(when) + "</span></div><h3>" +
        escapeHtml(event.title) + "</h3><p>" +
        escapeHtml(event.description_fa || "") + "</p>" +
        topics + sessions +
        (event.window_note_fa ? "<p class='note'>" + escapeHtml(event.window_note_fa) + "</p>" : "") +
        (event.note_fa ? "<p class='note'>" + escapeHtml(event.note_fa) + "</p>" : "") +
        (event.planning_rule_fa ? "<p class='note'>" + escapeHtml(event.planning_rule_fa) + "</p>" : "") +
        "</article>";
    }).join("");
  }

  function validateImported(object) {
    if (!object || object.schema_version !== "1.0.0" ||
        !object.policy || !Array.isArray(object.events) ||
        !Array.isArray(object.policy.blackout_periods)) {
      throw new Error("ساختار JSON با تقویم SACE سازگار نیست.");
    }

    object.policy.blackout_periods.forEach(function (period) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(period.start) ||
          !/^\d{4}-\d{2}-\d{2}$/.test(period.end) ||
          period.start > period.end) {
        throw new Error("بازه ممنوع معتبر نیست.");
      }
    });

    object.events.forEach(function (event) {
      if (event.date) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(event.date)) {
          throw new Error("تاریخ رویداد معتبر نیست: " + escapeHtml(event.id));
        }
        var blocked = object.policy.blackout_periods.some(function (period) {
          return event.date >= period.start && event.date <= period.end;
        });
        if (blocked) throw new Error("رویداد در بازه ممنوع قرار دارد: " + escapeHtml(event.id));
        if (event.status === "confirmed" &&
            ![event.approved_by, event.approval_reference, event.confirmed_at].every(Boolean)) {
          throw new Error("رویداد قطعی اطلاعات تأیید ندارد: " + escapeHtml(event.id));
        }
      }
      if (event.window) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(event.window.start) ||
            !/^\d{4}-\d{2}-\d{2}$/.test(event.window.end) ||
            event.window.start > event.window.end) {
          throw new Error("پنجره زمانی رویداد معتبر نیست: " + escapeHtml(event.id));
        }
      }
    });
    return true;
  }

  function saveLocal(object) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(object));
    } catch (error) {
      throw new Error("ذخیره محلی در این مرورگر در دسترس نیست.");
    }
  }

  function downloadFile(name, content) {
    var blob = new Blob([content], { type: "application/json;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = name;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  function hasLocalDraft() {
    try {
      return Boolean(localStorage.getItem(storageKey));
    } catch (error) {
      return false;
    }
  }

  function refreshAll() {
    renderCalendar();
    renderEvents();
    document.getElementById("dataStatus").textContent =
      "داده نسخه " + data.schema_version +
      (hasLocalDraft() ? " · پیش‌نویس محلی فعال" : " · منبع canonical");
  }

  async function init() {
    try {
      var response = await fetch("./calendar.json", { cache: "no-store" });
      if (!response.ok) throw new Error("calendar.json دریافت نشد");
      data = await response.json();
      validateImported(data);

      try {
        var localDraft = localStorage.getItem(storageKey);
        if (localDraft) {
          var parsed = JSON.parse(localDraft);
          validateImported(parsed);
          data = parsed;
          document.getElementById("importStatus").textContent =
            "وضعیت: پیش‌نویس محلی بازیابی شد.";
        }
      } catch (error) {
        document.getElementById("importStatus").textContent =
          "وضعیت: ذخیره محلی در این مرورگر در دسترس نیست؛ تقویم اصلی همچنان قابل مشاهده است.";
      }

      var now = jalaliParts(new Date());
      viewYear = now.year;
      viewMonth = now.month;
      document.getElementById("todayLabel").textContent =
        "امروز: " + toPersianDigits(now.day) + " " +
        monthNames[now.month - 1] + " " + toPersianDigits(now.year);

      document.getElementById("prevMonth").addEventListener("click", function () { moveMonth(-1); });
      document.getElementById("nextMonth").addEventListener("click", function () { moveMonth(1); });
      document.getElementById("downloadCanonical").addEventListener("click", async function () {
        var response = await fetch("./calendar.json", { cache: "no-store" });
        var text = await response.text();
        downloadFile("sace-calendar.json", text);
      });
      document.getElementById("exportJson").addEventListener("click", function () {
        downloadFile("sace-calendar-draft.json", JSON.stringify(data, null, 2));
      });
      document.getElementById("importJson").addEventListener("change", async function (event) {
        var file = event.target.files[0];
        if (!file) return;
        try {
          var imported = JSON.parse(await file.text());
          validateImported(imported);
          data = imported;
          saveLocal(imported);
          document.getElementById("importStatus").textContent =
            "وضعیت: پیش‌نویس معتبر وارد و فقط محلی ذخیره شد.";
          refreshAll();
        } catch (error) {
          document.getElementById("importStatus").textContent = "خطا: " + escapeHtml(error.message);
        }
      });
      refreshAll();
    } catch (error) {
      document.getElementById("calendarGrid").textContent =
        "خطا در خواندن تقویم: " + error.message;
      document.getElementById("dataStatus").textContent = "خطا در بارگذاری";
    }
  }

  function moveMonth(delta) {
    viewMonth += delta;
    if (viewMonth < 1) { viewMonth = 12; viewYear -= 1; }
    if (viewMonth > 12) { viewMonth = 1; viewYear += 1; }
    renderCalendar();
  }

  if (typeof Intl === "undefined" ||
      !Intl.DateTimeFormat.prototype.formatToParts) {
    document.getElementById("calendarGrid").textContent =
      "برای تقویم شمسی پویا، مرورگر به‌روز لازم است.";
  } else {
    init();
  }
}());
