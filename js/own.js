// 用自己的电脑：绸带从屏幕底下穿过去，在花瓶那儿打个圈；点“安装”，进度往前走，绸带跟着荡过去。
(() => {
  const { $, ribbon, still, ease, clamp } = Site;
  const root = $(".own");
  if (!root) return;
  const scene = $(".scene", root), photo = $(".photo", root), said = $(".said", root);
  const foot = ribbon.shape.line[0].y; // 绸带横着的那一截离圆心多远（单位：半径）
  const TAKES = 3.4; // 快放：装一个演几秒
  const under = 0.552; // 屏幕底边和桌面中间，绸带从这儿过（占照片宽度的几分之几，下面都是）
  const jobs = new Map();

  const rows = [...root.querySelectorAll(".models li")].map((el) => ({
    el, line: $(".model span", el), button: $("button", el), size: Number(el.dataset.gb), kind: el.dataset.kind,
  }));
  for (const row of rows) {
    const track = document.createElement("i");
    track.className = "track off";
    $(".model", row.el).append(track);
    row.track = track;
    row.button.addEventListener("click", () => {
      if (jobs.has(row)) return;
      jobs.set(row, 0);
      row.button.disabled = true;
      row.button.textContent = Site.say("安装中");
      track.classList.remove("off");
      $(".size", row.el).hidden = true;
      said.textContent = Site.say("这里快放。真装要下几个到几十个 GB，等它自己下完就行。");
    });
  }

  function show(row, part) {
    row.track.style.setProperty("--done", part);
    row.line.textContent = part < 1 ? `${(row.size * part).toFixed(1)} GB / ${row.size} GB` : Site.say("选{kind}模型的时候，就能选到它。", { kind: row.kind });
    if (part < 1) return;
    row.track.classList.add("off");
    $(".size", row.el).hidden = false;
    row.button.textContent = Site.say("已装好");
    const left = rows.some((one) => one.el.offsetParent && !(jobs.get(one) >= 1));
    said.textContent = Site.say(left ? "装好了。断了网也能用。" : "都装好了。断了网也能用。");
  }

  Site.acts.push({
    el: root,
    sky: () => "noon",
    from: 0.6,
    rides: () => true,
    wind: 0.32,
    after: Site.write?.($("h2", root)),
    frame(_, dt) {
      const box = jobs.size ? photo.getBoundingClientRect() : null;
      for (const [row, at] of jobs) {
        if (at >= 1) continue;
        const now = still ? 1 : clamp(at + dt / TAKES), before = Math.floor(at * 5), after = Math.floor(now * 5);
        jobs.set(row, now);
        show(row, now < 1 ? ease(now) : 1);
        // 每走一截，绸带在进度到的那个地方荡一下；装好了荡得大一点
        if (after > before) ribbon.touch(box.left + box.width * (0.19 + 0.62 * now), box.top + box.width * under, 0, now < 1 ? -14 : -40);
      }
    },
    place() {
      const box = photo.getBoundingClientRect(), p = box.width;
      if (Site.small) {
        const title = $("h2", root).getBoundingClientRect();
        return { spot: "own", x: 14 + 42, y: title.top - 96, r: 42, w: 21, sun: 1 };
      }
      const r = p * 0.074;
      return { spot: "own", x: box.left + p * 0.893, y: box.top + p * under - foot * r, r, w: r * 0.27 };
    },
  });
})();
