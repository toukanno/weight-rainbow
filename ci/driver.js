// CI only: open the app in Japanese and report what the page sees.
(() => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  addEventListener("error", e => console.log("DRIVER JSERROR " + e.message));
  addEventListener("unhandledrejection", e => console.log("DRIVER JSERROR " + e.reason));
  (async () => {
    for (let i = 0; i < 100 && !document.querySelector("button"); i++) await wait(200);
    [...document.querySelectorAll("button")].find(b => b.textContent.includes("日本語"))?.click();
    await wait(1500); scrollTo(0, 0); await wait(300);
    const p = document.createElement("div"); p.style.cssText = "position:fixed;height:env(safe-area-inset-top);width:1px"; document.body.append(p);
    const nav = document.querySelector(".bottom-nav")?.getBoundingClientRect();
    console.log(`DRIVER PAGE inner=${innerWidth}x${innerHeight} safeTop=${p.offsetHeight} bodyPadTop=${getComputedStyle(document.body).paddingTop} scrollY=${scrollY} docHeight=${document.documentElement.scrollHeight} navTop=${nav?.top} navBottom=${nav?.bottom}`);
    console.log("DRIVER READY");
  })();
})();
