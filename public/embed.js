/*
 * Rabotka Business — a business's open offers on its own website.
 * <div id="rabotka-offres"></div>
 * <script src="https://business.rabotka.work/embed.js" data-org="<slug>" async></script>
 * Optional: data-layout="list" (one row per offer; cards otherwise),
 * data-header="1" (the company's cover, logo and name above the offers),
 * data-limit="6" (offers shown before « Voir toutes les offres », 1 to 50),
 * data-theme="dark", data-target="<id of another element>".
 * The list is an iframe of /careers/<slug>?embed=1 that tells its height,
 * and asks the page to scroll when it opens or closes an offer.
 */
(function () {
  var script = document.currentScript;
  if (!script) return;
  var slug = script.getAttribute("data-org");
  if (!slug) return;
  var origin = new URL(script.src).origin;
  var theme = script.getAttribute("data-theme") === "dark" ? "dark" : "light";

  var query = "?embed=1&theme=" + theme;
  if (script.getAttribute("data-layout") === "list") query += "&layout=list";
  if (script.getAttribute("data-header") === "1") query += "&header=1";
  var limit = script.getAttribute("data-limit");
  if (limit && /^\d+$/.test(limit) && +limit >= 1 && +limit <= 50) query += "&limit=" + +limit;

  var frame = document.createElement("iframe");
  frame.src = origin + "/careers/" + encodeURIComponent(slug) + query;
  frame.title = script.getAttribute("data-title") || "Offres d'emploi";
  frame.loading = "lazy";
  frame.setAttribute("scrolling", "no");
  frame.style.cssText = "display:block;width:100%;height:360px;border:0;overflow:hidden;background:transparent;color-scheme:" + theme;

  var target = document.getElementById(script.getAttribute("data-target") || "rabotka-offres");
  if (target) target.appendChild(frame);
  else script.parentNode.insertBefore(frame, script);

  // Kept in step with src/features/careers/embed.ts.
  window.addEventListener("message", function (event) {
    if (event.origin !== origin || event.source !== frame.contentWindow) return;
    var data = event.data;
    if (!data) return;
    if (data.type === "rabotka-careers-height" && typeof data.height === "number") {
      frame.style.height = Math.max(80, Math.min(Math.ceil(data.height), 20000)) + "px";
    } else if (data.type === "rabotka-careers-scroll" && typeof data.top === "number") {
      // Only when that point is out of view: the page never jumps for nothing.
      var box = frame.getBoundingClientRect();
      var y = box.top + Math.max(0, Math.min(data.top, box.height));
      if (y < 0 || y > window.innerHeight - 80) {
        window.scrollTo({ top: window.pageYOffset + y - 16, behavior: "smooth" });
      }
    }
  });
})();
