(function (global, document) {
  "use strict";

  var VERIFIED_ANSWER_STATES = new Set(["final-key-verified", "independently-double-checked"]);
  var VERIFIED_TAXONOMY_STATES = new Set(["verified", "approved"]);
  function uniqueBy(items, keyFn) {
    var seen = new Set();
    return items.filter(function (item) {
      var key = keyFn(item);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  function calculate(questionRecords, paperCoverage) {
    var input = Array.isArray(questionRecords) ? questionRecords : [];
    var canonical = uniqueBy(input.filter(function (q) { return q && q.id; }), function (q) { return q.id; });
    var verified = canonical.filter(function (q) {
      return VERIFIED_ANSWER_STATES.has(q.answerStatus) &&
        VERIFIED_TAXONOMY_STATES.has(q.taxonomyStatus) &&
        q.subjectId && q.chapterId && q.topicId && q.subtopicId;
    });
    var appearances = [];
    verified.forEach(function (q) {
      (Array.isArray(q.appearances) ? q.appearances : []).forEach(function (a) {
        if (!a || !a.examId || !Number.isInteger(Number(a.year)) || !a.paperId || a.questionNumber === undefined) return;
        appearances.push({
          questionId:q.id, examId:a.examId, year:Number(a.year),
          paperId:a.paperId, questionNumber:String(a.questionNumber),
          subjectId:q.subjectId, chapterId:q.chapterId, topicId:q.topicId,
          subtopicId:q.subtopicId, format:q.format || q.type || "unclassified",
          maxMarks:Number.isFinite(Number(a.maxMarks)) ? Number(a.maxMarks) : null
        });
      });
    });
    var uniqueAppearances = uniqueBy(appearances, function (a) {
      return [a.examId,a.year,a.paperId,a.questionNumber].join("|");
    });
    var byYear = {};
    var byChapter = {};
    var byFormat = {};
    var bySubject = {};
    var byYearChapter = {};
    uniqueAppearances.forEach(function (a) {
      byYear[a.year] = (byYear[a.year] || 0) + 1;
      byChapter[a.chapterId] = (byChapter[a.chapterId] || 0) + 1;
      bySubject[a.subjectId] = (bySubject[a.subjectId] || 0) + 1;
      byFormat[a.format] = (byFormat[a.format] || 0) + 1;
      var key = a.examId + "|" + a.year + "|" + a.chapterId;
      byYearChapter[key] = (byYearChapter[key] || 0) + 1;
    });

    var coverage = Array.isArray(paperCoverage) ? paperCoverage : [];
    var completePaperKeys = new Set(coverage.filter(function (paper) {
      if (!paper || paper.status !== "complete" || !paper.paperId || !paper.examId || !paper.year) return false;
      var found = uniqueAppearances.filter(function (a) {
        return a.examId === paper.examId && a.year === Number(paper.year) && a.paperId === paper.paperId;
      });
      var numbers = new Set(found.map(function (a) { return a.questionNumber; }));
      return Number.isInteger(Number(paper.expectedQuestionCount)) &&
        Number(paper.expectedQuestionCount) > 0 &&
        numbers.size === Number(paper.expectedQuestionCount) &&
        found.every(function (a) { return a.maxMarks !== null; });
    }).map(function (paper) {
      return [paper.examId,Number(paper.year),paper.paperId].join("|");
    }));
    var weightageRows = [];
    completePaperKeys.forEach(function (paperKey) {
      var paper = coverage.find(function (p) {
        return [p.examId,Number(p.year),p.paperId].join("|") === paperKey;
      });
      var rows = uniqueAppearances.filter(function (a) {
        return [a.examId,a.year,a.paperId].join("|") === paperKey;
      });
      var totalMarks = rows.reduce(function (sum,a){return sum+a.maxMarks;},0);
      var chapters = {};
      rows.forEach(function (a){chapters[a.chapterId]=(chapters[a.chapterId]||0)+a.maxMarks;});
      Object.keys(chapters).forEach(function (chapterId) {
        weightageRows.push({
          examId:paper.examId,year:Number(paper.year),paperId:paper.paperId,
          chapterId,marks:chapters[chapterId],totalMarks,
          percentage:totalMarks ? Math.round(chapters[chapterId]/totalMarks*1000)/10 : null
        });
      });
    });
    return {
      canonicalQuestionRecords:canonical.length,
      verifiedQuestionRecords:verified.length,
      verifiedAppearances:uniqueAppearances.length,
      counts:{byYear:byYear,bySubject:bySubject,byChapter:byChapter,byFormat:byFormat,byYearChapter:byYearChapter},
      completeness:{
        completePaperCount:completePaperKeys.size,
        chapterWeightageAvailable:completePaperKeys.size>0,
        note:completePaperKeys.size
          ? "Chapter marks are calculated only from complete paper inventories with verified answer/taxonomy mappings and per-question maximum marks."
          : "Chapter weightage is withheld until a complete paper's question numbers, final answers, taxonomy mapping and marks are verified."
      },
      chapterWeightage:weightageRows
    };
  }
  function render(root, questionRecords, paperCoverage) {
    if (!root) return null;
    var report = calculate(questionRecords,paperCoverage);
    root.textContent = "";
    var heading = document.createElement("h3");
    heading.textContent = "Historical chapter trends & weightage";
    root.appendChild(heading);
    var note = document.createElement("p");
    note.className = "vsh-pyq-social-muted";
    note.textContent = report.completeness.note;
    root.appendChild(note);
    var status = document.createElement("div");
    status.className = "vsh-pyq-trend-row";
    status.textContent = report.verifiedQuestionRecords + " verified question records · " +
      report.verifiedAppearances + " verified paper appearances · " +
      report.completeness.completePaperCount + " complete papers";
    root.appendChild(status);
    if (!report.verifiedAppearances) {
      var empty = document.createElement("p");
      empty.className = "vsh-pyq-empty";
      empty.textContent = "No chapter-weightage graph is published yet. The current starter sample is not verified or complete enough to represent historical exam trends.";
      root.appendChild(empty);
    } else {
      var list = document.createElement("div");
      list.className = "vsh-pyq-analytics-bars";
      Object.keys(report.counts.byYear).sort().forEach(function (year) {
        var row = document.createElement("div");
        row.className = "vsh-pyq-trend-row";
        row.textContent = year + " · " + report.counts.byYear[year] + " verified appearances";
        list.appendChild(row);
      });
      root.appendChild(list);
    }
    return report;
  }
  global.VSHPYQAnalytics = { calculate:calculate, render:render };
})(window, document);
