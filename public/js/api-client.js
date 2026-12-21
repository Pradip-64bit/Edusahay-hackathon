(function () {
  var host = window.location.hostname;
  var isLocal = host === "localhost" || host === "127.0.0.1";
  var API_BASE = isLocal ? "http://127.0.0.1:8000" : "";
  async function parseResponse(response) {
    var data = null;
    try { data = await response.json(); } catch (error) { data = null; }
    if (!response.ok) throw new Error((data && data.detail) || ("API error " + response.status));
    return data;
  }
  window.EduSahayApi = {
    health: async function () {
      var path = isLocal ? "/health" : "/api/health";
      return parseResponse(await fetch(API_BASE + path));
    },
    analyzeStudents: async function (students) {
      return parseResponse(await fetch(API_BASE + "/api/analyze", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(students || [])
      }));
    },
    analyzeCsv: async function (file) {
      var formData = new FormData(); formData.append("file", file);
      return parseResponse(await fetch(API_BASE + "/api/analyze-csv", { method: "POST", body: formData }));
    }
  };
})();
