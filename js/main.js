// 导演：看现在滚到哪一幕，告诉绸带该圈在哪，天空该是什么颜色。每一幕自己登记在 Site.acts 里。
(() => {
  const $ = (query, from = document) => from.querySelector(query);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = (t) => t * t * (3 - 2 * t);
  const mix = (a, b, t) => a + (b - a) * t;
  const body = document.body;
  const ribbon = new Ribbon($("#ribbon"), { still });
  const Site = (window.Site = {
    $, still, clamp, ease, mix, ribbon,
    // 每一幕：el 哪一段，place 绸带该在哪，sky 天色，rides 绸带是不是跟着内容一起滚，
    // frame 每帧先做的事，after 绸带画完以后做的事（要用绸带最新位置的）
    acts: [],
    each: [], // 每帧都要做、不归哪一幕管的事
    pointer: { x: innerWidth / 2, y: innerHeight / 2, at: -1e9 },
    W: innerWidth, H: innerHeight, small: innerWidth <= 760,
    glide: scrollY, // 滚到哪了，磨平过的：鼠标滚轮一格一格跳，画面不跟着跳
  });

  // 脚本里要写到页面上的话：中文页原样，英文页查 en.js（scripts/build-site-english 从 docs/下载页/英文.json 生成）
  Site.say = (words, parts = {}) => (window.EN?.[words] ?? words).replace(/\{(\w+)\}/g, (_, name) => parts[name]);

  // 一个占位的圆圈：绸带跟着它走
  Site.perch = (el, more = {}) => () => {
    const box = el.getBoundingClientRect(), r = box.width / 2;
    return { x: box.left + r, y: box.top + r, r, w: r * 0.5, sun: 1, ...more };
  };

  const sun = $(".sun"), hint = $(".hint"), nav = $(".nav");
  const HOLD = 0.95; // 首页停住多久（几屏），和 home.css 里 .hero 的高度对着
  const light = { alpha: 0, rise: 0 };
  let topSky = "morning";

  /* 第一幕：开头 */
  const heroPlace = () => {
    const { W, H, small } = Site;
    const narrow = W <= 1000; // 和 home.css 里名字、按钮的左边对着
    const r = small ? Math.min(H * 0.15, W * 0.31) : Math.min(H * 0.225, W * (narrow ? 0.165 : 0.18));
    return { x: small ? W / 2 : W * (narrow ? 0.265 : 0.3), y: small ? H * 0.205 : H * 0.315, r, w: r * 0.54, sun: 1 };
  };
  if ($(".hero")) Site.acts.push({
    el: $(".hero"),
    sky: () => (Site.glide > Site.H * 0.6 ? "noon" : topSky),
    // 画面停住，由滚动来抽这根绸带：旧圈解开，新圈在灵感库后面绕起来
    place: (now) => {
      const y = Site.glide / Site.H, t = clamp(y / (HOLD - 0.03)), from = heroPlace(), white = topSky === "dusk" || topSky === "rose" ? 1 : 0;
      from.y -= Site.H * 0.98 * Math.max(0, y) ** 1.9; // 旧圈越走越快，给滚过来的太阳让路
      if (!t) return { ...from, white };
      return { ...Site.acts[1].place(now), spot: undefined, white: t < 0.4 ? white : 0, from, t };
    },
    after: sweep,
    layout: () => (left = null),
  });
  /* 首页退场：绸带的头跑到哪，名字和下面的字就收到哪，像被它一路带走 */
  const words = $(".say-get"), strokes = [...document.querySelectorAll(".name path")];
  let left = null, swept = -1; // left：每一笔、那几行字在屏幕上从哪里开始
  function sweep() {
    const { flight } = ribbon, y = Site.glide / Site.H;
    const front = y > HOLD ? 1e5 : flight?.led && flight.front ? flight.front : still && y > 0.62 ? 1e5 : 0;
    if (started >= 0 || front === swept) return;
    swept = front;
    if (front) body.classList.remove("opened"); // 开场的过渡用完了，下面跟着手走
    left ??= { words: words.getBoundingClientRect().left, strokes: strokes.map((path) => path.getBoundingClientRect()) };
    strokes.forEach((path, i) => {
      const { x, width } = left.strokes[i], p = clamp((front - x + 30) / (width * 0.5 + 90));
      path.style.strokeDashoffset = p ? -1.001 * p : "";
      path.style.visibility = p === 1 ? "hidden" : "";
    });
    const cut = front - left.words, soft = Site.small ? 36 : 90;
    words.style.maskImage = words.style.webkitMaskImage = front && cut > -soft ? `linear-gradient(90deg, transparent ${cut - 20}px, #000 ${cut + soft}px)` : "";
    words.style.visibility = cut > words.offsetWidth + 20 ? "hidden" : "";
  }
  sun.querySelector("button")?.addEventListener("click", () => {
    const order = ["morning", "noon", "dusk", "rose"];
    topSky = order[(order.indexOf(topSky) + 1) % order.length];
    body.dataset.top = topSky;
    hint.classList.remove("on");
    hint.dataset.used = "1";
    const { x, y, r } = ribbon.now;
    for (const side of [-1, 1]) ribbon.touch(x + side * r * 1.6, y + r, 0, -34);
  });

  /* 开场：一次日出 */
  const opening = body.classList.contains("opening") && !still;
  let started = opening ? 0 : -1, span = [0, 1];
  document.querySelectorAll(".name path").forEach((path, i) => path.style.setProperty("--n", i));
  const finish = () => {
    if (started < 0) return;
    started = -1;
    ribbon.now.drawn = 1;
    body.classList.remove("opening");
    sessionStorage.setItem("opened", "1");
  };
  if (opening) {
    for (const event of ["wheel", "touchmove", "keydown", "pointerdown"]) addEventListener(event, finish, { once: true, passive: true });
    setTimeout(finish, 5000); // 万一页面在后台没在动，也不能一直藏着字
  } else {
    body.classList.remove("opening");
    ribbon.now.drawn = 1;
  }
  const open = (now) => {
    if (started < 0) return;
    if (!started) {
      started = now;
      span = ribbon.seen();
    }
    const t = (now - started) / 1000;
    ribbon.now.drawn = mix(span[0], span[1], ease(clamp(t / 1.55)));
    if (t > 0.75) body.classList.add("dawn");
    if (t > 1.05 && !body.classList.contains("opened")) {
      body.classList.add("opened");
      body.classList.remove("opening");
    }
    if (t > 1.7) finish();
  };

  /* 指针：碰到绸带，它会荡开 */
  const pointer = Site.pointer;
  addEventListener("pointermove", (event) => {
    const dx = event.clientX - pointer.x, dy = event.clientY - pointer.y;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.at = performance.now();
    if (event.pointerType === "mouse") ribbon.touch(pointer.x, pointer.y, dx, dy);
  }, { passive: true });
  addEventListener("pointerdown", (event) => ribbon.touch(event.clientX, event.clientY, 0, -26), { passive: true });

  const measure = () => {
    const turned = innerWidth !== Site.W;
    Site.W = innerWidth;
    Site.H = innerHeight;
    Site.small = innerWidth <= 760;
    ribbon.resize();
    for (const act of Site.acts) act.layout?.();
    if (turned) snap = true;
  };
  addEventListener("resize", measure);

  const settle = location.hash ? 700 : 0; // 从别处跳到某一幕时，浏览器要过一会儿才滚到位
  let last = 0, snap = true, scrolled = scrollY, current = null;
  const frame = (now) => {
    requestAnimationFrame(frame);
    const dt = clamp((now - last) / 1000, 0.001, 1 / 30);
    last = now;
    Site.glide = still || snap || Math.abs(scrollY - Site.glide) > Site.H * 3 ? scrollY : Site.glide + (scrollY - Site.glide) * (1 - Math.exp(-dt * 13));
    if (Math.abs(scrollY - Site.glide) < 0.3) Site.glide = scrollY;
    let act = Site.acts[0];
    for (const one of Site.acts) if ((one.top?.() ?? one.el.getBoundingClientRect().top) <= Site.H * (one.from ?? 0.55)) act = one;
    for (const one of Site.acts) one.frame?.(now, dt, one === act);
    for (const one of Site.each) one();
    const { from, t, ...goal } = { white: 0, alpha: 1, sway: 1, tail: 14, sun: 0, run: false, ...act.place(now) };
    // 换到另一段：旧圈抽走，新圈现画，不拖着画好的圈走
    if (act !== current) {
      goal.run ||= Boolean(current);
      current = act;
      body.dataset.at = act.el.id || "top";
    }
    if (snap) ribbon.jump(goal);
    else if (from && !still) ribbon.lead({ tail: 14, ...from }, goal, t);
    else if (from) ribbon.to(t < 0.67 ? { ...goal, ...from } : goal);
    else if (goal.exact) ribbon.jump(goal);
    else ribbon.to(goal, goal.stiff ?? 70);
    snap = now < settle;
    open(now);
    const moved = scrollY - scrolled;
    scrolled = scrollY;
    const ride = -moved * Number(act.rides?.() ?? 0);
    ribbon.step(dt, ride, -moved * (act.wind ?? 0.6) - ride);
    ribbon.draw();
    for (const one of Site.acts) one.after?.(one === act);

    const sky = started >= 0 && !body.classList.contains("dawn") ? "night" : act.sky?.() ?? "noon";
    if (body.dataset.sky !== sky) body.dataset.sky = sky;
    const up = started >= 0 && !body.classList.contains("dawn") ? 0 : 1;
    light.rise += (up - light.rise) * (1 - Math.exp(-dt * 3.4));
    light.alpha += (goal.sun * up * ribbon.loop.closed - light.alpha) * (1 - Math.exp(-dt * (started >= 0 ? 12 : 4)));
    if (still) Object.assign(light, { rise: 1, alpha: goal.sun });
    const { x, y, r, closed } = ribbon.loop, size = (r * 0.76) / 123;
    sun.style.transform = `translate(${x}px, ${y + (1 - light.rise * closed) * r * 1.1}px) scale(${size})`; // 圈合上的时候，太阳从下面升进来
    sun.style.opacity = light.alpha;
    sun.style.visibility = light.alpha < 0.01 ? "hidden" : "visible";
    nav.classList.toggle("on", !hint || (swept > 0 && swept > (left?.words ?? 0) - 140 && body.dataset.at !== "get"));
    if (!hint) return;
    const inHero = act === Site.acts[0] && scrollY < Site.H * 0.35;
    sun.classList.toggle("off", !inHero);
    hint.style.transform = `translate(${x}px, ${y - 12}px)`;
    hint.classList.toggle("on", inHero && started < 0 && !hint.dataset.used && scrollY < 40);
  };

  /* 按访客的电脑排下载按钮；手机上换成复制网址 */
  const agent = navigator.userAgent;
  Site.windows = /Windows/.test(agent);
  if (/Android|iPhone|iPad|Mobile/i.test(agent) || (/Mac/.test(agent) && navigator.maxTouchPoints > 1)) body.classList.add("phone");
  for (const link of document.querySelectorAll("[data-os]")) link.classList.toggle("main", (link.dataset.os === "win") === Site.windows);
  for (const link of document.querySelectorAll("[data-os]")) {
    link.addEventListener("click", () => {
      const told = link.closest(".btns").nextElementSibling;
      told.classList.add("told");
      told.innerHTML = Site.say('开始下载了。第一次打开，系统会拦一下，<a href="#open">先在这儿练一遍</a>。');
      Site.learn?.(link.dataset.os);
    });
  }
  const url = location.href.split(/[?#]/)[0].replace(/(index)?\.html$/, "");
  for (const el of document.querySelectorAll(".url")) el.textContent = url.replace(/^https?:\/\/|\/$/g, "");
  for (const button of document.querySelectorAll("[data-send]")) {
    button.addEventListener("click", async () => {
      try {
        if (navigator.share) await navigator.share({ title: Site.say("造梦舱"), url });
        else {
          await navigator.clipboard.writeText(url);
          button.textContent = Site.say("网址复制好了，发给自己");
        }
      } catch (error) {
        if (error.name !== "AbortError") button.textContent = Site.say("没发成，长按下面的网址复制");
      }
    });
  }

  // 自己换过语言的，以后都听他的，不再按浏览器猜（网页开头那一小段）
  $(".lang")?.addEventListener("click", () => {
    try {
      localStorage.setItem("lang", "chosen");
    } catch {}
  });

  // 点邮箱就复制：很多人的电脑上没设写信的软件，点了 mailto 什么也不会发生
  for (const mail of document.querySelectorAll("[data-copy]")) {
    const address = mail.textContent;
    let back;
    mail.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(address);
        mail.textContent = Site.say("邮箱复制好了");
        clearTimeout(back);
        back = setTimeout(() => (mail.textContent = address), 1600);
      } catch {
        getSelection().selectAllChildren(mail); // 不让复制就替他选中
      }
    });
  }

  // 后面几个脚本登记完各自的那一幕再开始
  addEventListener("DOMContentLoaded", () => {
    for (const el of document.querySelectorAll("[data-perch]")) {
      const [sky, white, from] = el.dataset.perch.split(" ");
      const part = el.closest("section"), title = $("h2", part);
      Site.acts.push({ el: part, after: Site.write?.(title), sky: () => sky, from: Number(from) || undefined, rides: () => true, wind: 0.32, place: Site.perch(el, { white: Number(white), spot: `perch-${sky}` }) });
    }
    Site.acts.sort((a, b) => (a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    measure();
    requestAnimationFrame(frame);
  });
})();
