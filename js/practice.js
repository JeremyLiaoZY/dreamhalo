// 练一遍：照着系统真的会弹的那几个窗口，先点一遍。绸带圈住下一步要点的地方。
(() => {
  const { $, clamp } = Site;
  const desk = $(".desk"), tell = $(".tell p"), count = $(".tell span"), again = $(".tell button");
  const pane = (name) => $(`[data-pane="${name}"]`, desk);

  const lessons = {
    mac: [
      { pane: "dmg", hit: "#app-icon", say: "把造梦舱拖进右边的“应用程序”。点一下也行。" },
      { pane: "apps", hit: "#app-open", say: "打开“应用程序”，双击造梦舱。" },
      { pane: "alert", hit: "#alert-ok", say: "系统说无法验证它。点“完成”。", not: { "#alert-trash": "这个会把它删掉。点“完成”就好。" } },
      { pane: "settings", hit: "#open-anyway", say: "打开“系统设置”里的“隐私与安全性”，滑到“安全性”，点“仍要打开”。" },
      { pane: "password", hit: "#password-ok", say: "真正安装时，这里要输开机密码。现在不用输，点“好”。" },
      { pane: "done", say: "就这样，以后双击直接打开。" },
    ],
    win: [
      { pane: "file", hit: "#file-open", say: "双击下载好的文件。" },
      { pane: "smart", hit: "#smart-more", say: "弹出蓝色的窗口，先点“更多信息”。", not: { "#smart-no": "点了这个就不装了。先点“更多信息”。" } },
      { pane: "smart", open: true, hit: "#smart-run", say: "下面多出一个“仍要运行”，点它。", not: { "#smart-no": "点了这个就不装了。点旁边的“仍要运行”。" } },
      { pane: "setup", hit: "#setup-next", say: "一路点“下一步”。" },
      { pane: "done", say: "就这样，以后从桌面上直接打开。" },
    ],
  };
  let which = Site.windows ? "win" : "mac", index = 0, target = null, timer = 0;

  function render() {
    const steps = lessons[which], step = steps[index];
    for (const el of desk.querySelectorAll(".pane")) el.classList.toggle("on", el.dataset.pane === step.pane);
    pane("smart").classList.toggle("open", Boolean(step.open));
    for (const el of desk.querySelectorAll("button")) el.tabIndex = el.closest(".pane").classList.contains("on") ? 0 : -1;
    target = step.hit ? $(step.hit, desk) : $("img", pane("done"));
    tell.textContent = Site.say(step.say);
    count.textContent = `${index + 1} / ${steps.length}`;
    again.hidden = index < steps.length - 1;
    for (const button of document.querySelectorAll(".which button")) button.setAttribute("aria-pressed", button.dataset.which === which);
    for (const el of document.querySelectorAll("[data-for]")) el.hidden = el.dataset.for !== which;
  }
  const next = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      index = Math.min(index + 1, lessons[which].length - 1);
      render();
    }, 160);
  };
  desk.addEventListener("click", (event) => {
    const button = event.target.closest("button"), step = lessons[which][index];
    if (!button || !step.hit) return;
    if (button === target) return button.id === "app-icon" ? drop() : next();
    for (const [query, words] of Object.entries(step.not ?? {})) {
      if (!button.matches(query)) continue;
      tell.textContent = Site.say(words);
      const shaken = button.closest(".pane");
      shaken.classList.remove("shake");
      void shaken.offsetWidth;
      shaken.classList.add("shake");
    }
  });
  Site.learn = (system) => {
    which = system;
    index = 0;
    reset();
    render();
  };
  for (const button of document.querySelectorAll(".which button")) button.addEventListener("click", () => Site.learn(button.dataset.which));
  again.addEventListener("click", () => {
    index = 0;
    reset();
    render();
  });

  /* 把图标拖进文件夹 */
  const icon = $("#app-icon"), folder = $("#app-folder");
  const reset = () => Object.assign(icon.style, { transition: "", transform: "", opacity: "" });
  function drop() {
    const a = icon.getBoundingClientRect(), b = folder.getBoundingClientRect(), now = new DOMMatrix(getComputedStyle(icon).transform);
    icon.style.transition = "transform .45s cubic-bezier(.3,.1,.3,1), opacity .2s .35s";
    icon.style.transform = `translate(${now.e + b.x + b.width / 2 - a.x - a.width / 2}px, ${now.f + b.y - a.y}px) scale(.4)`;
    icon.style.opacity = 0;
    clearTimeout(timer);
    timer = setTimeout(() => {
      index = 1;
      render();
      reset();
    }, 620);
  }
  icon.addEventListener("pointerdown", (event) => {
    if (index !== 0 || which !== "mac") return;
    const from = { x: event.clientX, y: event.clientY };
    let moved = false;
    icon.setPointerCapture(event.pointerId);
    icon.classList.add("held");
    const move = (e) => {
      moved ||= Math.hypot(e.clientX - from.x, e.clientY - from.y) > 6;
      icon.style.transform = `translate(${e.clientX - from.x}px, ${e.clientY - from.y}px)`;
    };
    const up = (e) => {
      icon.removeEventListener("pointermove", move);
      icon.classList.remove("held");
      if (!moved) return;
      const b = folder.getBoundingClientRect(), near = e.clientX > b.left - 40 && e.clientX < b.right + 40 && e.clientY > b.top - 40 && e.clientY < b.bottom + 40;
      if (near) drop();
      else {
        icon.style.transition = "transform .4s";
        icon.style.transform = "";
        tell.textContent = Site.say("再往右一点，放到“应用程序”上面。");
      }
    };
    icon.addEventListener("pointermove", move);
    icon.addEventListener("pointerup", up, { once: true });
    icon.addEventListener("pointercancel", up, { once: true });
  });

  Site.acts.push({
    el: $(".practice"),
    sky: () => "noon",
    from: 0.5,
    rides: () => true,
    place() {
      const box = target.getBoundingClientRect(), view = desk.getBoundingClientRect(), done = index === lessons[which].length - 1;
      const wide = !done && box.width > box.height * 2.4; // 又宽又扁的按钮，圈住字就行，别挡住上下
      const r = done ? box.width * 0.74 : wide ? 34 : clamp(Math.max(box.width, box.height) / 2 + 12, 40, 76);
      const seen = view.bottom > 60 && view.top < Site.H - 80 ? 1 : 0;
      return { spot: seen ? `${which}-${index}` : "away", run: seen && Site.ribbon.goal.spot === "away", x: box.x + box.width / 2, y: box.y + box.height / 2, r, w: r * (done ? 0.3 : 0.17), tail: done ? 14 : wide ? 0.6 : 1.5, sway: 0.5, alpha: seen, stiff: 95 };
    },
  });
  render();
})();
