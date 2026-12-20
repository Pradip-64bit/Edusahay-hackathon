// EduSahay FastAPI client. Frontend: Live Server 5500. Backend: FastAPI 8000.
(function () {
  const API_BASE = "http://127.0.0.1:8000";

  async function request(path, options) {
    const response = await fetch(`${API_BASE}${path}`, options);
    if (!response.ok) throw new Error(`FastAPI request failed: ${response.status}`);
    return response.json();
  }

  window.EduSahayApi = {
    baseUrl: API_BASE,
    health() {
      return request("/health");
    },
    scoreStudent(student) {
      return request("/api/score", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(student),
      });
    },
    analyzeStudents(students) {
      return request("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(students),
      });
    },
    analyzeCsv(file) {
      const formData = new FormData();
      formData.append("file", file);
      return request("/api/analyze-csv", { method: "POST", body: formData });
    },
  };
})();
