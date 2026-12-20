// Owner: Pradip (Team Lead) — integration glue.
// Connects data.js + scoring.js + charts.js + insights.js to the page.

document.addEventListener('DOMContentLoaded', () => {
  const status = document.getElementById('setup-status');
  const scored = SAMPLE_STUDENTS.map(scoreStudent);
  const counts = { Low: 0, Moderate: 0, High: 0 };
  scored.forEach((s) => counts[s.category]++);

  status.textContent =
    `✅ JavaScript works. Sample check: ${scored.length} students → ` +
    `${counts.Low} Low, ${counts.Moderate} Moderate, ${counts.High} High support priority.`;

  // TODO (Pradip): render dashboard stats, records table, search/filter/sort,
  // student detail panel; wire upload + manual entry from data.js.
});
