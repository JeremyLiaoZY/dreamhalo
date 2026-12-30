// 首页中间那个长镜头：照片飞进灵感库 → 一张放大到整屏 → 圈一点 → 写一句 → 新画面从圈里长出来。
(() => {
  const { $, clamp, ease, mix, still, ribbon, pointer } = Site;
  const { tiles, scenes } = SITE;
  const english = document.documentElement.lang === "en";
  const root = $(".stage"), gather = $(".gather"), head = $(".gather .head"), frameBox = $(".window");
  const zoom = $(".zoom"), look = $(".look"), steps = [...document.querySelectorAll(".steps li")];
  const pick = $(".pick"), base = $(".photo.dim"), clear = $(".photo.clear"), made = $(".photo.new");
  const origin = $(".origin"), touch = $(".touch"), tag = $(".tag"), box = $(".ask-box");
  const line = $(".line"), go = $(".go"), chips = $(".chips"), albums = $(".albums");
  const IMAGE = { w: 1672, h: 941 };
  const photo = (name) => `img/pick/${name}.webp`;
  const SLOW = 0.55; // 这一段滚走时，照片只走一半多一点

  /* —— 收一张 —— */
  const cards = tiles.map((tile, i) => {
    const el = document.createElement("button");
    el.className = "tile";
    el.type = "button";
    el.setAttribute("aria-label", Site.say("看看造梦舱怎么拆“{title}”", tile));
    el.innerHTML = `<img src="img/tile/${tile.name}.webp" alt="" decoding="async">${i === 1 ? `<i>${Site.say("点开看看")}</i>` : ""}`;
    el.addEventListener("click", () => {
      gather.classList.add("touched");
      openLook(i);
    });
    gather.append(el);
    const turn = i * 2.39996 + 0.6; // 黄金角，散得匀
    return { el, tile, turn, far: 0.62 + 0.38 * ((i * 7) % 5) / 4, tilt: (((i * 37) % 23) - 11) * 1.1, grow: 1.02 + ((i * 13) % 7) / 16 };
  });
  let win = {}, area = {}, home = 0; // home：这一段从整页的哪里开始

  function layout() {
    const { W, H, small } = Site;
    home = H * 0.95; // 首页停住的那一段，和 main.js 里的 HOLD 对着
    const w = small ? W - 28 : Math.min(1440, H * 1.33, W * 0.86), top = small ? H * 0.29 : Math.max(H * 0.28, 200);
    const columns = small || W < H ? 3 : W > 1000 ? 5 : 4, pad = small ? 14 : 24, gap = small ? 8 : 12;
    const cw = (w - pad * 2 - gap * (columns - 1)) / columns, ends = Array(columns).fill(small ? 148 : 156);
    for (const card of cards) {
      const c = ends.indexOf(Math.min(...ends)), ch = cw / card.tile.ratio;
      Object.assign(card, { w: cw, h: ch, x: (W - w) / 2 + pad + c * (cw + gap), y: top + ends[c] });
      ends[c] += ch + gap;
    }
    // 窗口最多高到最短的那一列，底下不空出一截
    const h = Math.min(H * (small ? 0.62 : 0.66), H - top - 28, Math.min(...ends) - gap - 8);
    win = { x: (W - w) / 2, y: top, w, h };
    Object.assign(frameBox.style, { left: `${win.x}px`, top: `${win.y}px`, width: `${w}px`, height: `${h}px` });
    Object.assign(look.style, { left: `${win.x}px`, top: `${win.y}px`, width: `${w}px`, height: `${h}px` });
    Object.assign(head.style, { left: `${win.x}px`, bottom: `${H - win.y + 20}px`, width: `${small ? w : w * 0.62}px` });
    for (const card of cards) {
      card.over = clamp(card.y + card.h - (win.y + h), 0, card.h);
      Object.assign(card.el.style, { width: `${card.w}px`, height: `${card.h}px` });
      card.el.tabIndex = card.over > card.h * 0.8 ? -1 : 0;
    }
    // 圈一点的时候，照片铺到哪：大屏铺满；手机上留出下面的输入框
    area = { w: W, h: small ? H - box.offsetHeight + 26 : H };
    place();
  }

  function fly(t, now) {
    const { W, H } = Site;
    // 从下面被风卷上来，绕一道弧，翻几下，落进自己那一格
    cards.forEach((card, i) => {
      const p = still ? Number(t > 0.27) : clamp((t - ((i * 7) % cards.length) * 0.022) / 0.66), e = 1 - (1 - p) ** 2.2, a = 1 - e, c = Math.cos(card.turn), s = Math.sin(card.turn);
      const start = [W / 2 + c * W * 0.5 - card.w / 2, H * (1.12 + 0.3 * card.far)], bend = [W / 2 + c * W * 0.8 * card.far - card.w / 2, H * (0.3 + s * 0.42 * card.far) - card.h / 2];
      const gone = card.over > card.h * 0.7, goal = [card.x, gone ? H * 1.3 : card.y]; // 窗口里放不下的：飘上来看一眼，又落下去
      if (gone) bend[1] -= H * 0.35;
      const way = (k) => a * a * start[k] + 2 * a * e * bend[k] + e * e * goal[k];
      const x = way(0) + (pointer.x - W / 2) * 0.05 * card.far * a, y = way(1) + ((pointer.y - H / 2) * 0.05 * card.far + Math.sin(now / 1300 + i) * 9) * a;
      const air = a ** 0.8, turn = p * 7 + i * 1.7 + Math.sin(now / 1700 + i) * 0.25;
      card.el.style.transform = `translate(${x}px, ${y}px) perspective(1100px) rotateX(${Math.cos(turn * 0.8) * 34 * air}deg) rotateY(${Math.sin(turn) * 46 * air}deg) rotate(${(card.tilt * 1.5 + Math.sin(turn * 1.3) * 7) * air}deg) scale(${mix(card.grow * (Site.small ? 1.2 : 1.1), 1, e)})`;
      card.el.style.visibility = p > 0 && !(gone && p === 1) ? "inherit" : "hidden";
      // 露不全的：落定时才裁
      card.el.style.clipPath = card.over && !gone ? `inset(0 0 ${card.over * e ** 6}px 0 round 8px)` : "";
    });
    // 窗口像一块板子，从下面立起来接住照片
    const shown = clamp((t - 0.27) / 0.44), up = 1 - (1 - shown) ** 2.6;
    frameBox.style.visibility = shown ? "inherit" : "hidden";
    frameBox.style.transform = still ? "" : `perspective(1500px) translateY(${(1 - up) * (H - win.y + 40)}px) rotateX(${(1 - up) * 44}deg)`;
    const said = still ? Number(shown > 0) : ease(clamp((t - 0.58) / 0.3));
    head.style.visibility = said ? "inherit" : "hidden";
    head.style.maskImage = head.style.webkitMaskImage = said < 1 ? `linear-gradient(90deg, #000 ${said * 120 - 20}%, transparent ${said * 120}%)` : ""; // 从左往右写出来
  }

  /* 点开一张，看造梦舱拆出来的话 */
  function openLook(i) {
    const { tile } = cards[i];
    $("figure img", look).src = `img/tile/${tile.name}.webp`;
    $("figure img", look).alt = tile.title;
    $("figure", look).style.setProperty("--photo", `url("../img/tile/${tile.name}.webp")`);
    $(".why", look).textContent = tile.why;
    for (const key of ["light", "frame", "tip"]) $(`[data-part="${key}"]`, look).textContent = tile[key].replace(/[。；.]?$/, english ? "." : "。");
    $(".colors", look).innerHTML = tile.swatches.map((c) => `<i style="background:${c}"></i>`).join("");
    look.classList.add("on");
    $(".close", look).focus({ preventScroll: true });
  }
  const closeLook = () => look.classList.remove("on");
  $(".close", look).addEventListener("click", closeLook);
  addEventListener("keydown", (event) => event.key === "Escape" && closeLook());

  /* —— 圈一点 —— */
  const at = { scene: 0, spot: 0, mode: "look", from: null, grow: 0, typed: 0, asked: false, hands: false, shown: false };
  const spots = () => scenes[at.scene].spots;
  /** 照片铺满这块地方时的大小和位置；竖屏上左右平移，让 focus 那一处在中间。 */
  function fit(focus = 0.5) {
    const k = Math.max(area.w / IMAGE.w, area.h / IMAGE.h), w = IMAGE.w * k, h = IMAGE.h * k;
    return { w, h, x: clamp(area.w / 2 - focus * w, area.w - w, 0), y: (area.h - h) / 2 };
  }
  const dots = () => [...touch.children];
  const put = (el, box) => Object.assign(el.style, { width: `${box.w}px`, height: `${box.h}px`, transform: `translate(${box.x}px, ${box.y}px)` });
  const pan = { x: null };
  function place() {
    if (!area.w) return; // 还没量过窗口
    const spot = spots()[at.spot], want = fit(spot.x);
    pan.x = pan.x === null || !Site.small ? want.x : pan.x;
    put(made, fit(spot.look));
  }
  /** 某一处圈在屏幕上的位置。 */
  function ringAt(spot) {
    const box = { ...fit(spot.x), x: pan.x ?? 0 }, r = spot.r * box.h;
    return { x: box.x + spot.x * box.w, y: box.y + spot.y * box.h, r: r + r * 0.2, w: r * 0.4 };
  }
  const corner = () => {
    const r = Site.small ? 46 : 72, wide = Site.W > 1120;
    return { x: Site.small ? 66 : wide ? 132 : 108, y: wide ? Site.H - 132 : area.h - (Site.small ? 78 : 330), r, w: r * 0.34 };
  };

  scenes.forEach((scene, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-label", Site.say("换成{title}那张", scene));
    button.innerHTML = `<img src="img/tile/${scene.name}.webp" alt="">`;
    button.addEventListener("click", () => (hands(), show(i)));
    albums.append(button);
  });
  const hands = () => {
    at.hands = true;
    clearTimeout(at.timer);
  };
  function show(index) {
    at.scene = index;
    at.spot = 0;
    at.mode = "look";
    pan.x = null;
    for (const el of [base, clear]) el.src = photo(scenes[index].name);
    chips.replaceChildren(...spots().map((spot, k) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = spot.label;
      button.addEventListener("click", () => (hands(), choose(k)));
      new Image().src = photo(spot.name); // 先取回来，圈下去就有
      return button;
    }));
    // 照片上能点的地方，各标一个小圆点；鼠标靠近，它就说出名字
    touch.replaceChildren(...spots().map((spot) => {
      const dot = document.createElement("i");
      dot.innerHTML = `<b>${spot.label}</b>`;
      return dot;
    }));
    back();
  }
  function back() {
    at.mode = "look";
    clearTimeout(at.timer);
    pick.classList.remove("made");
    made.style.transition = "opacity .45s";
    made.style.opacity = 0;
    origin.classList.remove("on");
    line.textContent = Site.say("点照片上喜欢的地方，或者点上面的字");
    line.className = "line empty";
    go.disabled = true;
    go.textContent = Site.say("开始");
    place();
    mark();
  }
  function mark() {
    [...chips.children].forEach((b, k) => b.setAttribute("aria-pressed", at.mode !== "look" && k === at.spot));
    [...albums.children].forEach((b, k) => b.setAttribute("aria-pressed", k === at.scene));
  }
  function choose(k) {
    if (at.mode !== "look") back();
    at.spot = k;
    at.mode = "write";
    place();
    mark();
    const { say } = spots()[k];
    at.asked = false;
    line.className = "line writing";
    line.textContent = "";
    at.typed = 0;
    const type = () => {
      write(at.typed + 1);
      if (at.typed < say.length) at.timer = setTimeout(type, 38);
    };
    // 绸带先飘过去圈好，再写字
    const begin = () => (ribbon.flight ? (at.timer = setTimeout(begin, 60)) : type());
    at.timer = setTimeout(begin, 260);
  }
  /** 写到第几个字。写完了，歇一口气就出画面。 */
  function write(n) {
    const { say } = spots()[at.spot];
    if (at.typed >= say.length || n <= at.typed) return;
    at.typed = Math.min(n, say.length);
    line.textContent = say.slice(0, at.typed);
    if (at.typed < say.length) return;
    clearTimeout(at.timer);
    line.className = "line";
    go.disabled = false;
    at.timer = setTimeout(reveal, 420);
  }
  function reveal() {
    const spot = spots()[at.spot];
    clearTimeout(at.timer);
    if (at.asked) return;
    if (ribbon.flight) return void (at.timer = setTimeout(reveal, 60)); // 还没圈好
    at.asked = true;
    made.src = photo(spot.name);
    made.alt = spot.say;
    go.disabled = true;
    const start = () => {
      if (at.mode !== "write") return; // 等图的时候又换了别的
      put(made, fit(spot.look));
      made.style.transition = "none";
      made.style.opacity = 1;
      at.from = { ...ribbon.now };
      at.grow = 0;
      at.mode = "grow";
    };
    made.decode().then(start, start);
  }
  function settle() {
    const spot = spots()[at.spot], photoBox = fit(spot.x), to = corner(), inner = to.r - to.w / 2 + 1;
    const k = inner / (spot.r * photoBox.h), image = $("img", origin);
    image.src = `img/tile/${scenes[at.scene].name}.webp`;
    Object.assign(image.style, { width: `${photoBox.w * k}px`, left: `${inner - spot.x * photoBox.w * k}px`, top: `${inner - spot.y * photoBox.h * k}px` });
    Object.assign(origin.style, { width: `${inner * 2}px`, height: `${inner * 2}px` });
    at.mode = "made";
    pick.classList.add("made");
    made.style.clipPath = "";
    go.textContent = Site.say("再圈一点");
    go.disabled = false;
    ribbon.jump({ ...to, x: -to.r * 5, spot: "outside" }); // 从画面外飘进来
    mark();
  }
  go.addEventListener("click", () => {
    hands();
    if (at.mode === "made") back();
    else if (at.mode === "write") reveal();
  });

  const nearest = () => {
    let best = 0, gap = Infinity;
    spots().forEach((spot, k) => {
      const ring = ringAt(spot), d = Math.hypot(ring.x - pointer.x, ring.y - pointer.y) / ring.r;
      if (d < gap) [best, gap] = [k, d];
    });
    return { k: best };
  };
  /** 出来以后，鼠标在不在左下角那个小圆上（点它回到原来那张）。 */
  const onOrigin = () => Math.hypot(ribbon.now.x - pointer.x, ribbon.now.y - pointer.y) < ribbon.now.r + ribbon.now.w;
  let over = false;
  touch.addEventListener("pointermove", (event) => (over = event.pointerType === "mouse"));
  touch.addEventListener("pointerleave", () => (over = false));
  touch.addEventListener("click", (event) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    const { k } = nearest();
    if (at.mode === "made" ? !onOrigin() : at.mode === "grow" || (at.mode === "write" && k === at.spot)) return;
    hands();
    if (at.mode === "made") back();
    else choose(k);
  });

  /* —— 这一幕每一帧 —— */
  let stage = 0; // 0 收 1 圈
  function frame(now, dt) {
    const { H, W } = Site, s = Site.glide - home; // 收、放大这两段画面是停住的，用磨平过的滚动
    if (scrollY > root.offsetHeight) return void (gather.style.visibility = "hidden", document.body.classList.remove("showing")); // 直接跳到后面去的，也收干净
    const t = clamp((s + H * 0.62) / (H * 0.92)), z = clamp((s - H * 0.62) / (H * 0.8)), e = ease(z);
    gather.style.transform = z && !still ? `scale(${1 - e * 0.07})` : ""; // 照片放大时，后面的往后退
    gather.style.visibility = z >= 1 || t <= 0 ? "hidden" : "visible";
    gather.classList.toggle("settled", t > 0.95 && z === 0);
    if (z < 1) fly(t, now);
    if (z > 0 && look.classList.contains("on")) closeLook();
    // 第一张放大到整屏
    const hero = cards[0], lift = still ? 0 : Math.sin(Math.PI * e); // 先拿起来，再凑到眼前
    zoom.style.visibility = z > 0 && z < 1 ? "visible" : "hidden";
    if (z > 0 && z < 1) {
      const end = fit(spots()[at.spot].x), image = $("img", zoom);
      Object.assign(zoom.style, { left: `${mix(hero.x, 0, e)}px`, top: `${mix(hero.y, 0, e) - lift * H * 0.05}px`, width: `${mix(hero.w, area.w, e)}px`, height: `${mix(hero.h, area.h, e)}px`, borderRadius: `${mix(8, 0, e)}px`, transform: `perspective(1600px) rotateX(${lift * 7}deg) rotate(${lift * -2.4}deg)` });
      image.style.objectPosition = `${area.w - end.w < -1 ? mix(50, (end.x / (area.w - end.w)) * 100, e) : 50}% 50%`;
      if (at.scene !== 0) show(0);
    }
    const on = z >= 1;
    pick.style.visibility = on ? "visible" : "hidden";
    touch.style.visibility = on ? "visible" : "hidden";
    const leaving = root.offsetHeight - H - scrollY; // 快滚出去了
    box.classList.toggle("on", on);
    if (on && !at.shown) {
      at.shown = true;
      if (!at.hands) at.timer = setTimeout(() => at.mode === "look" && !at.hands && choose(0), 1100);
    }
    stage = on ? 1 : 0;
    document.body.classList.toggle("showing", t > 0.5 && leaving > -H * 0.1);
    $(".steps").classList.toggle("on", t > 0.5 && leaving > -H * 0.1);
    const step = !on ? 0 : { look: 1, write: 2, grow: 3, made: 3 }[at.mode];
    steps.forEach((li, i) => (i === step ? li.setAttribute("aria-current", "step") : li.removeAttribute("aria-current")));
    if (!on) return void tag.classList.remove("on");
    // 滚得快的人也要看到结果：滚过四分之一屏开始写，八成写完，一屏多一点一定长满。时间和滚动，谁快听谁的
    const p = at.hands ? 0 : (s - H * 1.42) / H;
    if (p > 0.25 && at.mode === "look") {
      clearTimeout(at.timer);
      choose(0);
    }
    if (at.mode === "write") {
      write(Math.floor(clamp((p - 0.25) / 0.5) * spots()[at.spot].say.length));
      if (p > 0.8) reveal();
    }

    // 照片左右平移（竖屏），圈里的那块亮着
    const want = fit(spots()[at.spot].x);
    const was = pan.x ?? want.x;
    pan.x = still ? want.x : was + (want.x - was) * (1 - Math.exp(-dt * 5));
    if (ribbon.flight) ribbon.flight.from.x += pan.x - was; // 照片在挪，旧圈跟着照片
    const photoBox = { ...want, x: pan.x };
    put(base, photoBox);
    put(clear, photoBox);
    clear.style.visibility = at.mode === "made" ? "hidden" : ""; // 不写 visible：往上滑走时要跟着外层一起藏，不然会留在首页的圈里
    at.photo = photoBox;
    // 鼠标一直是鼠标：能点的地方是小手，圈只在点了以后才过去
    const free = at.mode === "look" || at.mode === "write", near = over && free ? nearest().k : -1;
    dots().forEach((dot, k) => {
      const spot = spots()[k];
      dot.style.transform = `translate(${photoBox.x + spot.x * photoBox.w}px, ${photoBox.y + spot.y * photoBox.h}px)`;
      dot.classList.toggle("on", free && k !== at.spot);
      dot.classList.toggle("near", k === near);
    });
    touch.style.cursor = (free && near !== (at.mode === "write" ? at.spot : -1)) || (at.mode === "made" && over && onOrigin()) ? "pointer" : "default";
    if (at.mode === "grow") {
      at.grow = still ? 1 : clamp(Math.max(at.grow + dt / 1.15, (p - 0.85) / 0.45));
      if (at.grow >= 1) settle();
    }
  }

  /** 绸带画好以后：圈里露出来的那块、旁边的字、左下角的小圆，都照它最新的位置摆。 */
  function after(active) {
    if (!stage || !at.photo) return;
    pick.classList.toggle("away", !active);
    if (!active) return void tag.classList.remove("on");
    const { H, W } = Site, ring = ribbon.loop, spot = spots()[at.spot], leaving = root.offsetHeight - H + root.getBoundingClientRect().top;
    const drop = Math.min(0, leaving), sink = drop * SLOW; // 这一幕跟着页面往上走了多少；照片走得慢一些，下一段像帘子一样盖上来
    pick.style.transform = drop ? `translateY(${sink - drop}px)` : "";
    clear.style.clipPath = ribbon.hole(at.photo.x, at.photo.y + sink, 4);
    clear.style.opacity = ring.closed;
    origin.classList.toggle("on", at.mode === "made" && ring.closed > 0.6);
    if (at.mode === "grow") {
      const box = fit(spot.look);
      made.style.clipPath = ribbon.hole(box.x, box.y + sink, ring.w / 3);
    }
    const y = ring.y - drop;
    const named = at.mode !== "grow" && ring.closed > 0.9 && ribbon.flight?.t !== 0;
    if (named) tag.textContent = at.mode === "made" ? Site.say("从{label}来的", spot) : spot.label;
    tag.classList.toggle("on", named);
    const reach = ring.r + ring.w / 2, right = ring.x + reach + 14, side = right + tag.offsetWidth > W - 8, left = ring.x - reach - 14 - tag.offsetWidth;
    if (at.mode === "made") tag.style.transform = `translate(${Math.max(10, ring.x - tag.offsetWidth / 2)}px, ${y - ring.r - 58}px)`;
    else if (Site.small || (side && left < 8)) tag.style.transform = `translate(${clamp(ring.x - tag.offsetWidth / 2, 8, W - tag.offsetWidth - 8)}px, ${y + reach + 8}px)`;
    else tag.style.transform = `translate(${side ? left : right}px, ${y - 20}px)`;
    origin.style.transform = `translate(${ring.x - origin.offsetWidth / 2}px, ${ring.y - sink - origin.offsetHeight / 2}px)`;
  }

  Site.acts.push({
    el: root,
    layout,
    frame,
    after,
    top: () => home - Site.glide,
    rides: () => (root.getBoundingClientRect().bottom < Site.H ? SLOW : 0),
    sky: () => "noon",
    from: 0,
    place(now) {
      const { H, W, small } = Site, top = home - Site.glide;
      if (!stage) {
        // 在灵感库后面露出半个圈，像太阳从后面升起来
        const r = small ? W * 0.15 : Math.min(H * 0.17, win.w * 0.13);
        const y = win.y + H * 0.3 * (1 - ease(clamp((0.5 - top / H) / 0.5))); // 绸带先从低处跑进来，绕好了再升到窗口后面
        return { spot: "shelf", x: win.x + win.w - r * (small ? 1.3 : 1.7), y: y + r * (small ? 0.5 : -0.1), r, w: r * 0.5, sun: 1 };
      }
      const lift = Math.min(0, root.getBoundingClientRect().bottom - H) * SLOW;
      if (at.mode === "grow") {
        const box = fit(spots()[at.spot].look), e = at.grow ** 2.2;
        const far = Math.hypot(Math.max(at.from.x, W - at.from.x), Math.max(at.from.y, area.h - at.from.y)) + 40;
        return { spot: "grow", x: at.from.x, y: at.from.y, r: mix(at.from.r, Math.max(far, box.h * 0.5), e), w: mix(at.from.w, at.from.w * 1.6, e), exact: true, sway: 0, tail: 1.3 };
      }
      if (at.mode === "made") {
        const to = corner();
        return { ...to, spot: "corner", y: to.y + lift, stiff: 60, sway: 0.4, tail: 1.6 };
      }
      const ring = ringAt(spots()[at.spot]), beat = at.mode === "write" ? 1 + Math.sin(now / 170) * 0.018 : 1;
      return { ...ring, spot: `${at.scene}-${at.spot}`, y: ring.y + lift, r: ring.r * beat, stiff: 80, sway: 0.5, tail: 1.3 };
    },
  });
  show(0);
})();
