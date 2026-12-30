// “怎么用”：六课，每课几屏真界面，圈着这一屏要点的地方。
(() => {
  const { $, clamp, ribbon } = Site;
  const { lang } = document.documentElement, english = lang === "en";
  const places = PLACES[lang];
  const lessons = GUIDE.lessons.map((one) => ({ ...one, steps: one.steps.filter((step) => !english || !step.chinese) }));
  const W = 1200, H = 750;
  const list = $(".course"), screen = $(".screen"), pan = $(".pan", screen), hit = $(".spot", screen);
  const shots = [...screen.querySelectorAll("img")];
  let lesson = 0, step = 0, front = 0, view = { k: 1, x: 0, y: 0 }, target = null;

  const rows = lessons.map((one, i) => {
    const li = document.createElement("li");
    li.innerHTML = `<button class="title" type="button"></button><div class="more"><div><p class="say" aria-live="polite"></p><div class="row"><button class="back" type="button">${Site.say("上一步")}</button><button class="next" type="button"></button><span></span></div></div></div>`;
    $(".title", li).textContent = one.title;
    $(".title", li).addEventListener("click", () => open(i));
    $(".back", li).addEventListener("click", () => (step -= 1, render()));
    $(".next", li).addEventListener("click", next);
    list.append(li);
    return li;
  });
  const src = (one) => `img/ui/${english ? "en/" : ""}${one.shot}.webp`;
  const finished = () => step === lessons[lesson].steps.length - 1;

  const narrow = () => innerWidth <= 1000;
  function open(i, quiet) {
    lesson = i;
    step = 0;
    if (!quiet) history.replaceState(null, "", `#${lessons[i].id}`);
    if (!quiet && narrow()) scrollTo({ top: 0, behavior: "smooth" });
    render();
  }
  function next() {
    if (!finished()) step += 1;
    else if (lesson < lessons.length - 1) return open(lesson + 1);
    else return void (location.href = $(".nav .get-it").href);
    render();
  }

  function render() {
    const { steps } = lessons[lesson], one = steps[step], last = finished();
    rows.forEach((li, i) => {
      li.classList.toggle("now", i === lesson);
      $(".title", li).setAttribute("aria-expanded", i === lesson);
    });
    const li = rows[lesson];
    $(".say", li).textContent = one.say;
    $(".row span", li).textContent = `${step + 1} / ${steps.length}`;
    $(".back", li).disabled = step === 0;
    $(".next", li).textContent = Site.say(!last ? "下一步" : lesson < lessons.length - 1 ? "下一课" : "去下载");
    const image = shots[(front = 1 - front)];
    image.src = src(one);
    image.alt = one.say;
    const show = () => {
      if (shots[front] !== image) return;
      image.classList.add("on");
      shots[1 - front].classList.remove("on");
    };
    image.decode().then(show, show);
    const after = steps[step + 1] ?? lessons[lesson + 1]?.steps[0];
    if (after) new Image().src = src(after);
    const place = places[one.at ?? one.shot] ?? null;
    target = last && !one.at ? null : place; // 最后一步多半是看结果，要点的才圈
    hit.hidden = !target;
    hit.classList.toggle("row", Boolean(target) && row());
    if (target) Object.assign(hit.style, { left: `${target[0]}px`, top: `${target[1]}px`, width: `${target[2]}px`, height: `${target[3]}px` });
    layout();
  }

  /** 大屏整张放进去；窄屏放大一点，把要点的地方挪到中间。 */
  function layout() {
    const w = screen.clientWidth, h = screen.clientHeight;
    const whole = w / W, k = whole > 0.6 ? whole : Math.max(h / H, 0.62);
    const [tx, ty, tw, th] = target ?? [], look = target ? { x: tx + tw / 2, y: ty + th / 2 } : lessons[lesson].look;
    view = { k, x: clamp(w / 2 - look.x * k, w - W * k, 0), y: clamp(h / 2 - look.y * k, h - H * k, 0) };
    Object.assign(pan.style, { width: `${W}px`, height: `${H}px`, transform: `translate(${view.x}px, ${view.y}px) scale(${k})` });
  }
  const row = () => target[2] > 180 && target[2] < 300 && target[3] < 40;
  /** 绸带圈在哪（窗口坐标）：按钮圈中间；长输入框圈右边空着的地方，不挡里面的字。 */
  function ring() {
    const [x, y, w, h] = target, long = w > 300;
    if (row()) return { x: x + w + 20, y: y + h / 2, r: 27 }; // 菜单里的一行自己亮着，圈在行尾，不挡字，也不套进上下几行
    return { x: x + w * (long ? 0.72 : 0.5), y: y + (long ? Math.min(h / 2, 34) : h / 2), r: long ? 38 : clamp(Math.max(w, h) / 2 + 9, 30, 84) };
  }

  hit.addEventListener("click", next);
  screen.addEventListener("click", (event) => {
    if (event.target === hit || !target) return;
    // 点错了地方：圈荡一下，提醒看这里
    const { x, y, r } = ribbon.now;
    for (const side of [-1, 1]) ribbon.touch(x + side * r, y, side * 30, 0);
  });
  addEventListener("keydown", (event) => {
    if (event.key === "ArrowRight") next();
    if (event.key === "ArrowLeft" && step > 0) (step -= 1), render();
  });
  addEventListener("hashchange", () => {
    const i = lessons.findIndex((one) => `#${one.id}` === location.hash);
    if (i >= 0 && i !== lesson) open(i, true);
  });

  const rest = Site.perch($(".guide .perch"), { w: 30, spot: "rest" });
  Site.acts.push({
    el: $(".guide"),
    sky: () => "noon",
    layout,
    place() {
      if (!target) return narrow() ? { ...ribbon.goal, alpha: 0 } : rest();
      const box = screen.getBoundingClientRect(), one = ring(), r = Math.max(one.r * view.k, 26);
      const x = box.x + view.x + one.x * view.k, y = box.y + view.y + one.y * view.k;
      return { spot: `${lesson}-${step}`, x, y, r, w: Math.max(r * 0.2, 7), tail: 1.4, sway: 0.5, stiff: 85, alpha: y > box.top && y < box.bottom ? 1 : 0 };
    },
  });

  // 文字版：不想一屏一屏点的，直接看
  $(".words .all").innerHTML = lessons.map((one) => `<h3>${one.title}</h3><ol>${one.steps.map((s) => `<li>${s.say}</li>`).join("")}</ol>`).join("");
  open(Math.max(0, lessons.findIndex((one) => `#${one.id}` === location.hash)), true);
})();
