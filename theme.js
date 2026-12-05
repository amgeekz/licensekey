(function () {
  const KEY = "geekz_theme";
  const root = document.documentElement;

  function preferred() {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved === "light" || saved === "dark") return saved;
    } catch (error) {
      // localStorage can be unavailable in private mode
    }
    if (window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches) {
      return "light";
    }
    return "dark";
  }

  function apply(theme) {
    root.setAttribute("data-theme", theme);
    const btn = document.getElementById("theme-toggle");
    if (btn) {
      btn.textContent = theme === "light" ? "Dark" : "Light";
      btn.setAttribute(
        "aria-label",
        theme === "light" ? "Aktifkan mode gelap" : "Aktifkan mode terang"
      );
    }
  }

  let current = preferred();
  apply(current);

  window.addEventListener("DOMContentLoaded", function () {
    apply(current);
    const btn = document.getElementById("theme-toggle");
    if (!btn) return;
    btn.addEventListener("click", function () {
      current = current === "light" ? "dark" : "light";
      try {
        localStorage.setItem(KEY, current);
      } catch (error) {
        // ignore storage errors
      }
      apply(current);
    });
  });
})();
