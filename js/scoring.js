// Owner: Pradip (Team Lead) — explainable risk scoring engine.
// Risk score out of 100. Higher = more support needed.
// Attendance max 35 + Marks max 35 + Assignments max 30 = 100.
// Category: 0-24 Low, 25-49 Moderate, 50-100 High.

function scoreStudent(student) {
  let score = 0;
  const reasons = [];

  // Attendance (max 35)
  if (student.attendance < 65) {
    score += 35;
    reasons.push(`Attendance below 65% (${student.attendance}%)`);
  } else if (student.attendance < 75) {
    score += 20;
    reasons.push(`Attendance below 75% (${student.attendance}%)`);
  } else if (student.attendance < 85) {
    score += 10;
    reasons.push(`Attendance needs improvement (${student.attendance}%)`);
  }

  // Marks (max 35)
  if (student.marks < 40) {
    score += 35;
    reasons.push(`Marks below passing level (${student.marks})`);
  } else if (student.marks < 55) {
    score += 20;
    reasons.push(`Low marks (${student.marks})`);
  } else if (student.marks < 70) {
    score += 10;
    reasons.push(`Marks need improvement (${student.marks})`);
  }

  // Assignment completion (max 30)
  if (student.assignments < 50) {
    score += 30;
    reasons.push(`Most assignments incomplete (${student.assignments}% submitted)`);
  } else if (student.assignments < 70) {
    score += 18;
    reasons.push(`Assignments incomplete (${student.assignments}% submitted)`);
  } else if (student.assignments < 85) {
    score += 8;
    reasons.push(`Some assignments pending (${student.assignments}% submitted)`);
  }

  const category = score >= 50 ? 'High' : score >= 25 ? 'Moderate' : 'Low';
  if (reasons.length === 0) reasons.push('Performing well in all areas');

  return { ...student, score, category, reasons };
}
