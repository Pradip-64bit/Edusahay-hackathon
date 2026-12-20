// Member 2 (UI/UX) — Frontend Bridge
// Connects EduSahayBackend + EduSahayML to the dashboard UI

function renderAnalysisUI(scored, summary) {
  const ML = window.EduSahayML;


  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  setText("count-high", summary.high);
  setText("count-moderate", summary.moderate);
  setText("count-low", summary.low);
  setText("count-total", summary.total);

  if (window.drawPriorityChart) {
    window.drawPriorityChart(summary.high, summary.moderate, summary.low);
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

async function renderDashboardUI(rawStudents) {
  const status = document.getElementById("api-status");
  // Try FastAPI first. If backend is off, fall back to local JS so demo still works.
  if (window.EduSahayApi) {
    try {
      const data = await window.EduSahayApi.analyzeStudents(rawStudents);
      if (status) status.textContent = "FastAPI: connected — analysis from Python backend.";
      renderAnalysisUI(data.students, data.summary);
      return;
    } catch (e) {
      if (status) status.textContent = "FastAPI: not running — using local JavaScript fallback.";
    }
  }
  const analysis = window.EduSahayBackend.analyzeStudents(rawStudents);
  renderAnalysisUI(analysis.results, {
    total: analysis.summary.totalStudents,
    low: analysis.summary.counts.Low,
    moderate: analysis.summary.counts.Moderate,
    high: analysis.summary.counts.High,
  });
}

async function renderCsvFileUI(file) {
  const status = document.getElementById("api-status");
  if (window.EduSahayApi) {
    try {
      const data = await window.EduSahayApi.analyzeCsv(file);
      if (status) status.textContent = "FastAPI: connected — CSV analysed by Python backend.";
      renderAnalysisUI(data.students, data.summary);
      return true;
    } catch (e) {
      if (status) status.textContent = "FastAPI: not running — CSV analysed locally.";
    }
  }
  return false;
}

document.addEventListener("DOMContentLoaded", async () => {
  const status = document.getElementById("api-status");
  if (window.EduSahayApi && status) {
    try {
      await window.EduSahayApi.health();
      status.textContent = "FastAPI: connected on port 8000.";
    } catch (e) {
      status.textContent = "FastAPI: not running — local JavaScript fallback ready.";
    }
  }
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
    fileInput.addEventListener("change", async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      if (await renderCsvFileUI(file)) return;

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
