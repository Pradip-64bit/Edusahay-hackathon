// Member 2 (UI/UX) — Frontend Bridge
// Connects EduSahayBackend + EduSahayML to the dashboard UI

function renderDashboardUI(rawStudents) {
  const Backend = window.EduSahayBackend;
  const ML = window.EduSahayML;

  if (!Backend) {
    console.error("EduSahayBackend not loaded");
    return;
  }

  const analysis = Backend.analyzeStudents(rawStudents);
  const scored = analysis.results;
  const summary = analysis.summary;

  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  setText("count-high", summary.counts.High);
  setText("count-moderate", summary.counts.Moderate);
  setText("count-low", summary.counts.Low);
  setText("count-total", summary.totalStudents);

  if (window.drawPriorityChart) {
    window.drawPriorityChart(summary.counts.High, summary.counts.Moderate, summary.counts.Low);
  }
  if (window.drawPerformanceChart) {
    window.drawPerformanceChart(scored);
  }

  const tbody = document.getElementById("students-tbody");
  if (!tbody) return;

  if (scored.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="empty">No valid students loaded.</td></tr>`;
    return;
  }

  tbody.innerHTML = scored.map(s => {
    const pillClass =
      s.category === "High" ? "pill-high" :
      s.category === "Moderate" ? "pill-moderate" : "pill-low";

    let mlText = "—";
    if (ML && typeof ML.predictStudent === "function") {
      try {
        const pred = ML.predictStudent(s);
        mlText = `${pred.category} (${pred.probabilityPercent}%)`;
      } catch (e) {
        mlText = "—";
      }
    }

    return `
      <tr>
        <td><strong>${s.id}</strong></td>
        <td>${s.attendance}%</td>
        <td>${s.marks}%</td>
        <td>${s.assignments}%</td>
        <td><strong>${s.score}</strong></td>
        <td><span class="priority-pill ${pillClass}">${s.category}</span></td>
        <td>${mlText}</td>
        <td>${s.reasons.join("; ")}</td>
      </tr>
    `;
  }).join("");
}

document.addEventListener("DOMContentLoaded", () => {
  const btnSample = document.getElementById("load-sample-btn");
  if (btnSample) {
    btnSample.addEventListener("click", () => {
      if (typeof SAMPLE_STUDENTS !== "undefined") {
        renderDashboardUI(SAMPLE_STUDENTS);
      }
    });
  }

  const fileInput = document.getElementById("csv-file");
  if (fileInput) {
    fileInput.addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (event) => {
        const lines = event.target.result.trim().split(/\r?\n/);
        const students = [];
        for (let i = 1; i < lines.length; i++) {
          const parts = lines[i].split(",");
          if (parts.length < 4) continue;
          const [id, attendance, marks, assignments] = parts.map(p => p.trim());
          if (!id) continue;
          students.push({
            id,
            attendance: Number(attendance),
            marks: Number(marks),
            assignments: Number(assignments)
          });
        }
        renderDashboardUI(students);
      };
      reader.readAsText(file);
    });
  }
});
