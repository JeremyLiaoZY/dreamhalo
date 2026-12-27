// 数一数每天多少人来、多少人点了下载：同一个浏览器一天只报一次，只报“有人来了”，不报是谁（docs/40）。
// 报不上去也不影响页面和下载。网页里排在最前面、不等别的（async）：网慢的人没等全页面就走了，也算来过。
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
  addEventListener("click", ({ target }) => {
    const link = target.closest?.("a[data-os]");
    if (link) tell(link.dataset.os);
  });
})();
