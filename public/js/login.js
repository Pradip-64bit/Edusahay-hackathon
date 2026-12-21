// EduSahay demo login only. This is not real authentication/security.
(function () {
  var DEMO_EMAIL = "faculty@edusahay.edu";
  var DEMO_PASSWORD = "faculty123";
  var SESSION_KEY = "edusahayLoggedIn";

  if (sessionStorage.getItem(SESSION_KEY) === "true") {
    window.location.replace("index.html");
    return;
  }

  document.addEventListener("DOMContentLoaded", function () {
    var form = document.getElementById("login-form");
    var emailInput = document.getElementById("login-email");
    var passwordInput = document.getElementById("login-password");
    var error = document.getElementById("login-error");
    if (!form || !emailInput || !passwordInput || !error) return;

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var email = emailInput.value.trim().toLowerCase();
      var password = passwordInput.value;

      if (email === DEMO_EMAIL && password === DEMO_PASSWORD) {
        sessionStorage.setItem(SESSION_KEY, "true");
        error.hidden = true;
        window.location.href = "index.html";
        return;
      }

      error.textContent = "Wrong email or password. Use the demo login shown below.";
      error.hidden = false;
      passwordInput.select();
    });
  });
})();
