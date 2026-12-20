// Charts for EduSahay Dashboard — Member 2 (UI/UX)
// Uses native Canvas API (no external library needed, works offline)

let priorityChartInstance = null;
let performanceChartInstance = null;

function drawPriorityChart(high, moderate, low) {
  const canvas = document.getElementById("priorityChart");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  const total = high + moderate + low || 1;

  canvas.width = canvas.clientWidth || 360;
  canvas.height = 260;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const data = [
    { label: "High", value: high, color: "#ef4444" },
    { label: "Moderate", value: moderate, color: "#f59e0b" },
    { label: "Low", value: low, color: "#22c55e" }
  ];

  const cx = canvas.width * 0.35;
  const cy = canvas.height / 2;
  const radius = Math.min(canvas.width, canvas.height) * 0.36;
  let startAngle = -Math.PI / 2;

  data.forEach(item => {
    const sliceAngle = (item.value / total) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius, startAngle, startAngle + sliceAngle);
    ctx.closePath();
    ctx.fillStyle = item.color;
    ctx.fill();
    startAngle += sliceAngle;
  });

  // Inner donut hole
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.55, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();

  // Legend
  const lx = canvas.width * 0.68;
  let ly = 60;
  ctx.font = "13px Segoe UI, Arial, sans-serif";
  data.forEach(item => {
    ctx.fillStyle = item.color;
    ctx.fillRect(lx, ly, 12, 12);
    ctx.fillStyle = "#334155";
    ctx.fillText(`${item.label}: ${item.value}`, lx + 18, ly + 11);
    ly += 28;
  });
}

function drawPerformanceChart(students) {
  const canvas = document.getElementById("performanceChart");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  canvas.width = canvas.clientWidth || 360;
  canvas.height = 260;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const list = students.slice(0, 6);
  const padding = 36;
  const chartW = canvas.width - padding * 2;
  const chartH = canvas.height - padding * 2;

  // Baseline
  ctx.strokeStyle = "#cbd5e1";
  ctx.beginPath();
  ctx.moveTo(padding, padding + chartH);
  ctx.lineTo(padding + chartW, padding + chartH);
  ctx.stroke();

  if (!list.length) return;

  const groupW = chartW / list.length;
  const barW = Math.min(groupW * 0.28, 18);

  list.forEach((s, i) => {
    const xBase = padding + i * groupW + groupW / 2;
    const att = Number(s.attendance) || 0;
    const marks = Number(s.marks) || 0;

    // Attendance bar
    const attH = (att / 100) * chartH;
    ctx.fillStyle = "#3b82f6";
    ctx.fillRect(xBase - barW - 2, padding + chartH - attH, barW, attH);

    // Marks bar
    const marksH = (marks / 100) * chartH;
    ctx.fillStyle = "#8b5cf6";
    ctx.fillRect(xBase + 2, padding + chartH - marksH, barW, marksH);

    // Student ID label
    ctx.fillStyle = "#475569";
    ctx.font = "11px Segoe UI, Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(s.id || `S${i + 1}`, xBase, padding + chartH + 16);
  });

  // Legend
  ctx.textAlign = "left";
  ctx.font = "12px Segoe UI, Arial, sans-serif";
  ctx.fillStyle = "#3b82f6";
  ctx.fillRect(padding, 10, 10, 10);
  ctx.fillStyle = "#334155";
  ctx.fillText("Attendance", padding + 15, 19);

  ctx.fillStyle = "#8b5cf6";
  ctx.fillRect(padding + 95, 10, 10, 10);
  ctx.fillStyle = "#334155";
  ctx.fillText("Marks", padding + 110, 19);
}

window.drawPriorityChart = drawPriorityChart;
window.drawPerformanceChart = drawPerformanceChart;
