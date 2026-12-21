(function () {
  // Local laptop: frontend on port 5500, FastAPI on port 8000.
  // Vercel: frontend and API same domain, so base is empty "".
  var host = window.location.hostname;
  var isLocal = host === "localhost" || host === "127.0.0.1";
  var API_BASE = isLocal ? "http://127.0.0.1:8000" : "";

  async function parseResponse(response) {
    var data = null;
    try { data = await response.json(); } catch (error) { data = null; }
    if (!response.ok) {
      var message = (data && data.detail) ? data.detail : ("API error " + response.status);
      throw new Error(message);
    }
    return data;
  }

  window.EduSahayApi = {
    health: async function () {
      var response = await fetch(API_BASE + "/health");
      return parseResponse(response);
    },
    analyzeStudents: async function (students) {
      var response = await fetch(API_BASE + "/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(students || [])
      });
      return parseResponse(response);
    },
    analyzeCsv: async function (file) {
      var formData = new FormData();
      formData.append("file", file);
      var response = await fetch(API_BASE + "/api/analyze-csv", {
        method: "POST",
        body: formData
      });
      return parseResponse(response);
    }
  };
})();
