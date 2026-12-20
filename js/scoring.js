// Owner: Pradip (Backend / Team Lead)
// EduSahay backend logic: validation, explainable scoring, classification,
// dashboard summary, priority sorting, mentor actions and What-If simulation.
//
// This project does not need a server for the demo. This file is
// the backend "brain" that runs in the browser, works offline, and can later
// be moved to Node.js without changing the scoring rules.
//
// Risk score = Attendance (max 35) + Marks (max 35) + Assignments (max 30)
// Category: 0-24 Low, 25-49 Moderate, 50-100 High support priority.

const EduSahayBackend = (() => {
  const CATEGORY_LABELS = {
    Low: 'Low Support Priority',
    Moderate: 'Moderate Support Priority',
    High: 'High Support Priority',
  };

  const CATEGORY_RANK = { High: 3, Moderate: 2, Low: 1 };

  function toNumber(value) {
    if (value === null || value === undefined || value === '') return NaN;
    return Number(value);
  }

  function round1(value) {
    return Math.round(value * 10) / 10;
  }

  // Accept both { id, attendance, marks, assignments } from the app and
  // { student_id, attendance, marks, assignments } from CSV/manual entry.
  function normalizeStudent(raw = {}) {
    const student = {
      id: String(raw.id ?? raw.student_id ?? '').trim(),
      attendance: toNumber(raw.attendance),
      marks: toNumber(raw.marks),
      assignments: toNumber(raw.assignments),
    };

    // Optional fields for subject-wise analysis and declining-performance checks.
    ['maths', 'physics', 'chemistry', 'english', 'previous_marks', 'previous_attendance'].forEach(
      (field) => {
        const value = toNumber(raw[field]);
        if (Number.isFinite(value)) student[field] = value;
      }
    );

    return student;
  }

  function validateStudent(raw) {
    const student = normalizeStudent(raw);
    const errors = [];

    if (!student.id) errors.push('Student ID is required.');

    [
      ['attendance', 'Attendance'],
      ['marks', 'Marks'],
      ['assignments', 'Assignment completion'],
    ].forEach(([field, label]) => {
      const value = student[field];
      if (!Number.isFinite(value)) {
        errors.push(`${label} must be a number.`);
      } else if (value < 0 || value > 100) {
        errors.push(`${label} must be between 0 and 100.`);
      }
    });

    ['maths', 'physics', 'chemistry', 'english', 'previous_marks', 'previous_attendance'].forEach(
      (field) => {
        if (student[field] !== undefined && (student[field] < 0 || student[field] > 100)) {
          errors.push(`${field.replaceAll('_', ' ')} must be between 0 and 100.`);
        }
      }
    );

    return { valid: errors.length === 0, errors, student };
  }

  function attendancePoints(value) {
    if (value < 65) return 35;
    if (value < 75) return 20;
    if (value < 85) return 10;
    return 0;
  }

  function marksPoints(value) {
    if (value < 40) return 35;
    if (value < 55) return 20;
    if (value < 70) return 10;
    return 0;
  }

  function assignmentPoints(value) {
    if (value < 50) return 30;
    if (value < 70) return 18;
    if (value < 85) return 8;
    return 0;
  }

  function categoryForScore(score) {
    if (score >= 50) return 'High';
    if (score >= 25) return 'Moderate';
    return 'Low';
  }

  function buildReasonDetails(student, breakdown) {
    const details = [];

    if (breakdown.attendance.points > 0) {
      details.push({
        factor: 'attendance',
        code: student.attendance < 65 ? 'ATTENDANCE_CRITICAL' : 'ATTENDANCE_LOW',
        points: breakdown.attendance.points,
        message:
          student.attendance < 65
            ? `Attendance below 65% (${student.attendance}%)`
            : student.attendance < 75
              ? `Attendance below 75% (${student.attendance}%)`
              : `Attendance needs improvement (${student.attendance}%)`,
      });
    }

    if (breakdown.marks.points > 0) {
      details.push({
        factor: 'marks',
        code: student.marks < 40 ? 'MARKS_CRITICAL' : 'MARKS_LOW',
        points: breakdown.marks.points,
        message:
          student.marks < 40
            ? `Marks below passing level (${student.marks})`
            : student.marks < 55
              ? `Low marks (${student.marks})`
              : `Marks need improvement (${student.marks})`,
      });
    }

    if (breakdown.assignments.points > 0) {
      details.push({
        factor: 'assignments',
        code: student.assignments < 50 ? 'ASSIGNMENTS_CRITICAL' : 'ASSIGNMENTS_LOW',
        points: breakdown.assignments.points,
        message:
          student.assignments < 50
            ? `Most assignments incomplete (${student.assignments}% submitted)`
            : student.assignments < 70
              ? `Assignments incomplete (${student.assignments}% submitted)`
              : `Some assignments pending (${student.assignments}% submitted)`,
      });
    }

    if (details.length === 0) {
      details.push({
        factor: 'overall',
        code: 'PERFORMING_WELL',
        points: 0,
        message: 'Performing well in all areas',
      });
    }

    return details;
  }

  function buildMentorActions(student, category) {
    const actions = [];

    if (student.attendance < 75) {
      actions.push('Mentor should discuss attendance barriers and agree on a weekly attendance target.');
    } else if (student.attendance < 85) {
      actions.push('Monitor attendance weekly and remind the student before it falls further.');
    }

    if (student.marks < 55) {
      actions.push('Arrange subject support or remedial sessions and review progress after the next test.');
    } else if (student.marks < 70) {
      actions.push('Give a focused study plan for weak topics and schedule a progress check.');
    }

    if (student.assignments < 70) {
      actions.push('Create a pending-assignment checklist with small deadlines and follow up regularly.');
    } else if (student.assignments < 85) {
      actions.push('Remind the student about pending assignments and check completion this week.');
    }

    if (category === 'High') {
      actions.unshift('Priority mentoring meeting within 48 hours; faculty should verify the data first.');
    } else if (category === 'Moderate') {
      actions.unshift('Schedule a mentoring check-in this week and monitor improvement.');
    } else if (actions.length === 0) {
      actions.push('No immediate intervention needed; continue normal monitoring.');
    }

    return actions;
  }

  // Main backend function used by the frontend for one student.
  function scoreStudent(rawStudent) {
    const validation = validateStudent(rawStudent);
    if (!validation.valid) {
      throw new Error(validation.errors.join(' '));
    }

    const student = validation.student;
    const breakdown = {
      attendance: {
        value: student.attendance,
        points: attendancePoints(student.attendance),
        maxPoints: 35,
      },
      marks: {
        value: student.marks,
        points: marksPoints(student.marks),
        maxPoints: 35,
      },
      assignments: {
        value: student.assignments,
        points: assignmentPoints(student.assignments),
        maxPoints: 30,
      },
    };

    const score =
      breakdown.attendance.points +
      breakdown.marks.points +
      breakdown.assignments.points;
    const category = categoryForScore(score);
    const reasonDetails = buildReasonDetails(student, breakdown);

    return {
      ...student,
      score,
      category,
      categoryLabel: CATEGORY_LABELS[category],
      priorityRank: CATEGORY_RANK[category],
      breakdown,
      reasonDetails,
      reasons: reasonDetails.map((reason) => reason.message),
      mentorActions: buildMentorActions(student, category),
    };
  }

  function average(values) {
    if (values.length === 0) return 0;
    return round1(values.reduce((sum, value) => sum + value, 0) / values.length);
  }

  function getDashboardSummary(scoredStudents) {
    const counts = { Low: 0, Moderate: 0, High: 0 };
    const reasonCounts = {};

    scoredStudents.forEach((student) => {
      counts[student.category] += 1;
      student.reasonDetails.forEach((reason) => {
        if (reason.code !== 'PERFORMING_WELL') {
          reasonCounts[reason.factor] = (reasonCounts[reason.factor] || 0) + 1;
        }
      });
    });

    const total = scoredStudents.length;
    const percentages = {
      Low: total ? round1((counts.Low / total) * 100) : 0,
      Moderate: total ? round1((counts.Moderate / total) * 100) : 0,
      High: total ? round1((counts.High / total) * 100) : 0,
    };

    return {
      totalStudents: total,
      counts,
      percentages,
      averageScore: average(scoredStudents.map((s) => s.score)),
      averageAttendance: average(scoredStudents.map((s) => s.attendance)),
      averageMarks: average(scoredStudents.map((s) => s.marks)),
      averageAssignments: average(scoredStudents.map((s) => s.assignments)),
      reasonCounts,
      needsAttention: counts.Moderate + counts.High,
    };
  }

  function sortByPriority(students) {
    return [...students].sort((a, b) => {
      if (b.priorityRank !== a.priorityRank) return b.priorityRank - a.priorityRank;
      if (b.score !== a.score) return b.score - a.score;
      return a.id.localeCompare(b.id);
    });
  }

  // Analyse a full class. Invalid or duplicate rows are reported, not crashed on.
  function analyzeStudents(rawStudents = []) {
    const results = [];
    const errors = [];
    const seenIds = new Set();

    rawStudents.forEach((rawStudent, index) => {
      const validation = validateStudent(rawStudent);
      const rowLabel = validation.student.id || `Row ${index + 1}`;

      if (!validation.valid) {
        errors.push({ row: index + 1, id: rowLabel, errors: validation.errors });
        return;
      }

      if (seenIds.has(validation.student.id)) {
        errors.push({
          row: index + 1,
          id: validation.student.id,
          errors: [`Duplicate Student ID: ${validation.student.id}`],
        });
        return;
      }

      seenIds.add(validation.student.id);
      results.push(scoreStudent(validation.student));
    });

    const sortedResults = sortByPriority(results);
    return {
      results: sortedResults,
      errors,
      summary: getDashboardSummary(sortedResults),
    };
  }

  // What-If Simulator backend: change values, immediately get the new result.
  function simulateStudent(student, changes = {}) {
    const before = scoreStudent(student);
    const after = scoreStudent({ ...normalizeStudent(student), ...changes });
    return {
      before,
      after,
      scoreChange: after.score - before.score,
      categoryChanged: after.category !== before.category,
      improvement: before.score - after.score,
    };
  }

  function filterByCategory(scoredStudents, category = 'All') {
    if (!category || category === 'All') return [...scoredStudents];
    return scoredStudents.filter((student) => student.category === category);
  }

  function searchStudents(scoredStudents, query = '') {
    const text = String(query).trim().toLowerCase();
    if (!text) return [...scoredStudents];
    return scoredStudents.filter((student) =>
      student.id.toLowerCase().includes(text)
    );
  }

  return {
    CATEGORY_LABELS,
    normalizeStudent,
    validateStudent,
    categoryForScore,
    scoreStudent,
    analyzeStudents,
    getDashboardSummary,
    sortByPriority,
    simulateStudent,
    filterByCategory,
    searchStudents,
  };
})();

// Browser globals for the current vanilla JS project.
if (typeof window !== 'undefined') {
  window.EduSahayBackend = EduSahayBackend;
  window.scoreStudent = EduSahayBackend.scoreStudent;
  window.analyzeStudents = EduSahayBackend.analyzeStudents;
  window.simulateStudent = EduSahayBackend.simulateStudent;
}

// Node.js export for backend tests and future server use.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = EduSahayBackend;
}
