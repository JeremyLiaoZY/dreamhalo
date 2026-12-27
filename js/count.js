// 数一数每天多少人来、多少人点了下载：同一个浏览器一天只报一次，只报“有人来了”，不报是谁（docs/40）。
// 报不上去也不影响页面和下载。
(() => {
  if (location.hostname !== "zaomengcang.top" || navigator.webdriver) return; // 本机看样子、自动检查的不算
  const tell = (what) => {
    try {
      const key = `told-${what}`, today = new Date(Date.now() + 8 * 3_600_000).toISOString().slice(0, 10); // 北京时间
      if (localStorage.getItem(key) === today) return;
      if (navigator.sendBeacon("https://buy.zaomengcang.top/api/tally", what)) localStorage.setItem(key, today);
    } catch {} // 不让网站存东西的浏览器：分不清是不是同一个人，就不数
  };
  tell("open");
  for (const link of document.querySelectorAll("[data-os]")) link.addEventListener("click", () => tell(link.dataset.os));
})();
