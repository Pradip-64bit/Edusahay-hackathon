// EduSahay demo auth guard. Redirects to login when demo session is absent.
(function () {
  var SESSION_KEY = "edusahayLoggedIn";
  if (sessionStorage.getItem(SESSION_KEY) !== "true") {
    window.location.replace("login.html");
  }

  window.EduSahayLogout = function () {
    sessionStorage.removeItem(SESSION_KEY);
    window.location.href = "login.html";
  };
})();
