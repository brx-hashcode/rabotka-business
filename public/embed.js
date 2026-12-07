/*
 * Rabotka Business — a business's open offers on its own website.
 * <div id="rabotka-offres"></div>
 * <script src="https://business.rabotka.work/embed.js" data-org="<slug>" async></script>
 * Optional: data-theme="dark", data-target="<id of another element>".
 * The list is an iframe of /carrieres/<slug>?embed=1 that tells its height.
 */
(function () {
  var script = document.currentScript;
  if (!script) return;
  var slug = script.getAttribute("data-org");
  if (!slug) return;
  var origin = new URL(script.src).origin;
  var theme = script.getAttribute("data-theme") === "dark" ? "dark" : "light";

  var frame = document.createElement("iframe");
  frame.src = origin + "/carrieres/" + encodeURIComponent(slug) + "?embed=1&theme=" + theme;
  frame.title = script.getAttribute("data-title") || "Offres d'emploi";
  frame.loading = "lazy";
  frame.setAttribute("scrolling", "no");
  frame.style.cssText = "display:block;width:100%;height:240px;border:0;overflow:hidden;background:transparent;color-scheme:" + theme;

  var target = document.getElementById(script.getAttribute("data-target") || "rabotka-offres");
  if (target) target.appendChild(frame);
  else script.parentNode.insertBefore(frame, script);

  // Kept in step with src/features/careers/embed.ts.
  window.addEventListener("message", function (event) {
    if (event.origin !== origin || event.source !== frame.contentWindow) return;
    var data = event.data;
    if (!data || data.type !== "rabotka-careers-height" || typeof data.height !== "number") return;
    frame.style.height = Math.max(80, Math.min(Math.ceil(data.height), 20000)) + "px";
  });
})();
