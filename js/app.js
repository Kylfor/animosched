(function (global) {
  "use strict";

  var ns = global.DLSUScheduler;
  var C = ns.Constants;
  var S = ns.Scheduler;

  var STORAGE_KEY = "dlsu_sched_classes_v1";
  var THEME_STORAGE_KEY = "dlsu_sched_theme_v1";

  var state = {
    classes: [],
    editingId: null,
    formType: "normal",
    selectedDays: ["M", "H"],
    dayModalities: { M: "F2F", H: "F2F" },
    dayRooms: { M: "", H: "" },
    selectedColorIndex: 0,
    unitsManuallyEdited: false
  };

  // DOM References
  var dom = {};

  function cacheDom() {
    dom.form = document.getElementById("class-form");
    dom.formHeading = document.getElementById("form-heading");
    dom.editBadge = document.getElementById("edit-mode-badge");
    dom.inputCode = document.getElementById("input-code");
    dom.inputSection = document.getElementById("input-section");
    dom.inputProf = document.getElementById("input-prof");
    dom.inputUnits = document.getElementById("input-units");
    dom.typeSelector = document.getElementById("type-selector");
    dom.timePresetWrap = document.getElementById("time-preset-wrap");
    dom.selectTimeSlot = document.getElementById("select-time-slot");
    dom.timeCustomWrap = document.getElementById("time-custom-wrap");
    dom.selectCustomStart = document.getElementById("select-custom-start");
    dom.selectCustomEnd = document.getElementById("select-custom-end");
    dom.dayToggles = document.getElementById("day-toggles");
    dom.modalityPerDay = document.getElementById("modality-per-day");
    dom.colorPicker = document.getElementById("color-picker");
    dom.formError = document.getElementById("form-error");
    dom.btnSubmit = document.getElementById("btn-submit");
    dom.btnCancelEdit = document.getElementById("btn-cancel-edit");

    dom.classList = document.getElementById("class-list");
    dom.listCountSub = document.getElementById("list-count-sub");
    dom.btnSelectAll = document.getElementById("btn-select-all");
    dom.btnSelectNone = document.getElementById("btn-select-none");
    dom.btnClearAll = document.getElementById("btn-clear-all");

    dom.statUnits = document.getElementById("stat-units");
    dom.statActiveCount = document.getElementById("stat-active-count");
    dom.statConflictCard = document.getElementById("stat-conflict-card");
    dom.statConflicts = document.getElementById("stat-conflicts");
    dom.statConflictSub = document.getElementById("stat-conflict-sub");
    dom.statHours = document.getElementById("stat-hours");
    dom.statSessions = document.getElementById("stat-sessions");
    dom.statCampusDays = document.getElementById("stat-campus-days");
    dom.statModalities = document.getElementById("stat-modalities");
    dom.statSpan = document.getElementById("stat-span");

    dom.conflictBanner = document.getElementById("conflict-banner");
    dom.conflictBannerTitle = document.getElementById("conflict-banner-title");
    dom.conflictBannerList = document.getElementById("conflict-banner-list");

    dom.timeAxis = document.getElementById("time-axis");
    dom.dayColumns = document.getElementById("day-columns");

    dom.summaryTbody = document.getElementById("summary-tbody");
    dom.summaryTfoot = document.getElementById("summary-tfoot");

    dom.btnThemeToggle = document.getElementById("btn-theme-toggle");
    dom.btnLoadSample = document.getElementById("btn-load-sample");
    dom.btnExport = document.getElementById("btn-export");
    dom.btnImport = document.getElementById("btn-import");
    dom.importFileInput = document.getElementById("import-file-input");
    dom.btnPrint = document.getElementById("btn-print");
  }

  function createEl(tag, className, textContent) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    if (textContent !== undefined && textContent !== null) {
      el.textContent = textContent;
    }
    return el;
  }

  function generateId() {
    return "cls-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7);
  }

  function loadFromStorage() {
    try {
      var raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(isValidClassRecord);
    } catch (e) {
      return [];
    }
  }

  function saveToStorage() {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.classes));
    } catch (e) {
      // Ignore storage quota errors
    }
  }

  function isValidClassRecord(item) {
    return (
      item &&
      typeof item.id === "string" &&
      typeof item.code === "string" &&
      Array.isArray(item.days) &&
      typeof item.startMin === "number" &&
      typeof item.endMin === "number" &&
      item.startMin >= C.MIN_TIME &&
      item.endMin <= C.MAX_TIME &&
      item.endMin > item.startMin
    );
  }

  function isRoomModality(mod) {
    return mod === "F2F" || mod === "Hybrid";
  }

  function getDayRoom(cls, day) {
    var mod = (cls.modalities && cls.modalities[day]) || "F2F";
    if (!isRoomModality(mod)) {
      return "";
    }
    if (cls.rooms && typeof cls.rooms[day] === "string" && cls.rooms[day].trim()) {
      return cls.rooms[day].trim();
    }
    return (cls.room && cls.room.trim()) || "TBA";
  }

  function formatClassRoomsSummary(cls) {
    var roomEntries = [];
    var nonRoomMods = [];

    cls.days.forEach(function (d) {
      var mod = (cls.modalities && cls.modalities[d]) || "F2F";
      if (isRoomModality(mod)) {
        roomEntries.push({ day: d, room: getDayRoom(cls, d) });
      } else if (nonRoomMods.indexOf(mod) === -1) {
        nonRoomMods.push(mod);
      }
    });

    if (!roomEntries.length) {
      return nonRoomMods.length ? nonRoomMods.join(" / ") : "Online";
    }

    var uniqueRooms = [];
    roomEntries.forEach(function (entry) {
      if (uniqueRooms.indexOf(entry.room) === -1) {
        uniqueRooms.push(entry.room);
      }
    });

    if (uniqueRooms.length === 1) {
      return uniqueRooms[0];
    }

    return roomEntries
      .map(function (entry) {
        return entry.day + ": " + entry.room;
      })
      .join(", ");
  }

  /* ------------------------------------------------------------------
   * Form Controls & Dynamic Time / Modality Selectors
   * ------------------------------------------------------------------ */

  function renderColorPicker() {
    dom.colorPicker.innerHTML = "";
    C.COLORS.forEach(function (c, idx) {
      var btn = createEl("button", "color-swatch" + (idx === state.selectedColorIndex ? " active" : ""));
      btn.type = "button";
      btn.style.backgroundColor = c.accent;
      btn.setAttribute("aria-label", "Color " + c.id);
      btn.setAttribute("aria-checked", idx === state.selectedColorIndex ? "true" : "false");
      btn.addEventListener("click", function () {
        state.selectedColorIndex = idx;
        renderColorPicker();
      });
      dom.colorPicker.appendChild(btn);
    });
  }

  function populateTimeOptions(selectedStart, selectedEnd) {
    var type = state.formType;

    if (type === "custom") {
      dom.timePresetWrap.hidden = true;
      dom.timeCustomWrap.hidden = false;

      dom.selectCustomStart.innerHTML = "";
      dom.selectCustomEnd.innerHTML = "";

      C.CUSTOM_TIME_TICKS.forEach(function (tick) {
        if (tick < C.MAX_TIME) {
          var optS = createEl("option", "", C.formatMins(tick));
          optS.value = String(tick);
          dom.selectCustomStart.appendChild(optS);
        }
        if (tick > C.MIN_TIME) {
          var optE = createEl("option", "", C.formatMins(tick));
          optE.value = String(tick);
          dom.selectCustomEnd.appendChild(optE);
        }
      });

      var startVal = typeof selectedStart === "number" ? selectedStart : 450;
      var endVal = typeof selectedEnd === "number" ? selectedEnd : Math.min(C.MAX_TIME, startVal + 90);
      dom.selectCustomStart.value = String(startVal);
      dom.selectCustomEnd.value = String(endVal);
      return;
    }

    dom.timePresetWrap.hidden = false;
    dom.timeCustomWrap.hidden = true;
    dom.selectTimeSlot.innerHTML = "";

    var slots = type === "special" ? C.SPECIAL_1H_SLOTS : C.TIME_SLOTS[type] || C.TIME_SLOTS.normal;

    slots.forEach(function (slot) {
      var opt = createEl("option", "", C.formatRange(slot.start, slot.end));
      opt.value = slot.start + "-" + slot.end;
      dom.selectTimeSlot.appendChild(opt);
    });

    if (typeof selectedStart === "number" && typeof selectedEnd === "number") {
      var targetVal = selectedStart + "-" + selectedEnd;
      var exists = slots.some(function (s) {
        return s.start + "-" + s.end === targetVal;
      });
      if (exists) {
        dom.selectTimeSlot.value = targetVal;
      }
    }
  }

  function renderDayButtons() {
    var btns = dom.dayToggles.querySelectorAll(".day-btn");
    btns.forEach(function (btn) {
      var day = btn.getAttribute("data-day");
      var active = state.selectedDays.indexOf(day) !== -1;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  function renderModalityPerDay() {
    dom.modalityPerDay.innerHTML = "";
    var sorted = S.sortDays(state.selectedDays);
    state.selectedDays = sorted;

    if (!sorted.length) {
      dom.modalityPerDay.appendChild(
        createEl("div", "modality-empty", "Select at least one class day above.")
      );
      return;
    }

    sorted.forEach(function (day) {
      if (!state.dayModalities[day]) {
        state.dayModalities[day] = "F2F";
      }
      var currentMod = state.dayModalities[day];
      var dayInfo = C.DAY_MAP[day];

      var row = createEl("div", "modality-row");
      var topRow = createEl("div", "modality-row-top");
      var tag = createEl("span", "modality-day-tag", dayInfo.short + " (" + day + ")");
      topRow.appendChild(tag);

      var pills = createEl("div", "modality-pills");
      C.MODALITIES.forEach(function (mod) {
        var btn = createEl(
          "button",
          "mod-choice" + (currentMod === mod.id ? " active" : ""),
          mod.label
        );
        btn.type = "button";
        btn.setAttribute("data-day", day);
        btn.setAttribute("data-mod", mod.id);
        btn.addEventListener("click", function () {
          state.dayModalities[day] = mod.id;
          renderModalityPerDay();
        });
        pills.appendChild(btn);
      });

      topRow.appendChild(pills);
      row.appendChild(topRow);

      if (isRoomModality(currentMod)) {
        var roomRow = createEl("div", "modality-room-row");
        var roomLbl = createEl("label", "modality-room-label", "Room (" + day + ")");
        var roomInputId = "input-room-" + day;
        roomLbl.setAttribute("for", roomInputId);

        var roomInput = createEl("input", "day-room-input");
        roomInput.type = "text";
        roomInput.id = roomInputId;
        roomInput.placeholder = "e.g. G304";
        roomInput.maxLength = 24;
        roomInput.autocomplete = "off";
        roomInput.value = state.dayRooms[day] || "";
        roomInput.addEventListener("input", function () {
          state.dayRooms[day] = roomInput.value;
        });

        roomRow.appendChild(roomLbl);
        roomRow.appendChild(roomInput);
        row.appendChild(roomRow);
      }

      dom.modalityPerDay.appendChild(row);
    });
  }

  function setFormType(type, preserveUnits) {
    state.formType = type;
    var segs = dom.typeSelector.querySelectorAll(".seg-btn");
    segs.forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-type") === type);
    });

    if (!preserveUnits && !state.unitsManuallyEdited) {
      var defUnits = C.CLASS_TYPES[type] ? C.CLASS_TYPES[type].defaultUnits : 3;
      dom.inputUnits.value = String(defUnits);
    }

    populateTimeOptions();
  }

  function showFormError(msg) {
    if (!msg) {
      dom.formError.hidden = true;
      dom.formError.textContent = "";
    } else {
      dom.formError.hidden = false;
      dom.formError.textContent = msg;
    }
  }

  function resetForm() {
    state.editingId = null;
    state.unitsManuallyEdited = false;
    dom.form.reset();
    dom.formHeading.textContent = "Add Class";
    dom.editBadge.hidden = true;
    dom.btnSubmit.textContent = "Add Class to List";
    dom.btnCancelEdit.hidden = true;
    showFormError("");

    state.selectedDays = ["M", "H"];
    state.dayModalities = { M: "F2F", H: "F2F" };
    state.dayRooms = { M: "", H: "" };
    state.selectedColorIndex = state.classes.length % C.COLORS.length;

    setFormType("normal", false);
    dom.inputUnits.value = "3";
    renderDayButtons();
    renderModalityPerDay();
    renderColorPicker();
  }

  function startEditClass(cls) {
    state.editingId = cls.id;
    state.unitsManuallyEdited = true;
    showFormError("");

    dom.formHeading.textContent = "Edit " + cls.code;
    dom.editBadge.hidden = false;
    dom.btnSubmit.textContent = "Save Changes";
    dom.btnCancelEdit.hidden = false;

    dom.inputCode.value = cls.code || "";
    dom.inputSection.value = cls.section || "";
    dom.inputProf.value = cls.professor || "";
    dom.inputUnits.value = String(cls.units);

    state.selectedDays = cls.days.slice();
    state.dayModalities = Object.assign({}, cls.modalities);
    state.dayRooms = {};
    state.selectedDays.forEach(function (d) {
      var mod = state.dayModalities[d] || "F2F";
      if (isRoomModality(mod)) {
        var existingRoom =
          (cls.rooms && typeof cls.rooms[d] === "string" && cls.rooms[d]) || cls.room || "";
        state.dayRooms[d] = existingRoom === "TBA" ? "" : existingRoom;
      } else {
        state.dayRooms[d] = "";
      }
    });

    var colorIdx = C.COLORS.findIndex(function (c) {
      return c.id === (cls.color && cls.color.id);
    });
    state.selectedColorIndex = colorIdx >= 0 ? colorIdx : 0;

    setFormType(cls.type || "normal", true);
    populateTimeOptions(cls.startMin, cls.endMin);
    renderDayButtons();
    renderModalityPerDay();
    renderColorPicker();

    dom.inputCode.focus();
  }

  function parseSelectedTime() {
    if (state.formType === "custom") {
      var s = parseInt(dom.selectCustomStart.value, 10);
      var e = parseInt(dom.selectCustomEnd.value, 10);
      return { startMin: s, endMin: e };
    }
    var parts = (dom.selectTimeSlot.value || "").split("-");
    return {
      startMin: parseInt(parts[0], 10),
      endMin: parseInt(parts[1], 10)
    };
  }

  function handleFormSubmit(ev) {
    ev.preventDefault();
    showFormError("");

    var code = (dom.inputCode.value || "").trim().toUpperCase();
    if (!code) {
      showFormError("Please enter a Course Code (e.g., CCPROG1).");
      dom.inputCode.focus();
      return;
    }

    var units = parseFloat(dom.inputUnits.value);
    if (isNaN(units) || units < 0 || units > 12) {
      showFormError("Units must be between 0 and 12.");
      dom.inputUnits.focus();
      return;
    }

    if (!state.selectedDays.length) {
      showFormError("Please select at least one Class Day.");
      return;
    }

    var time = parseSelectedTime();
    if (
      isNaN(time.startMin) ||
      isNaN(time.endMin) ||
      time.startMin < C.MIN_TIME ||
      time.endMin > C.MAX_TIME ||
      time.endMin <= time.startMin
    ) {
      showFormError("End time must be after start time (within 7:30 AM – 9:15 PM).");
      return;
    }

    var days = S.sortDays(state.selectedDays);
    var modalities = {};
    var rooms = {};
    days.forEach(function (d) {
      var mod = state.dayModalities[d] || "F2F";
      modalities[d] = mod;
      if (isRoomModality(mod)) {
        rooms[d] = (state.dayRooms[d] || "").trim() || "TBA";
      }
    });

    var color = C.COLORS[state.selectedColorIndex] || C.COLORS[0];

    var record = {
      id: state.editingId || generateId(),
      code: code,
      section: (dom.inputSection.value || "").trim().toUpperCase(),
      professor: (dom.inputProf.value || "").trim() || "TBA",
      room: "",
      type: state.formType,
      units: units,
      days: days,
      modalities: modalities,
      rooms: rooms,
      startMin: time.startMin,
      endMin: time.endMin,
      color: color,
      included: true
    };
    record.room = formatClassRoomsSummary(record);

    if (state.editingId) {
      var idx = state.classes.findIndex(function (c) {
        return c.id === state.editingId;
      });
      if (idx !== -1) {
        record.included = state.classes[idx].included !== false;
        state.classes[idx] = record;
      }
    } else {
      state.classes.push(record);
    }

    saveToStorage();
    resetForm();
    renderAll();
  }

  /* ------------------------------------------------------------------
   * Rendering: Stats, Class List, Conflict Banner, Visualizer, Summary
   * ------------------------------------------------------------------ */

  function renderStats(stats) {
    dom.statUnits.textContent = String(stats.totalUnits);
    dom.statActiveCount.textContent =
      stats.activeCount + (stats.activeCount === 1 ? " active class" : " active classes");

    dom.statConflicts.textContent = String(stats.conflictCount);
    dom.statConflictCard.classList.toggle("has-conflict", stats.conflictCount > 0);
    dom.statConflictCard.classList.toggle("is-ok", stats.conflictCount === 0);
    dom.statConflictSub.textContent =
      stats.conflictCount === 0
        ? "No overlaps"
        : stats.conflictCount + (stats.conflictCount === 1 ? " overlap detected" : " overlaps detected");

    dom.statHours.textContent = stats.weeklyHours + "h";
    dom.statSessions.textContent =
      stats.totalSessions + (stats.totalSessions === 1 ? " session / wk" : " sessions / wk");

    dom.statCampusDays.textContent = stats.campusDays.length ? stats.campusDays.join(", ") : "None";

    dom.statModalities.innerHTML = "";
    C.MODALITIES.forEach(function (mod) {
      var count = stats.modalityCounts[mod.id] || 0;
      var pill = createEl("span", "mod-pill " + mod.className, count + " " + mod.label);
      dom.statModalities.appendChild(pill);
    });

    if (stats.earliestMin !== null && stats.latestMin !== null) {
      dom.statSpan.textContent = C.formatRange(stats.earliestMin, stats.latestMin);
    } else {
      dom.statSpan.textContent = "—";
    }
  }

  function renderConflictBanner(stats) {
    if (!stats.conflicts.length) {
      dom.conflictBanner.hidden = true;
      dom.conflictBannerList.innerHTML = "";
      return;
    }

    dom.conflictBanner.hidden = false;
    dom.conflictBannerTitle.textContent =
      stats.conflicts.length === 1
        ? "1 Schedule Conflict Detected"
        : stats.conflicts.length + " Schedule Conflicts Detected";

    dom.conflictBannerList.innerHTML = "";
    stats.conflicts.forEach(function (cf) {
      var dayName = C.DAY_MAP[cf.day] ? C.DAY_MAP[cf.day].short : cf.day;
      var labelA = cf.classA.code + (cf.classA.section ? " " + cf.classA.section : "");
      var labelB = cf.classB.code + (cf.classB.section ? " " + cf.classB.section : "");
      var text =
        dayName +
        " (" +
        cf.day +
        "): " +
        labelA +
        " overlaps with " +
        labelB +
        " (" +
        C.formatRange(cf.overlapStart, cf.overlapEnd) +
        ")";
      dom.conflictBannerList.appendChild(createEl("li", "", text));
    });
  }

  function renderClassList(stats) {
    dom.listCountSub.textContent =
      stats.activeCount + " / " + stats.totalCount + " included in schedule";

    dom.classList.innerHTML = "";
    if (!state.classes.length) {
      dom.classList.appendChild(
        createEl(
          "div",
          "empty-state",
          "No classes added yet. Use the form above or click Load Sample."
        )
      );
      return;
    }

    state.classes.forEach(function (cls) {
      var isIncluded = cls.included !== false;
      var isConflicting = isIncluded && !!stats.conflictingClassIds[cls.id];
      var color = cls.color || C.COLORS[0];

      var card = createEl(
        "div",
        "class-item" +
          (!isIncluded ? " is-excluded" : "") +
          (isConflicting ? " has-conflict" : "")
      );
      card.style.setProperty("--item-color", color.accent);

      // Checkbox
      var check = createEl("input", "class-check");
      check.type = "checkbox";
      check.checked = isIncluded;
      check.setAttribute("aria-label", "Include " + cls.code + " in final schedule");
      check.addEventListener("change", function () {
        cls.included = check.checked;
        saveToStorage();
        renderAll();
      });
      card.appendChild(check);

      // Body
      var body = createEl("div", "class-item-body");
      var top = createEl("div", "class-item-top");
      top.appendChild(createEl("span", "class-code", cls.code));
      if (cls.section) {
        top.appendChild(createEl("span", "class-section", cls.section));
      }
      var typeLabel = C.CLASS_TYPES[cls.type] ? C.CLASS_TYPES[cls.type].short : "Class";
      top.appendChild(createEl("span", "mini-badge", typeLabel));
      top.appendChild(
        createEl("span", "mini-badge mini-badge-units", cls.units + (cls.units === 1 ? " u" : " u"))
      );
      if (isConflicting) {
        top.appendChild(createEl("span", "mini-badge mini-badge-conflict", "CONFLICT"));
      }
      body.appendChild(top);

      var meta = createEl("div", "class-meta");
      meta.appendChild(createEl("div", "", C.formatRange(cls.startMin, cls.endMin)));
      meta.appendChild(createEl("div", "", cls.professor + " • " + formatClassRoomsSummary(cls)));
      body.appendChild(meta);

      var dayChips = createEl("div", "class-day-chips");
      cls.days.forEach(function (d) {
        var mod = (cls.modalities && cls.modalities[d]) || "F2F";
        var modClass = C.MODALITY_MAP[mod] ? C.MODALITY_MAP[mod].className : "mod-f2f";
        var dayRoom = getDayRoom(cls, d);
        var chipText = dayRoom && dayRoom !== "TBA" ? d + ": " + mod + " (" + dayRoom + ")" : d + ": " + mod;
        dayChips.appendChild(createEl("span", "day-mod-chip " + modClass, chipText));
      });
      body.appendChild(dayChips);
      card.appendChild(body);

      // Actions
      var actions = createEl("div", "class-item-actions");
      var btnEdit = createEl("button", "icon-btn", "Edit");
      btnEdit.type = "button";
      btnEdit.addEventListener("click", function () {
        startEditClass(cls);
      });

      var btnDel = createEl("button", "icon-btn icon-btn-del", "Del");
      btnDel.type = "button";
      btnDel.addEventListener("click", function () {
        state.classes = state.classes.filter(function (c) {
          return c.id !== cls.id;
        });
        if (state.editingId === cls.id) {
          resetForm();
        }
        saveToStorage();
        renderAll();
      });

      actions.appendChild(btnEdit);
      actions.appendChild(btnDel);
      card.appendChild(actions);

      dom.classList.appendChild(card);
    });
  }

  function buildTimeAxisOnce() {
    dom.timeAxis.innerHTML = "";
    C.GRID_TICKS.forEach(function (tick, idx) {
      var pct = ((tick.mins - C.MIN_TIME) / C.TOTAL_MINS) * 100;
      var cls = "time-tick-label";
      if (idx === 0) cls += " is-start";
      if (idx === C.GRID_TICKS.length - 1) cls += " is-end";

      // Show labels on class start times + final 9:15 PM boundary so axis stays clean
      if (!tick.isBreak || tick.mins === C.MAX_TIME) {
        var lbl = createEl("div", cls, C.formatMins(tick.mins));
        lbl.style.top = pct + "%";
        dom.timeAxis.appendChild(lbl);
      }
    });
  }

  function renderTimetable(stats) {
    var activeClasses = state.classes.filter(function (c) {
      return c.included !== false;
    });

    var dayCols = dom.dayColumns.querySelectorAll(".day-col");
    dayCols.forEach(function (colEl) {
      var day = colEl.getAttribute("data-day");
      colEl.innerHTML = "";

      // Clean horizontal grid lines at class start boundaries
      C.GRID_TICKS.forEach(function (tick) {
        if (tick.mins === C.MIN_TIME || tick.mins === C.MAX_TIME || tick.isBreak) return;
        var line = createEl("div", "grid-line");
        line.style.top = ((tick.mins - C.MIN_TIME) / C.TOTAL_MINS) * 100 + "%";
        colEl.appendChild(line);
      });

      var dayBlocks = activeClasses
        .filter(function (cls) {
          return cls.days.indexOf(day) !== -1;
        })
        .map(function (cls) {
          return {
            cls: cls,
            startMin: cls.startMin,
            endMin: cls.endMin
          };
        });

      var laidOut = S.computeDayLayout(dayBlocks);

      laidOut.forEach(function (item) {
        var cls = item.cls;
        var baseColor = cls.color || C.COLORS[0];
        var paletteMatch = C.COLORS.find(function (c) {
          return c.id === baseColor.id;
        });
        var color = paletteMatch || baseColor;
        var isConflict = !!stats.conflictingBlockKeys[day + "::" + cls.id];
        var duration = item.endMin - item.startMin;

        var topPct = ((item.startMin - C.MIN_TIME) / C.TOTAL_MINS) * 100;
        var heightPct = (duration / C.TOTAL_MINS) * 100;
        var widthPct = 100 / item.colCount;
        var leftPct = item.colIndex * widthPct;

        var block = createEl(
          "div",
          "schedule-block" +
            (isConflict ? " is-conflict" : "") +
            (duration <= 65 ? " is-compact" : "")
        );

        block.style.top = topPct + "%";
        block.style.height = heightPct + "%";
        block.style.setProperty("--block-height", heightPct + "%");
        block.style.left = "calc(" + leftPct + "% + 3px)";
        block.style.width = "calc(" + widthPct + "% - 6px)";
        block.style.setProperty("--block-accent", color.accent);
        block.style.setProperty("--block-bg", color.bg);
        block.style.setProperty("--block-dark-bg", color.darkBg || "#112822");

        var mod = (cls.modalities && cls.modalities[day]) || "F2F";
        var modClass = C.MODALITY_MAP[mod] ? C.MODALITY_MAP[mod].className : "mod-f2f";
        var dayRoom = getDayRoom(cls, day);
        var roomPart = dayRoom ? "Rm " + dayRoom : mod;

        var titleText =
          cls.code +
          (cls.section ? " " + cls.section : "") +
          " (" +
          mod +
          ")\n" +
          C.formatRange(cls.startMin, cls.endMin) +
          "\n" +
          cls.professor +
          " • " +
          roomPart +
          (isConflict ? "\n⚠ SCHEDULE CONFLICT" : "");
        block.title = titleText;

        var head = createEl("div", "block-head");
        var titleGroup = createEl("div", "block-title-group");
        titleGroup.appendChild(createEl("span", "block-code", cls.code));
        if (cls.section) {
          titleGroup.appendChild(createEl("span", "block-section", cls.section));
        }
        head.appendChild(titleGroup);
        head.appendChild(createEl("span", "block-mod-tag " + modClass, mod));
        block.appendChild(head);

        block.appendChild(
          createEl("div", "block-time", C.formatRangeCompact(cls.startMin, cls.endMin))
        );

        var details = createEl("div", "block-details");
        if (dayRoom) {
          details.appendChild(createEl("div", "block-room", "Rm " + dayRoom));
        }
        details.appendChild(createEl("div", "block-prof", cls.professor));
        block.appendChild(details);

        if (isConflict) {
          block.appendChild(createEl("div", "block-conflict-tag", "⚠ Conflict"));
        }

        block.addEventListener("click", function () {
          startEditClass(cls);
        });

        colEl.appendChild(block);
      });
    });
  }

  function renderSummaryTable(stats) {
    var activeClasses = state.classes.filter(function (c) {
      return c.included !== false;
    });

    dom.summaryTbody.innerHTML = "";
    dom.summaryTfoot.innerHTML = "";

    if (!activeClasses.length) {
      var tr = createEl("tr");
      var td = createEl(
        "td",
        "summary-empty",
        "No classes checked. Check classes in the Added Classes list to include them in your final schedule."
      );
      td.colSpan = 7;
      tr.appendChild(td);
      dom.summaryTbody.appendChild(tr);
      return;
    }

    activeClasses.forEach(function (cls) {
      var tr = createEl("tr");

      var tdCourse = createEl("td");
      tdCourse.appendChild(createEl("strong", "", cls.code));
      if (cls.section) {
        tdCourse.appendChild(document.createTextNode(" " + cls.section));
      }
      if (stats.conflictingClassIds[cls.id]) {
        var cBadge = createEl("span", "mini-badge mini-badge-conflict", "CONFLICT");
        cBadge.style.marginLeft = "6px";
        tdCourse.appendChild(cBadge);
      }
      tr.appendChild(tdCourse);

      var typeLabel = C.CLASS_TYPES[cls.type] ? C.CLASS_TYPES[cls.type].short : "Class";
      tr.appendChild(createEl("td", "", typeLabel));

      var tdDays = createEl("td");
      var chips = createEl("div", "class-day-chips");
      cls.days.forEach(function (d) {
        var mod = (cls.modalities && cls.modalities[d]) || "F2F";
        var modClass = C.MODALITY_MAP[mod] ? C.MODALITY_MAP[mod].className : "mod-f2f";
        var dayRoom = getDayRoom(cls, d);
        var chipText = dayRoom && dayRoom !== "TBA" ? d + ": " + mod + " (" + dayRoom + ")" : d + ": " + mod;
        chips.appendChild(createEl("span", "day-mod-chip " + modClass, chipText));
      });
      tdDays.appendChild(chips);
      tr.appendChild(tdDays);

      tr.appendChild(createEl("td", "", C.formatRange(cls.startMin, cls.endMin)));
      tr.appendChild(createEl("td", "", formatClassRoomsSummary(cls)));
      tr.appendChild(createEl("td", "", cls.professor));
      tr.appendChild(createEl("td", "num-col", String(cls.units)));

      dom.summaryTbody.appendChild(tr);
    });

    var footTr = createEl("tr");
    var footLabel = createEl(
      "td",
      "",
      "Total Final Load (" +
        stats.activeCount +
        " classes • " +
        stats.weeklyHours +
        " hrs/wk)"
    );
    footLabel.colSpan = 6;
    footTr.appendChild(footLabel);
    footTr.appendChild(createEl("td", "num-col", String(stats.totalUnits)));
    dom.summaryTfoot.appendChild(footTr);
  }

  function renderAll() {
    var stats = S.computeStats(state.classes);
    renderStats(stats);
    renderConflictBanner(stats);
    renderClassList(stats);
    renderTimetable(stats);
    renderSummaryTable(stats);
  }

  /* ------------------------------------------------------------------
   * Event Wiring
   * ------------------------------------------------------------------ */

  function wireEvents() {
    // Type tabs
    dom.typeSelector.addEventListener("click", function (ev) {
      var btn = ev.target.closest(".seg-btn");
      if (!btn) return;
      setFormType(btn.getAttribute("data-type"), false);
    });

    // Track manual units edits
    dom.inputUnits.addEventListener("input", function () {
      state.unitsManuallyEdited = true;
    });

    // Quick unit buttons
    document.querySelectorAll(".unit-quick").forEach(function (btn) {
      btn.addEventListener("click", function () {
        dom.inputUnits.value = btn.getAttribute("data-units");
        state.unitsManuallyEdited = true;
      });
    });

    // Custom start time auto-adjusts end time if needed
    dom.selectCustomStart.addEventListener("change", function () {
      var s = parseInt(dom.selectCustomStart.value, 10);
      var e = parseInt(dom.selectCustomEnd.value, 10);
      if (e <= s) {
        dom.selectCustomEnd.value = String(Math.min(C.MAX_TIME, s + 60));
      }
    });

    // Day toggle buttons
    dom.dayToggles.addEventListener("click", function (ev) {
      var btn = ev.target.closest(".day-btn");
      if (!btn) return;
      var day = btn.getAttribute("data-day");
      var idx = state.selectedDays.indexOf(day);
      if (idx === -1) {
        state.selectedDays.push(day);
        if (!state.dayModalities[day]) state.dayModalities[day] = "F2F";
      } else {
        state.selectedDays.splice(idx, 1);
      }
      state.selectedDays = S.sortDays(state.selectedDays);
      renderDayButtons();
      renderModalityPerDay();
    });

    // Quick day presets
    document.querySelectorAll(".day-preset").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var days = btn.getAttribute("data-days").split(",");
        state.selectedDays = S.sortDays(days);
        state.selectedDays.forEach(function (d) {
          if (!state.dayModalities[d]) state.dayModalities[d] = "F2F";
        });
        renderDayButtons();
        renderModalityPerDay();
      });
    });

    dom.form.addEventListener("submit", handleFormSubmit);
    dom.btnCancelEdit.addEventListener("click", resetForm);

    // Bulk list controls
    dom.btnSelectAll.addEventListener("click", function () {
      state.classes.forEach(function (c) {
        c.included = true;
      });
      saveToStorage();
      renderAll();
    });

    dom.btnSelectNone.addEventListener("click", function () {
      state.classes.forEach(function (c) {
        c.included = false;
      });
      saveToStorage();
      renderAll();
    });

    dom.btnClearAll.addEventListener("click", function () {
      if (!state.classes.length) return;
      state.classes = [];
      resetForm();
      saveToStorage();
      renderAll();
    });

    // Header actions
    dom.btnLoadSample.addEventListener("click", function () {
      state.classes = C.SAMPLE_CLASSES.map(function (c) {
        return JSON.parse(JSON.stringify(c));
      });
      resetForm();
      saveToStorage();
      renderAll();
    });

    dom.btnExport.addEventListener("click", function () {
      var payload = JSON.stringify(state.classes, null, 2);
      var blob = new Blob([payload], { type: "application/json" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "dlsu-schedule.json";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    });

    dom.btnImport.addEventListener("click", function () {
      dom.importFileInput.value = "";
      dom.importFileInput.click();
    });

    dom.importFileInput.addEventListener("change", function () {
      var file = dom.importFileInput.files && dom.importFileInput.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var data = JSON.parse(reader.result);
          if (!Array.isArray(data)) {
            showFormError("Invalid JSON file: expected an array of classes.");
            return;
          }
          var valid = data.filter(isValidClassRecord);
          state.classes = valid;
          resetForm();
          saveToStorage();
          renderAll();
        } catch (err) {
          showFormError("Could not parse imported JSON file.");
        }
      };
      reader.readAsText(file);
    });

    dom.btnPrint.addEventListener("click", function () {
      global.print();
    });

    if (dom.btnThemeToggle) {
      dom.btnThemeToggle.addEventListener("click", function () {
        var current = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
        applyTheme(current === "dark" ? "light" : "dark", true);
      });
    }
  }

  function applyTheme(theme, persist) {
    var resolved = theme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", resolved);
    if (dom.btnThemeToggle) {
      dom.btnThemeToggle.textContent = resolved === "dark" ? "Light Mode" : "Dark Mode";
      dom.btnThemeToggle.setAttribute("aria-pressed", resolved === "dark" ? "true" : "false");
    }
    if (persist) {
      try {
        global.localStorage.setItem(THEME_STORAGE_KEY, resolved);
      } catch (e) {
        // Ignore storage errors
      }
    }
  }

  function init() {
    cacheDom();
    var initialTheme = document.documentElement.getAttribute("data-theme") || "light";
    applyTheme(initialTheme, false);
    state.classes = loadFromStorage();
    buildTimeAxisOnce();
    resetForm();
    wireEvents();
    renderAll();
  }

  document.addEventListener("DOMContentLoaded", init);
})(window);
