// EduSahay UI bridge: FastAPI first, browser scoring/ML fallback retained.
(function () {
  var lastStudents = [];
  var lastSummary = { total: 0, low: 0, moderate: 0, high: 0 };
  var currentRawStudents = [];

  function byId(id) { return document.getElementById(id); }
  function setText(id, value) {
    var element = byId(id);
    if (element) element.textContent = value;
  }
  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }
  function studentId(student) {
    return String(student.id || student.student_id || "");
  }
  function reasonsText(student) {
    if (Array.isArray(student.reasons)) return student.reasons.join("; ");
    return String(student.reasons || student.reason || "No reason available");
  }
  function suggestedAction(student) {
    if (student.suggested_action) return String(student.suggested_action);
    if (Array.isArray(student.mentorActions)) return student.mentorActions.join(" ");
    if (student.mentorActions) return String(student.mentorActions);
    return "Review the reasons with the student and agree on the next support step.";
  }
  function mlSignal(student) {
    if (student.ml_category) {
      var confidence = student.ml_confidence != null ? " (" + Math.round(student.ml_confidence * 100) + "%)" : "";
      return String(student.ml_category) + confidence;
    }
    if (window.EduSahayML && typeof window.EduSahayML.predictStudent === "function") {
      try {
        var prediction = window.EduSahayML.predictStudent(student);
        return prediction.category + " (" + prediction.probabilityPercent + "%)";
      } catch (error) {
        return "Not available";
      }
    }
    return "Not available";
  }
  function rewardBadges(student) {
    var badges = [];
    if (Number(student.attendance) >= 90) badges.push("Attendance Star");
    if (Number(student.marks) >= 85) badges.push("Academic Star");
    if (Number(student.assignments) >= 90) badges.push("Assignment Star");
    if (Number(student.attendance) >= 85 && Number(student.marks) >= 85 && Number(student.assignments) >= 85) {
      badges.push("All-Rounder");
    }
    return badges;
  }

  var SUBJECTS = ["maths", "science", "hindi", "english", "marathi"];
  function gradeForMarks(value) {
    var marks = Number(value);
    if (!Number.isFinite(marks)) return null;
    return marks >= 90 ? "A+" : marks >= 80 ? "A" : marks >= 70 ? "B" : marks >= 60 ? "C" : marks >= 50 ? "D" : "F";
  }
  function subjectGrades(student) {
    if (student.subject_grades && Object.keys(student.subject_grades).length) return student.subject_grades;
    var grades = {};
    SUBJECTS.forEach(function (subject) {
      if (student[subject] != null && student[subject] !== "" && Number.isFinite(Number(student[subject]))) {
        grades[subject] = { marks: Number(student[subject]), grade: gradeForMarks(student[subject]) };
      }
    });
    return grades;
  }
  function weakestSubject(student) {
    if (student.weakest_subject && student.weakest_subject.subject) return student.weakest_subject;
    var grades = subjectGrades(student);
    var subjects = Object.keys(grades);
    if (!subjects.length) return null;
    var weakest = subjects.sort(function (a, b) { return grades[a].marks - grades[b].marks; })[0];
    return { subject: weakest, marks: grades[weakest].marks, grade: grades[weakest].grade };
  }
  function subjectSummaryFromStudents(students) {
    var averages = {}, distribution = { "A+": 0, A: 0, B: 0, C: 0, D: 0, F: 0 };
    SUBJECTS.forEach(function (subject) {
      var values = students.map(function (s) { var g = subjectGrades(s)[subject]; return g ? Number(g.marks) : null; })
        .filter(function (v) { return v != null && Number.isFinite(v); });
      if (values.length) averages[subject] = values.reduce(function (a, b) { return a + b; }, 0) / values.length;
      values.forEach(function (v) { distribution[gradeForMarks(v)] += 1; });
    });
    var subjects = Object.keys(averages);
    var weakest = subjects.length ? subjects.sort(function (a, b) { return averages[a] - averages[b]; })[0] : null;
    return { subject_averages: averages, grade_distribution: distribution,
      weakest_subject_class: weakest ? { subject: weakest, average: averages[weakest] } : null,
      has_subject_data: subjects.length > 0 };
  }
  function renderSubjectPerformance(summary, students) {
    var averagesEl = byId("subject-averages");
    var distributionEl = byId("grade-distribution");
    var insightEl = byId("subject-insight");
    if (!averagesEl || !distributionEl || !insightEl) return;
    var fallback = subjectSummaryFromStudents(students);
    var averages = summary.subject_averages && Object.keys(summary.subject_averages).length ? summary.subject_averages : fallback.subject_averages;
    var distribution = summary.grade_distribution && Object.keys(summary.grade_distribution).length ? summary.grade_distribution : fallback.grade_distribution;
    var weakest = summary.weakest_subject_class || fallback.weakest_subject_class;
    var subjects = SUBJECTS.filter(function (s) { return averages[s] != null; });
    if (!subjects.length) {
      averagesEl.innerHTML = '<p class="empty">No subject data in this file. Add maths, science, hindi, english, marathi columns to see subject performance. Core dashboard still works.</p>';
      distributionEl.innerHTML = "";
      insightEl.textContent = "No subject columns found. Old CSV format is still supported.";
      return;
    }
    averagesEl.innerHTML = subjects.map(function (subject) {
      var value = Number(averages[subject]);
      var isWeakest = weakest && weakest.subject === subject;
      return '<div class="subject-row' + (isWeakest ? ' weakest' : '') + '"><span>' + escapeHtml(subject) + '</span>' +
        '<div class="subject-bar-track"><div class="subject-bar-fill" style="width:' + Math.min(100, Math.max(0, value)) + '%"></div></div>' +
        '<strong>' + escapeHtml(value.toFixed(1)) + ' (' + escapeHtml(gradeForMarks(value)) + ')</strong></div>';
    }).join("");
    distributionEl.innerHTML = ["A+", "A", "B", "C", "D", "F"].map(function (grade) {
      return '<span class="grade-chip">' + escapeHtml(grade) + ' <span>' + escapeHtml(distribution[grade] || 0) + '</span></span>';
    }).join("");
    insightEl.textContent = weakest
      ? "Weakest subject in class is " + weakest.subject + " with average " + Number(weakest.average).toFixed(1) + " (" + gradeForMarks(weakest.average) + ")."
      : "Subject performance loaded.";
  }
  function breakdownPoints(student, key) {
    if (!student.breakdown || student.breakdown[key] == null) return null;
    var value = student.breakdown[key];
    if (typeof value === "object") return value.points == null ? null : Number(value.points);
    return Number(value);
  }
  function normalizeSummary(summary, students) {
    summary = summary || {};
    var counts = { Low: 0, Moderate: 0, High: 0 };
    students.forEach(function (student) {
      if (counts[student.category] != null) counts[student.category] += 1;
    });
    return {
      total: Number(summary.total != null ? summary.total : (summary.total_students != null ? summary.total_students : students.length)),
      low: Number(summary.low != null ? summary.low : (summary.low_count != null ? summary.low_count : counts.Low)),
      moderate: Number(summary.moderate != null ? summary.moderate : (summary.moderate_count != null ? summary.moderate_count : counts.Moderate)),
      high: Number(summary.high != null ? summary.high : (summary.high_count != null ? summary.high_count : counts.High)),
      subject_averages: summary.subject_averages || {},
      grade_distribution: summary.grade_distribution || {},
      weakest_subject_class: summary.weakest_subject_class || null,
      has_subject_data: Boolean(summary.has_subject_data)
    };
  }
  function average(students, key) {
    if (!students.length) return 0;
    return students.reduce(function (sum, student) { return sum + (Number(student[key]) || 0); }, 0) / students.length;
  }
  function updateDistribution(summary) {
    var total = summary.total || 1;
    [["low", summary.low], ["moderate", summary.moderate], ["high", summary.high]].forEach(function (item) {
      var bar = byId("bar-" + item[0]);
      if (bar) bar.style.width = Math.min(100, (item[1] / total) * 100) + "%";
      setText("distribution-" + item[0], item[1]);
    });
    setText("follow-up-count", summary.high);
  }
  function updateInsight(students, summary) {
    var element = byId("class-insight");
    if (!element) return;
    if (!students.length || !summary.total) {
      element.textContent = "Load sample data or import a CSV to see class insights.";
      return;
    }
    var highPercent = (summary.high / summary.total) * 100;
    var areas = [
      { label: "attendance", value: average(students, "attendance") },
      { label: "exam marks", value: average(students, "marks") },
      { label: "assignments", value: average(students, "assignments") }
    ].sort(function (a, b) { return a.value - b.value; });
    element.textContent =
      highPercent.toFixed(1) + "% of students need high support (" + summary.high + " of " + summary.total + "). " +
      "Weakest class average is " + areas[0].label + " at " + areas[0].value.toFixed(1) + "%.";
  }
  function visibleStudents() {
    var search = byId("student-search");
    var filter = byId("priority-filter");
    var sort = byId("student-sort");
    var query = search ? search.value.trim().toLowerCase() : "";
    var category = filter ? filter.value : "All";
    var sortValue = sort ? sort.value : "score-desc";

    var result = lastStudents.filter(function (student) {
      var matchesSearch = !query || studentId(student).toLowerCase().indexOf(query) !== -1;
      var matchesCategory = category === "All" || student.category === category;
      return matchesSearch && matchesCategory;
    });

    result.sort(function (a, b) {
      if (sortValue === "score-asc") return Number(a.score || 0) - Number(b.score || 0);
      if (sortValue === "attendance-asc") return Number(a.attendance || 0) - Number(b.attendance || 0);
      if (sortValue === "marks-asc") return Number(a.marks || 0) - Number(b.marks || 0);
      if (sortValue === "assignments-asc") return Number(a.assignments || 0) - Number(b.assignments || 0);
      if (sortValue === "id-asc") return studentId(a).localeCompare(studentId(b));
      return Number(b.score || 0) - Number(a.score || 0);
    });
    return result;
  }
  function renderTable() {
    var tbody = byId("students-tbody");
    if (!tbody) return;
    var students = visibleStudents();

    if (!lastStudents.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="empty">No data loaded yet — click “Load Sample Data” or import a CSV.</td></tr>';
    } else if (!students.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="empty">No students match this search/filter.</td></tr>';
    } else {
      tbody.innerHTML = students.map(function (student) {
        var pillClass = student.category === "High" ? "pill-high" : student.category === "Moderate" ? "pill-moderate" : "pill-low";
        return "<tr data-student-id=\"" + escapeHtml(studentId(student)) + "\" tabindex=\"0\">" +
          "<td><strong>" + escapeHtml(studentId(student)) + "</strong></td>" +
          "<td>" + escapeHtml(student.attendance) + "%</td>" +
          "<td>" + escapeHtml(student.marks) + "%</td>" +
          "<td>" + escapeHtml(student.assignments) + "%</td>" +
          "<td><span class=\"priority-pill " + pillClass + "\">" + escapeHtml(student.category) + " priority</span></td>" +
          "<td class=\"reason-cell\">" + escapeHtml(reasonsText(student)) + "</td>" +
          "<td class=\"chevron\" aria-hidden=\"true\">›</td>" +
        "</tr>";
      }).join("");
    }
    setText("records-count", "Showing " + students.length + " of " + lastStudents.length + " students");
  }
  function renderAnalysisUI(scored, summary) {
    lastStudents = Array.isArray(scored) ? scored.slice() : [];
    lastSummary = normalizeSummary(summary, lastStudents);

    setText("count-total", lastSummary.total);
    setText("count-low", lastSummary.low);
    setText("count-moderate", lastSummary.moderate);
    setText("count-high", lastSummary.high);
    updateDistribution(lastSummary);
    updateInsight(lastStudents, lastSummary);
    renderSubjectPerformance(lastSummary, lastStudents);

    if (window.drawPriorityChart) window.drawPriorityChart(lastSummary.high, lastSummary.moderate, lastSummary.low);
    if (window.drawPerformanceChart) window.drawPerformanceChart(lastStudents);
    renderTable();
  }
  function rawFromStudents(students) {
    return students.map(function (student) {
      var raw = {
        id: studentId(student),
        attendance: Number(student.attendance),
        marks: Number(student.marks),
        assignments: Number(student.assignments)
      };
      var grades = subjectGrades(student);
      SUBJECTS.forEach(function (subject) {
        raw[subject] = grades[subject] ? Number(grades[subject].marks) : null;
      });
      return raw;
    });
  }
  async function renderDashboardUI(rawStudents) {
    currentRawStudents = rawFromStudents(rawStudents || []);
    var status = byId("api-status");

    if (window.EduSahayApi) {
      try {
        var data = await window.EduSahayApi.analyzeStudents(currentRawStudents);
        if (status) status.textContent = "FastAPI: connected — analysis from Python backend.";
        renderAnalysisUI(data.students, data.summary);
        return;
      } catch (error) {
        if (status) status.textContent = "FastAPI: not running — using local JavaScript fallback.";
      }
    }

    var analysis = window.EduSahayBackend.analyzeStudents(currentRawStudents);
    renderAnalysisUI(analysis.results, {
      total: analysis.summary.totalStudents,
      low: analysis.summary.counts.Low,
      moderate: analysis.summary.counts.Moderate,
      high: analysis.summary.counts.High
    });
  }
  function parseCsvText(text) {
    var lines = String(text || "").trim().split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) return [];
    var headers = lines[0].split(",").map(function (header) { return header.trim().toLowerCase(); });
    var idIndex = headers.indexOf("student_id") !== -1 ? headers.indexOf("student_id") : headers.indexOf("id");
    var attendanceIndex = headers.indexOf("attendance");
    var marksIndex = headers.indexOf("marks");
    var assignmentsIndex = headers.indexOf("assignments");
    if ([idIndex, attendanceIndex, marksIndex, assignmentsIndex].indexOf(-1) !== -1) return [];

    return lines.slice(1).map(function (line) {
      var parts = line.split(",").map(function (part) { return part.trim(); });
      var student = {
        id: parts[idIndex],
        attendance: Number(String(parts[attendanceIndex]).replace("%", "")),
        marks: Number(String(parts[marksIndex]).replace("%", "")),
        assignments: Number(String(parts[assignmentsIndex]).replace("%", ""))
      };
      SUBJECTS.forEach(function (subject) {
        var index = headers.indexOf(subject);
        var value = index === -1 ? "" : String(parts[index] || "").replace("%", "").trim();
        student[subject] = value === "" ? null : Number(value);
      });
      return student;
    }).filter(function (student) { return student.id; });
  }
  async function renderCsvFileUI(file) {
    var status = byId("api-status");
    try {
      currentRawStudents = parseCsvText(await file.text());
    } catch (error) {
      currentRawStudents = [];
    }

    if (window.EduSahayApi) {
      try {
        var data = await window.EduSahayApi.analyzeCsv(file);
        if (status) status.textContent = "FastAPI: connected — CSV analysed by Python backend.";
        renderAnalysisUI(data.students, data.summary);
        if (!currentRawStudents.length) currentRawStudents = rawFromStudents(data.students || []);
        return true;
      } catch (error) {
        if (status) status.textContent = "FastAPI: not running — CSV analysed locally.";
      }
    }
    return false;
  }
  function openModal(id) {
    var modal = byId(id);
    if (modal) modal.hidden = false;
  }
  function closeModal(id) {
    var modal = byId(id);
    if (modal) modal.hidden = true;
  }
  function openStudentDetail(student) {
    var title = byId("detail-title");
    var content = byId("student-detail-content");
    if (!title || !content) return;
    title.textContent = studentId(student);

    var attendancePoints = breakdownPoints(student, "attendance");
    var marksPoints = breakdownPoints(student, "marks");
    var assignmentPoints = breakdownPoints(student, "assignments");
    var breakdownHtml = attendancePoints != null && marksPoints != null && assignmentPoints != null
      ? "<p class=\"breakdown-line\">Attendance " + escapeHtml(attendancePoints) + " + Marks " + escapeHtml(marksPoints) +
        " + Assignments " + escapeHtml(assignmentPoints) + " = " + escapeHtml(student.score) + "</p>" +
        "<p>Higher score means more support needed. Attendance max 35, marks max 35, assignments max 30.</p>"
      : "<p>Score breakdown was not returned for this record.</p>";
    var badges = rewardBadges(student);
    var badgesHtml = badges.length
      ? "<div class=\"badge-list\">" + badges.map(function (badge) {
          return "<span class=\"reward-badge\">★ " + escapeHtml(badge) + "</span>";
        }).join("") + "</div>"
      : "<p>No reward badge yet. Badges: Attendance Star ≥90, Academic Star marks ≥85, Assignment Star ≥90, All-Rounder all three ≥85.</p>";

    var grades = subjectGrades(student);
    var weakest = weakestSubject(student);
    var subjectHtml = Object.keys(grades).length
      ? '<div class="subject-detail-grid">' + SUBJECTS.filter(function (s) { return grades[s]; }).map(function (subject) {
          var isWeakest = weakest && weakest.subject === subject;
          return '<div class="subject-detail' + (isWeakest ? ' weakest' : '') + '"><span>' + escapeHtml(subject) +
            (isWeakest ? ' · weakest' : '') + '</span><strong>' + escapeHtml(grades[subject].marks) +
            ' · ' + escapeHtml(grades[subject].grade) + '</strong></div>';
        }).join("") + '</div>'
      : '<p>No subject marks for this student. Add maths, science, hindi, english, marathi columns to see grades.</p>';

    content.innerHTML =
      "<div class=\"detail-summary\">" +
        "<div class=\"detail-stat\"><span>Support priority</span><strong>" + escapeHtml(student.category) + "</strong></div>" +
        "<div class=\"detail-stat\"><span>Support score</span><strong>" + escapeHtml(student.score) + "</strong></div>" +
        "<div class=\"detail-stat\"><span>ML signal</span><strong>" + escapeHtml(mlSignal(student)) + "</strong></div>" +
        "<div class=\"detail-stat\"><span>Attendance / Marks / Assignments</span><strong>" +
          escapeHtml(student.attendance) + "% / " + escapeHtml(student.marks) + "% / " + escapeHtml(student.assignments) + "%</strong></div>" +
      "</div>" +
      "<section class=\"detail-section\"><h3>Score breakdown</h3>" + breakdownHtml + "</section>" +
      "<section class=\"detail-section\"><h3>Classification reason</h3><p>" + escapeHtml(reasonsText(student)) + "</p></section>" +
      "<section class=\"detail-section\"><h3>Suggested action</h3><p>" + escapeHtml(suggestedAction(student)) + "</p></section>" +
      "<section class=\"detail-section\"><h3>Subject grades</h3>" + subjectHtml + "</section>" +
      "<section class=\"detail-section\"><h3>Reward badges</h3>" + badgesHtml + "</section>";
    openModal("student-detail-modal");
  }
  function csvCell(value) {
    return "\"" + String(value == null ? "" : value).replace(/"/g, "\"\"") + "\"";
  }
  function downloadHighPriority() {
    var highStudents = lastStudents.filter(function (student) { return student.category === "High"; });
    if (!highStudents.length) {
      window.alert("No High Priority students to download. Load data first.");
      return;
    }
    var rows = [["id", "attendance", "marks", "assignments", "maths", "science", "hindi", "english", "marathi", "weakest_subject", "score", "category", "reasons", "suggested_action"]];
    highStudents.forEach(function (student) {
      rows.push([
        studentId(student), student.attendance, student.marks, student.assignments,
        subjectGrades(student).maths ? subjectGrades(student).maths.marks : "",
        subjectGrades(student).science ? subjectGrades(student).science.marks : "",
        subjectGrades(student).hindi ? subjectGrades(student).hindi.marks : "",
        subjectGrades(student).english ? subjectGrades(student).english.marks : "",
        subjectGrades(student).marathi ? subjectGrades(student).marathi.marks : "",
        weakestSubject(student) ? weakestSubject(student).subject : "",
        student.score, student.category, reasonsText(student), suggestedAction(student)
      ]);
    });
    var csv = rows.map(function (row) { return row.map(csvCell).join(","); }).join("\n");
    var url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    var link = document.createElement("a");
    link.href = url;
    link.download = "edusahay-high-priority.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }
  function showAddError(message) {
    var error = byId("add-record-error");
    if (!error) return;
    error.textContent = message;
    error.hidden = !message;
  }
  async function handleAddRecord(event) {
    event.preventDefault();
    var id = byId("manual-student-id").value.trim();
    var attendance = Number(byId("manual-attendance").value);
    var marks = Number(byId("manual-marks").value);
    var assignments = Number(byId("manual-assignments").value);
    var subjectValues = {};
    var subjectError = false;
    SUBJECTS.forEach(function (subject) {
      var input = byId("manual-" + subject);
      var text = input ? input.value.trim() : "";
      subjectValues[subject] = text === "" ? null : Number(text);
      if (subjectValues[subject] != null && (!Number.isFinite(subjectValues[subject]) || subjectValues[subject] < 0 || subjectValues[subject] > 100)) subjectError = true;
    });
    var base = currentRawStudents.length ? currentRawStudents.slice() : rawFromStudents(lastStudents);

    if (!id) return showAddError("Enter Student ID.");
    if ([attendance, marks, assignments].some(function (value) { return !Number.isFinite(value) || value < 0 || value > 100; })) {
      return showAddError("Attendance, marks and assignments must be numbers from 0 to 100.");
    }
    if (subjectError) return showAddError("Subject marks must be blank or numbers from 0 to 100.");
    if (base.some(function (student) { return studentId(student).toLowerCase() === id.toLowerCase(); })) {
      return showAddError("This Student ID already exists. Use a different ID.");
    }

    showAddError("");
    var newStudent = { id: id, attendance: attendance, marks: marks, assignments: assignments };
    SUBJECTS.forEach(function (subject) { newStudent[subject] = subjectValues[subject]; });
    base.push(newStudent);
    closeModal("add-record-modal");
    event.target.reset();
    await renderDashboardUI(base);
    var records = byId("student-records");
    if (records) records.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  document.addEventListener("DOMContentLoaded", async function () {
    var status = byId("api-status");
    if (window.EduSahayApi && status) {
      try {
        await window.EduSahayApi.health();
        status.textContent = "FastAPI: connected on port 8000.";
      } catch (error) {
        status.textContent = "FastAPI: not running — local JavaScript fallback ready.";
      }
    }

    if (window.drawPriorityChart) window.drawPriorityChart(0, 0, 0);
    if (window.drawPerformanceChart) window.drawPerformanceChart([]);

    var sampleButton = byId("load-sample-btn");
    if (sampleButton) {
      sampleButton.addEventListener("click", function () {
        if (typeof SAMPLE_STUDENTS !== "undefined") renderDashboardUI(SAMPLE_STUDENTS);
      });
    }

    var fileInput = byId("csv-file");
    if (fileInput) {
      fileInput.addEventListener("change", async function (event) {
        var file = event.target.files[0];
        if (!file) return;
        if (await renderCsvFileUI(file)) return;
        var students = parseCsvText(await file.text());
        if (students.length) renderDashboardUI(students);
        else if (status) status.textContent = "CSV error: use columns student_id,attendance,marks,assignments.";
      });
    }

    var sidebarImport = byId("sidebar-import-btn");
    if (sidebarImport && fileInput) sidebarImport.addEventListener("click", function () { fileInput.click(); });

    document.querySelectorAll("[data-open-add-record]").forEach(function (button) {
      button.addEventListener("click", function () { showAddError(""); openModal("add-record-modal"); });
    });
    document.querySelectorAll("[data-close-add-record]").forEach(function (button) {
      button.addEventListener("click", function () { closeModal("add-record-modal"); });
    });
    document.querySelectorAll("[data-close-detail]").forEach(function (button) {
      button.addEventListener("click", function () { closeModal("student-detail-modal"); });
    });
    document.querySelectorAll("[data-logout]").forEach(function (button) {
      button.addEventListener("click", function () {
        if (window.EduSahayLogout) window.EduSahayLogout();
      });
    });
    document.querySelectorAll("[data-scroll-target]").forEach(function (button) {
      button.addEventListener("click", function () {
        var target = byId(button.getAttribute("data-scroll-target"));
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });

    ["student-search", "priority-filter", "student-sort"].forEach(function (id) {
      var control = byId(id);
      if (control) control.addEventListener("input", renderTable);
      if (control) control.addEventListener("change", renderTable);
    });

    var reviewHigh = byId("review-high-btn");
    if (reviewHigh) {
      reviewHigh.addEventListener("click", function () {
        var filter = byId("priority-filter");
        if (filter) filter.value = "High";
        renderTable();
        var records = byId("student-records");
        if (records) records.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }

    var download = byId("download-high-btn");
    if (download) download.addEventListener("click", downloadHighPriority);

    var addForm = byId("add-record-form");
    if (addForm) addForm.addEventListener("submit", handleAddRecord);

    var tbody = byId("students-tbody");
    if (tbody) {
      tbody.addEventListener("click", function (event) {
        var row = event.target.closest("tr[data-student-id]");
        if (!row) return;
        var student = lastStudents.find(function (item) { return studentId(item) === row.getAttribute("data-student-id"); });
        if (student) openStudentDetail(student);
      });
      tbody.addEventListener("keydown", function (event) {
        if (event.key !== "Enter" && event.key !== " ") return;
        var row = event.target.closest("tr[data-student-id]");
        if (!row) return;
        event.preventDefault();
        row.click();
      });
    }

    ["add-record-modal", "student-detail-modal"].forEach(function (id) {
      var modal = byId(id);
      if (modal) modal.addEventListener("click", function (event) {
        if (event.target === modal) closeModal(id);
      });
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        closeModal("add-record-modal");
        closeModal("student-detail-modal");
      }
    });
  });

  window.renderAnalysisUI = renderAnalysisUI;
  window.renderDashboardUI = renderDashboardUI;
  window.renderCsvFileUI = renderCsvFileUI;
})();
