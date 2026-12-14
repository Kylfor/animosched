(function (global) {
  "use strict";

  var ns = (global.DLSUScheduler = global.DLSUScheduler || {});

  var MIN_TIME = 450; // 7:30 AM
  var MAX_TIME = 1275; // 9:15 PM
  var TOTAL_MINS = MAX_TIME - MIN_TIME; // 825 minutes

  var DAYS = [
    { code: "M", short: "Mon", name: "Monday" },
    { code: "T", short: "Tue", name: "Tuesday" },
    { code: "W", short: "Wed", name: "Wednesday" },
    { code: "H", short: "Thu", name: "Thursday" },
    { code: "F", short: "Fri", name: "Friday" },
    { code: "S", short: "Sat", name: "Saturday" }
  ];

  var DAY_ORDER = DAYS.map(function (d) {
    return d.code;
  });

  var DAY_MAP = {};
  DAYS.forEach(function (d) {
    DAY_MAP[d.code] = d;
  });

  function formatMins(mins) {
    var h24 = Math.floor(mins / 60);
    var m = mins % 60;
    var suffix = h24 >= 12 ? "PM" : "AM";
    var h12 = h24 % 12;
    if (h12 === 0) h12 = 12;
    return h12 + ":" + (m < 10 ? "0" + m : m) + " " + suffix;
  }

  function formatMinsCompact(mins) {
    var h24 = Math.floor(mins / 60);
    var m = mins % 60;
    var suffix = h24 >= 12 ? "PM" : "AM";
    var h12 = h24 % 12;
    if (h12 === 0) h12 = 12;
    return h12 + ":" + (m < 10 ? "0" + m : m) + " " + suffix;
  }

  function formatRange(startMin, endMin) {
    return formatMinsCompact(startMin) + " – " + formatMinsCompact(endMin);
  }

  function formatMinsNoSuffix(mins) {
    var h24 = Math.floor(mins / 60);
    var m = mins % 60;
    var h12 = h24 % 12;
    if (h12 === 0) h12 = 12;
    return h12 + ":" + (m < 10 ? "0" + m : m);
  }

  function formatRangeCompact(startMin, endMin) {
    var sSuffix = startMin >= 720 ? "PM" : "AM";
    var eSuffix = endMin >= 720 ? "PM" : "AM";
    if (sSuffix === eSuffix) {
      return formatMinsNoSuffix(startMin) + " – " + formatMinsNoSuffix(endMin) + " " + eSuffix;
    }
    return formatMinsCompact(startMin) + " – " + formatMinsCompact(endMin);
  }

  // Exact DLSU class time presets
  var TIME_SLOTS = {
    normal: [
      { start: 450, end: 540 }, // 7:30 AM - 9:00 AM
      { start: 555, end: 645 }, // 9:15 AM - 10:45 AM
      { start: 660, end: 750 }, // 11:00 AM - 12:30 PM
      { start: 765, end: 855 }, // 12:45 PM - 2:15 PM
      { start: 870, end: 960 }, // 2:30 PM - 4:00 PM
      { start: 975, end: 1065 }, // 4:15 PM - 5:45 PM
      { start: 1080, end: 1170 }, // 6:00 PM - 7:30 PM
      { start: 1185, end: 1275 } // 7:45 PM - 9:15 PM
    ],
    lab: [
      { start: 450, end: 630 }, // 7:30 AM - 10:30 AM
      { start: 660, end: 840 }, // 11:00 AM - 2:00 PM (14:00)
      { start: 870, end: 1050 } // 2:30 PM - 5:30 PM (14:30 - 17:30)
    ],
    pe: [
      { start: 480, end: 600 }, // 8:00 AM - 10:00 AM
      { start: 600, end: 720 }, // 10:00 AM - 12:00 PM
      { start: 780, end: 900 }, // 1:00 PM - 3:00 PM
      { start: 930, end: 1050 }, // 3:30 PM - 5:30 PM
      { start: 1080, end: 1200 } // 6:00 PM - 8:00 PM
    ]
  };

  // Special 1-hour slots in 15-minute increments from 7:30 AM to 8:15 PM
  var SPECIAL_1H_SLOTS = [];
  for (var m = MIN_TIME; m <= MAX_TIME - 60; m += 15) {
    SPECIAL_1H_SLOTS.push({ start: m, end: m + 60 });
  }

  // All 15-minute ticks for custom start/end dropdowns
  var CUSTOM_TIME_TICKS = [];
  for (var t = MIN_TIME; t <= MAX_TIME; t += 15) {
    CUSTOM_TIME_TICKS.push(t);
  }

  // Normal block boundaries & break ticks for timetable grid lines
  var GRID_TICKS = [
    { mins: 450, isBreak: false }, // 7:30 AM
    { mins: 540, isBreak: true },  // 9:00 AM
    { mins: 555, isBreak: false }, // 9:15 AM
    { mins: 645, isBreak: true },  // 10:45 AM
    { mins: 660, isBreak: false }, // 11:00 AM
    { mins: 750, isBreak: true },  // 12:30 PM
    { mins: 765, isBreak: false }, // 12:45 PM
    { mins: 855, isBreak: true },  // 2:15 PM
    { mins: 870, isBreak: false }, // 2:30 PM
    { mins: 960, isBreak: true },  // 4:00 PM
    { mins: 975, isBreak: false }, // 4:15 PM
    { mins: 1065, isBreak: true }, // 5:45 PM
    { mins: 1080, isBreak: false }, // 6:00 PM
    { mins: 1170, isBreak: true }, // 7:30 PM
    { mins: 1185, isBreak: false }, // 7:45 PM
    { mins: 1275, isBreak: false } // 9:15 PM
  ];

  var CLASS_TYPES = {
    normal: { label: "Normal (1.5h)", short: "Normal", defaultUnits: 3 },
    lab: { label: "Lab (3h)", short: "Lab", defaultUnits: 1 },
    pe: { label: "PE (2h)", short: "PE", defaultUnits: 2 },
    special: { label: "Special (1h)", short: "Special 1h", defaultUnits: 1 },
    custom: { label: "Custom", short: "Custom", defaultUnits: 3 }
  };

  var MODALITIES = [
    { id: "F2F", label: "F2F", className: "mod-f2f" },
    { id: "Online", label: "Online", className: "mod-online" },
    { id: "Async", label: "Async", className: "mod-async" },
    { id: "Hybrid", label: "Hybrid", className: "mod-hybrid" }
  ];

  var MODALITY_MAP = {};
  MODALITIES.forEach(function (mod) {
    MODALITY_MAP[mod.id] = mod;
  });

  var COLORS = [
    { id: "emerald", accent: "#10b981", bg: "#ecfdf5", darkBg: "#112822" },
    { id: "sky", accent: "#0ea5e9", bg: "#f0f9ff", darkBg: "#112433" },
    { id: "indigo", accent: "#6366f1", bg: "#eef2ff", darkBg: "#1a1e36" },
    { id: "amber", accent: "#f59e0b", bg: "#fffbeb", darkBg: "#2b2111" },
    { id: "rose", accent: "#f43f5e", bg: "#fff1f2", darkBg: "#2e151d" },
    { id: "violet", accent: "#8b5cf6", bg: "#f5f3ff", darkBg: "#221936" },
    { id: "teal", accent: "#14b8a6", bg: "#f0fdfa", darkBg: "#102827" },
    { id: "orange", accent: "#f97316", bg: "#fff7ed", darkBg: "#2e1c12" }
  ];

  var SAMPLE_CLASSES = [
    {
      id: "sample-1",
      code: "CCPROG1",
      section: "S11",
      professor: "Dr. M. Santos",
      room: "G304",
      type: "normal",
      units: 3,
      days: ["M", "H"],
      modalities: { M: "F2F", H: "Online" },
      rooms: { M: "G304" },
      startMin: 555, // 9:15 AM
      endMin: 645,   // 10:45 AM
      color: COLORS[0],
      included: true
    },
    {
      id: "sample-2",
      code: "CCPROG1L",
      section: "S11",
      professor: "Engr. R. Lim",
      room: "GK302A",
      type: "lab",
      units: 1,
      days: ["W"],
      modalities: { W: "F2F" },
      rooms: { W: "GK302A" },
      startMin: 450, // 7:30 AM
      endMin: 630,   // 10:30 AM
      color: COLORS[6],
      included: true
    },
    {
      id: "sample-3",
      code: "GEMATMW",
      section: "Y14",
      professor: "Prof. E. Tan",
      room: "T: A1102, F: Y402",
      type: "normal",
      units: 3,
      days: ["T", "F"],
      modalities: { T: "F2F", F: "F2F" },
      rooms: { T: "A1102", F: "Y402" },
      startMin: 660, // 11:00 AM
      endMin: 750,   // 12:30 PM
      color: COLORS[1],
      included: true
    },
    {
      id: "sample-4",
      code: "GEDANCE",
      section: "X02",
      professor: "Coach A. Cruz",
      room: "Razon 9F",
      type: "pe",
      units: 2,
      days: ["F"],
      modalities: { F: "F2F" },
      rooms: { F: "Razon 9F" },
      startMin: 780, // 1:00 PM
      endMin: 900,   // 3:00 PM
      color: COLORS[3],
      included: true
    },
    {
      id: "sample-5",
      code: "LASARE1",
      section: "N03",
      professor: "Bro. J. Reyes",
      room: "LS209",
      type: "special",
      units: 1,
      days: ["S"],
      modalities: { S: "F2F" },
      rooms: { S: "LS209" },
      startMin: 600, // 10:00 AM
      endMin: 660,   // 11:00 AM
      color: COLORS[5],
      included: true
    },
    {
      id: "sample-6",
      code: "GEARTAP",
      section: "Z08 (Alt)",
      professor: "Prof. L. Garcia",
      room: "Y405",
      type: "normal",
      units: 3,
      days: ["M", "H"],
      modalities: { M: "Hybrid", H: "Async" },
      rooms: { M: "Y405" },
      startMin: 555, // 9:15 AM (conflicts with CCPROG1 if toggled on!)
      endMin: 645,
      color: COLORS[4],
      included: false
    }
  ];

  ns.Constants = {
    MIN_TIME: MIN_TIME,
    MAX_TIME: MAX_TIME,
    TOTAL_MINS: TOTAL_MINS,
    DAYS: DAYS,
    DAY_ORDER: DAY_ORDER,
    DAY_MAP: DAY_MAP,
    TIME_SLOTS: TIME_SLOTS,
    SPECIAL_1H_SLOTS: SPECIAL_1H_SLOTS,
    CUSTOM_TIME_TICKS: CUSTOM_TIME_TICKS,
    GRID_TICKS: GRID_TICKS,
    CLASS_TYPES: CLASS_TYPES,
    MODALITIES: MODALITIES,
    MODALITY_MAP: MODALITY_MAP,
    COLORS: COLORS,
    SAMPLE_CLASSES: SAMPLE_CLASSES,
    formatMins: formatMins,
    formatRange: formatRange,
    formatRangeCompact: formatRangeCompact
  };
})(window);
