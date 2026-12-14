(function (global) {
  "use strict";

  var ns = (global.DLSUScheduler = global.DLSUScheduler || {});
  var C = ns.Constants;

  function sortDays(days) {
    return days.slice().sort(function (a, b) {
      return C.DAY_ORDER.indexOf(a) - C.DAY_ORDER.indexOf(b);
    });
  }

  /**
   * Finds all overlapping pairs among included classes on each day.
   */
  function findConflicts(activeClasses) {
    var conflicts = [];
    var conflictingClassIds = {};
    var conflictingBlockKeys = {};

    C.DAY_ORDER.forEach(function (day) {
      var dayClasses = activeClasses.filter(function (cls) {
        return cls.days.indexOf(day) !== -1;
      });

      for (var i = 0; i < dayClasses.length; i++) {
        for (var j = i + 1; j < dayClasses.length; j++) {
          var a = dayClasses[i];
          var b = dayClasses[j];
          if (a.startMin < b.endMin && b.startMin < a.endMin) {
            conflicts.push({
              day: day,
              classA: a,
              classB: b,
              overlapStart: Math.max(a.startMin, b.startMin),
              overlapEnd: Math.min(a.endMin, b.endMin)
            });
            conflictingClassIds[a.id] = true;
            conflictingClassIds[b.id] = true;
            conflictingBlockKeys[day + "::" + a.id] = true;
            conflictingBlockKeys[day + "::" + b.id] = true;
          }
        }
      }
    });

    return {
      conflicts: conflicts,
      conflictingClassIds: conflictingClassIds,
      conflictingBlockKeys: conflictingBlockKeys
    };
  }

  /**
   * Computes side-by-side column coordinates for overlapping blocks in one day column.
   * Each item in dayBlocks must have { cls, startMin, endMin }.
   */
  function computeDayLayout(dayBlocks) {
    if (!dayBlocks.length) return [];

    var sorted = dayBlocks.slice().sort(function (a, b) {
      if (a.startMin !== b.startMin) return a.startMin - b.startMin;
      return b.endMin - a.endMin;
    });

    // Partition into connected overlap clusters
    var clusters = [];
    var currentCluster = [];
    var clusterEnd = -1;

    sorted.forEach(function (item) {
      if (!currentCluster.length || item.startMin < clusterEnd) {
        currentCluster.push(item);
        if (item.endMin > clusterEnd) clusterEnd = item.endMin;
      } else {
        clusters.push(currentCluster);
        currentCluster = [item];
        clusterEnd = item.endMin;
      }
    });
    if (currentCluster.length) {
      clusters.push(currentCluster);
    }

    var laidOut = [];

    clusters.forEach(function (cluster) {
      var colEnds = [];
      var placed = [];

      cluster.forEach(function (item) {
        var assignedCol = -1;
        for (var c = 0; c < colEnds.length; c++) {
          if (colEnds[c] <= item.startMin) {
            assignedCol = c;
            colEnds[c] = item.endMin;
            break;
          }
        }
        if (assignedCol === -1) {
          assignedCol = colEnds.length;
          colEnds.push(item.endMin);
        }
        placed.push({
          cls: item.cls,
          startMin: item.startMin,
          endMin: item.endMin,
          colIndex: assignedCol
        });
      });

      var totalCols = colEnds.length;
      placed.forEach(function (p) {
        p.colCount = totalCols;
        laidOut.push(p);
      });
    });

    return laidOut;
  }

  /**
   * Computes live statistics for the currently included (checked) classes.
   */
  function computeStats(allClasses) {
    var activeClasses = allClasses.filter(function (c) {
      return c.included !== false;
    });
    var conflictInfo = findConflicts(activeClasses);

    var totalUnits = 0;
    var totalMinutes = 0;
    var totalSessions = 0;
    var modalityCounts = { F2F: 0, Online: 0, Async: 0, Hybrid: 0 };
    var campusDaySet = {};
    var earliestMin = null;
    var latestMin = null;

    activeClasses.forEach(function (cls) {
      totalUnits += Number(cls.units) || 0;
      var duration = Math.max(0, cls.endMin - cls.startMin);

      if (earliestMin === null || cls.startMin < earliestMin) {
        earliestMin = cls.startMin;
      }
      if (latestMin === null || cls.endMin > latestMin) {
        latestMin = cls.endMin;
      }

      cls.days.forEach(function (day) {
        totalSessions += 1;
        totalMinutes += duration;
        var mod = (cls.modalities && cls.modalities[day]) || "F2F";
        if (modalityCounts[mod] === undefined) {
          modalityCounts[mod] = 0;
        }
        modalityCounts[mod] += 1;
        if (mod === "F2F" || mod === "Hybrid") {
          campusDaySet[day] = true;
        }
      });
    });

    var campusDays = sortDays(Object.keys(campusDaySet));

    return {
      totalUnits: Math.round(totalUnits * 100) / 100,
      activeCount: activeClasses.length,
      totalCount: allClasses.length,
      conflictCount: conflictInfo.conflicts.length,
      conflicts: conflictInfo.conflicts,
      conflictingClassIds: conflictInfo.conflictingClassIds,
      conflictingBlockKeys: conflictInfo.conflictingBlockKeys,
      weeklyHours: Math.round((totalMinutes / 60) * 100) / 100,
      totalSessions: totalSessions,
      modalityCounts: modalityCounts,
      campusDays: campusDays,
      earliestMin: earliestMin,
      latestMin: latestMin
    };
  }

  ns.Scheduler = {
    sortDays: sortDays,
    findConflicts: findConflicts,
    computeDayLayout: computeDayLayout,
    computeStats: computeStats
  };
})(window);
