// 画布那一段：绸带绕住原图，六个镜头挂在绸带上。按住一张拖到别处，它就插到那儿，别的自己让开，号码跟着换。
(() => {
  const { $, clamp, ribbon, still } = Site;
  const root = $(".board");
  if (!root) return;
  const table = $(".table", root), first = $(".first", root), strip = $(".strip", root), stems = $(".stems", root), hint = $(".try", root);
  const shots = [...root.querySelectorAll(".shot")].map((el) => {
    const NS = "http://www.w3.org/2000/svg", path = document.createElementNS(NS, "path"), dot = document.createElementNS(NS, "circle");
    dot.setAttribute("r", 5.5);
    stems.append(path, dot);
    return { el, box: $("div", el), mark: $("b", el), path, dot, x: 0, y: 0, at: 0, tilt: 0, vx: 0 };
  });
  const foot = ribbon.shape.line[0].y; // 圈底下那根横着的绸带离圆心多远（单位：半径）
  const ring = { x: 0, y: 0, r: 100, w: 30 };
  let line = 0, slots = [], state = still ? "done" : "blank", held = null, top = 3, order = shots.slice();
  if (!still) {
    root.classList.add("armed");
    for (const { el } of shots) el.classList.add("wait");
  }

  function layout() {
    const { W, small } = Site;
    if (small) {
      ring.r = W * 0.27;
      ring.w = ring.r * 0.26;
      ring.x = W / 2;
      ring.y = $(".words", root).offsetHeight + 34 + ring.r + ring.w / 2;
      line = ring.y + foot * ring.r;
      strip.style.top = `${line}px`;
      for (const one of shots) one.el.style.cssText = "--from: -40px";
      table.style.setProperty("--tall", `${line + strip.offsetHeight + 40}px`);
      hint.textContent = Site.say("往左滑，看完六个");
      Object.assign(hint.style, { left: `${W / 2}px`, top: `${line + strip.offsetHeight - 26}px` });
    } else {
      const start = Math.max(W * 0.345, W * 0.315 + 26), step = Math.min((W - 12 - start) / 7, 180), wide = step * 2 - 22; // 一排三张，两排错开半张
      const tall = (wide * 9) / 16, words = $(".words", root).offsetHeight;
      line = words + 44 + tall + 66;
      ring.r = Math.min(W * 0.125, (line - 10) / (foot + 1.18));
      ring.w = ring.r * 0.28;
      ring.x = W * 0.19;
      ring.y = line - foot * ring.r;
      // 单数挂在绸带下面，双数在上面，高低错开一点
      slots = [2, -66, 28, -58, 8, -72].map((gap, i) => ({ x: start + step * i, y: i % 2 ? line + gap - tall : line + 56 + gap }));
      order.forEach((one, i) => {
        Object.assign(one, { wide, tall, ...slots[i], at: slots[i].x + wide / 2 });
        one.el.style.width = `${wide}px`;
        one.el.style.setProperty("--from", i % 2 ? "60px" : "-60px");
      });
      table.style.setProperty("--words", `${start + step}px`);
      table.style.setProperty("--tall", `${line + 58 + tall + 60}px`);
      hint.textContent = Site.say("按住一张，拖拖看");
      Object.assign(hint.style, { left: `${ring.x}px`, top: `${line + 74}px` });
    }
    // 绸带的圈下面收成一个尖，照片下半截也长一点，边都藏在绸带底下
    const half = ring.r - ring.w * 0.2;
    Object.assign(first.style, { width: `${half * 2}px`, height: `${half + ring.r * 1.12}px`, left: `${ring.x - half}px`, top: `${ring.y - half}px` });
    if (!small) for (const one of shots) one.el.style.transform = `translate(${one.x}px, ${one.y}px)`;
  }

  function number() {
    order.forEach((one, i) => {
      if (one.mark.textContent === `${i + 1}`) return;
      one.mark.textContent = i + 1;
      one.mark.classList.remove("new");
      void one.mark.offsetWidth;
      one.mark.classList.add("new");
    });
  }

  for (const one of shots) {
    const { el } = one;
    el.addEventListener("pointerdown", (event) => {
      if (Site.small || state !== "done" || event.button) return;
      el.setPointerCapture(event.pointerId);
      held = { one, dx: event.clientX - one.x, dy: event.clientY - one.y };
      el.style.zIndex = ++top;
      el.classList.add("held");
    });
    el.addEventListener("pointermove", (event) => {
      if (held?.one !== one) return;
      const x = clamp(event.clientX - held.dx, 8, Site.W - one.wide - 8);
      one.vx += x - one.x;
      one.x = x;
      one.y = clamp(event.clientY - held.dy, -40, table.offsetHeight - one.tall);
      hint.classList.add("used");
      // 离哪个位置最近，就插到哪
      const far = slots.map((slot) => Math.abs(slot.x - x)), to = far.indexOf(Math.min(...far));
      if (order[to] === one) return;
      order = order.filter((other) => other !== one);
      order.splice(to, 0, one);
      number();
    });
    const drop = () => {
      if (held?.one !== one) return;
      held = null;
      el.classList.remove("held");
    };
    el.addEventListener("pointerup", drop);
    el.addEventListener("pointercancel", drop);
    el.addEventListener("lostpointercapture", drop);
  }

  /** 绸带绕完圈以后，头画到了多靠右。 */
  function tip() {
    const { flight, points, shape } = ribbon;
    if (!flight?.run) return Infinity;
    const k = Math.round(flight.k ?? 0);
    return k < shape.over ? -Infinity : points[Math.min(k, points.length / 2 - 1) * 2];
  }

  strip.addEventListener("scroll", () => strip.scrollLeft > 40 && hint.classList.add("used"), { passive: true });

  function reveal(active, front) {
    if (state === "done" || (!active && state === "blank")) return;
    if (state === "blank") root.classList.replace("armed", "drawing");
    state = "drawing";
    for (const one of shots) if (front > (Site.small ? 0 : one.at)) one.el.classList.remove("wait");
    if (front < Infinity) return;
    state = "done";
    root.classList.remove("drawing");
  }

  /** 绸带在这些地方有多高：它会荡，挂着的线要跟着。 */
  function heights(xs, off) {
    const { points, shape } = ribbon, base = line;
    return xs.map((x) => {
      let best = 40, y = base;
      for (let i = shape.end; i < points.length / 2; i++) {
        const d = Math.abs(points[i * 2] - x);
        if (d < best) (best = d), (y = points[i * 2 + 1] - off);
      }
      return Math.abs(y - base) < 60 ? y : base;
    });
  }

  let dt = 0;
  const near = (speed) => (still ? 1 : 1 - Math.exp(-dt * speed));
  /** 没被按着的，都往自己的位置走。 */
  function frame(_, passed) {
    dt = passed;
    if (Site.small) return;
    order.forEach((one, i) => {
      if (held?.one === one) return;
      const slot = slots[i];
      one.x += (slot.x - one.x) * near(9);
      one.y += (slot.y - one.y) * near(9);
    });
  }

  function after(active) {
    const front = active ? tip() : Infinity;
    reveal(active, front);
    root.classList.toggle("loose", !active || Boolean(ribbon.flight?.near && ribbon.flight.t < 0.6));
    const view = table.getBoundingClientRect();
    if (view.bottom < 0 || view.top > Site.H) return;
    const { small } = Site;
    if (small) for (const one of shots) {
      const box = one.el.getBoundingClientRect();
      Object.assign(one, { wide: box.width, tall: box.height, x: box.left, y: box.top - view.top, at: box.left + box.width / 2 });
    }
    for (const one of small ? [] : shots) {
      const to = clamp(one.x + one.wide / 2, ring.x + ring.r + 30, Site.W - 16);
      one.at += (to - one.at) * near(11); // 挂钩慢半拍跟上来
      one.tilt += (clamp(one.vx * 0.5, -7, 7) - one.tilt) * near(9);
      one.vx *= 1 - near(13);
      one.el.style.transform = `translate(${one.x}px, ${one.y}px) rotate(${one.tilt.toFixed(2)}deg)`;
    }
    const ys = heights(shots.map((one) => one.at), view.top);
    shots.forEach((one, i) => {
      const up = one.y + one.tall / 2 < ys[i], x = one.x + one.wide / 2, y = up ? one.y + one.tall : one.y, gap = up ? ys[i] - y : y - ys[i];
      const show = gap > 6 && front > one.at && one.at > -20, mid = (y + ys[i]) / 2;
      one.path.style.display = one.dot.style.display = show ? "" : "none";
      if (!show) return;
      one.path.setAttribute("d", `M${one.at} ${ys[i]}C${one.at} ${mid} ${x} ${mid} ${x} ${y}`);
      one.dot.setAttribute("cx", one.at);
      one.dot.setAttribute("cy", ys[i]);
    });
  }

  Site.acts.push({
    el: root,
    layout,
    frame,
    after,
    from: 0.5,
    sky: () => "noon",
    rides: () => true,
    wind: 0.32,
    place() {
      const box = table.getBoundingClientRect();
      return { spot: "board", x: ring.x, y: box.top + ring.y, r: ring.r, w: ring.w };
    },
  });
})();
