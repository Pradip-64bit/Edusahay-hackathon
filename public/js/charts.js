// EduSahay charts: native Canvas, no external library.
(function () {
  function prepareCanvas(canvas, fallbackHeight) {
    var rect = canvas.getBoundingClientRect();
    var width = Math.max(260, Math.floor(rect.width || canvas.clientWidth || 360));
    var height = Math.max(180, Math.floor(rect.height || fallbackHeight || 240));
    var ratio = window.devicePixelRatio || 1;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    var ctx = canvas.getContext("2d");
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    return { ctx: ctx, width: width, height: height };
  }

  function drawPriorityChart(high, moderate, low) {
    var canvas = document.getElementById("priorityChart");
    if (!canvas) return;
    var prepared = prepareCanvas(canvas, 210);
    var ctx = prepared.ctx;
    var total = Number(high || 0) + Number(moderate || 0) + Number(low || 0);
    var data = [
      { label: "Low", value: Number(low || 0), color: "#147a4b" },
      { label: "Moderate", value: Number(moderate || 0), color: "#b7791f" },
      { label: "High", value: Number(high || 0), color: "#b4233a" }
    ];
    var cx = prepared.width / 2;
    var cy = prepared.height / 2 - 8;
    var radius = Math.min(prepared.width, prepared.height) * 0.34;

    if (!total) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = "#eeeaf6";
      ctx.fill();
    } else {
      var start = -Math.PI / 2;
      data.forEach(function (item) {
        if (!item.value) return;
        var angle = (item.value / total) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, radius, start, start + angle);
        ctx.closePath();
        ctx.fillStyle = item.color;
        ctx.fill();
        start += angle;
      });
    }

    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.58, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.fillStyle = "#171321";
    ctx.font = "800 24px Segoe UI, Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(String(total), cx, cy + 2);
    ctx.fillStyle = "#6f687d";
    ctx.font = "12px Segoe UI, Arial, sans-serif";
    ctx.fillText("students", cx, cy + 20);

    var legendX = Math.max(12, cx - 92);
    data.forEach(function (item, index) {
      var x = legendX + index * 72;
      var y = prepared.height - 18;
      ctx.fillStyle = item.color;
      ctx.fillRect(x, y - 9, 10, 10);
      ctx.fillStyle = "#4c465c";
      ctx.font = "11px Segoe UI, Arial, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(item.label, x + 14, y);
    });
  }

  function drawPerformanceChart(students) {
    var canvas = document.getElementById("performanceChart");
    if (!canvas) return;
    var prepared = prepareCanvas(canvas, 260);
    var ctx = prepared.ctx;
    var list = Array.isArray(students) ? students.slice(0, 6) : [];
    var padding = { left: 42, right: 18, top: 34, bottom: 38 };
    var chartW = prepared.width - padding.left - padding.right;
    var chartH = prepared.height - padding.top - padding.bottom;
    var baseline = padding.top + chartH;

    ctx.font = "12px Segoe UI, Arial, sans-serif";
    ctx.textAlign = "left";
    ctx.fillStyle = "#7c3aed";
    ctx.fillRect(padding.left, 10, 11, 11);
    ctx.fillStyle = "#4c465c";
    ctx.fillText("Attendance", padding.left + 16, 20);
    ctx.fillStyle = "#147a4b";
    ctx.fillRect(padding.left + 112, 10, 11, 11);
    ctx.fillStyle = "#4c465c";
    ctx.fillText("Exam marks", padding.left + 128, 20);

    [0, 25, 50, 75, 100].forEach(function (value) {
      var y = baseline - (value / 100) * chartH;
      ctx.strokeStyle = value === 0 ? "#c9bfd9" : "#eeeaf6";
      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(padding.left + chartW, y);
      ctx.stroke();
      ctx.fillStyle = "#6f687d";
      ctx.textAlign = "right";
      ctx.fillText(String(value), padding.left - 8, y + 4);
    });

    if (!list.length) {
      ctx.fillStyle = "#6f687d";
      ctx.textAlign = "center";
      ctx.font = "14px Segoe UI, Arial, sans-serif";
      ctx.fillText("Load data to see attendance and marks", prepared.width / 2, baseline - chartH / 2);
      return;
    }

    var groupW = chartW / list.length;
    var barW = Math.min(24, Math.max(10, groupW * 0.28));
    list.forEach(function (student, index) {
      var center = padding.left + groupW * index + groupW / 2;
      var attendance = Math.max(0, Math.min(100, Number(student.attendance) || 0));
      var marks = Math.max(0, Math.min(100, Number(student.marks) || 0));
      var attendanceH = (attendance / 100) * chartH;
      var marksH = (marks / 100) * chartH;

      ctx.fillStyle = "#7c3aed";
      ctx.fillRect(center - barW - 3, baseline - attendanceH, barW, attendanceH);
      ctx.fillStyle = "#147a4b";
      ctx.fillRect(center + 3, baseline - marksH, barW, marksH);
      ctx.fillStyle = "#4c465c";
      ctx.font = "11px Segoe UI, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(String(student.id || student.student_id || "Student"), center, baseline + 20);
    });
  }

  window.drawPriorityChart = drawPriorityChart;
  window.drawPerformanceChart = drawPerformanceChart;
})();
