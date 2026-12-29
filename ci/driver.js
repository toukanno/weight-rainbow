// CI only: made-up records, then scroll every tab until a control sits behind the clock.
(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), log = (s) => console.log("DRIVER " + s);
  addEventListener("error", (e) => log("JSERROR " + e.message)); addEventListener("unhandledrejection", (e) => log("REJECT " + e.reason));
  let shots = 0;
  const shot = async (n) => { shots++; const id = step + "." + shots; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); log(`SHOT ${n} ${id}`); for (let i = 0; i < 150; i++) { try { if ((await (await fetch("./ack.txt?" + Date.now(), { cache: "no-store" })).text()).trim() === id) return; } catch {} await wait(300); } log("NOACK " + n); };
  const day = (i) => { const d = new Date(Date.now() - i * 864e5); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const seed = (theme) => {
    const records = Array.from({ length: 40 }, (_, i) => ({ dt: day(39 - i), wt: 65 + Math.round(Math.sin(i / 3) * 12) / 10, note: "", source: "manual" }));
    for (const [k, v] of Object.entries({ records, settings: { language: "ja", theme }, firstLaunchDone: 1 })) localStorage.setItem("weightRainbow." + k, JSON.stringify(v));
  };
  const step = sessionStorage.getItem("step");
  if (!step) { localStorage.clear(); seed("prism"); sessionStorage.setItem("step", "1"); return location.reload(); }
  const theme = step === "1" ? "prism" : "midnight";
  for (let i = 0; i < 100 && !document.querySelector("[data-tab]"); i++) await wait(200);
  await wait(1500);
  const probe = document.createElement("div"); probe.style.cssText = "position:fixed;top:0;left:0;height:env(safe-area-inset-top);width:1px;pointer-events:none"; document.body.append(probe);
  for (const tab of ["input", "calendar", "graph", "records", "settings"]) {
    document.querySelector(`[data-tab="${tab}"]`).click(); await wait(700);
    const strip = getComputedStyle(document.body, "::before");
    if (tab === "input") { scrollTo(0, 0); await wait(400); log(`PAGE inner=${innerWidth}x${innerHeight} safeTop=${probe.offsetHeight} padTop=${getComputedStyle(document.body).paddingTop} fixedTop=${probe.getBoundingClientRect().top} strip=${strip.content}/${strip.height}`); await shot(`${theme}-${tab}-top`); }
    const c = [...document.querySelectorAll(".tab-page button, .tab-page summary, .tab-page h2")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 30 && r.height > 15 && r.top + scrollY > 150; });
    const max = document.documentElement.scrollHeight - innerHeight;
    const e = c.find((e) => e.matches("button") && e.getBoundingClientRect().top + scrollY - 18 <= max) || c[0];
    scrollTo(0, Math.min(max, e.getBoundingClientRect().top + scrollY - 18)); await wait(700);
    log(`SCROLL ${tab} y=${Math.round(scrollY)}/${max} "${e.textContent.trim().slice(0, 12)}" top=${Math.round(e.getBoundingClientRect().top)} inner=${innerHeight} safe=${probe.offsetHeight} strip=${strip.height}`);
    await shot(`${theme}-${tab}`);
    if (theme === "midnight") break;
  }
  if (step === "1") { seed("midnight"); sessionStorage.setItem("step", "2"); return location.reload(); }
  log("DONE");
})();
