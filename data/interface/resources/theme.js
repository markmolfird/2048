/* applies the stored theme before the first paint (external file, MV3 CSP safe) */

(function () {
  try {
    chrome.storage.local.get("theme", function (e) {
      const mode = e && e.theme ? e.theme : "auto";
      const dark = mode === "dark" || (mode === "auto" && window.matchMedia("(prefers-color-scheme: dark)").matches);
      document.documentElement.setAttribute("theme", dark ? "dark" : "light");
    });
  } catch (e) {}
})();
