// 后面几段的东西怎么进来：卡片像照片一样一张张摊开，板子立起来、挂下来，照片比框走得慢，标题跟着绸带写出来。
// 只跟滚动走，往回滚就原样退回去。关了动画的电脑上全部不动，直接就位。
(() => {
  const { $, still, clamp, ease, ribbon } = Site;
  if (still) return;
  const all = (query) => [...document.querySelectorAll(query)];
  const cards = all(".lessons a").map((el, i) => ({
    el, part: el.closest("section"), late: [0, 0.16, 0, 0, 0.16][i], tilt: [-5, 6, -2.5, 5, -6][i], side: [-46, 60, 0, -60, 46][i],
    // 每张照片在框里走的快慢，一排几条的，一条往上、一条往下
    shots: [...el.querySelectorAll("img")].map((img, k, { length }) => ({ img, pace: length > 1 ? [1, -0.8, 0.7, -1, 0.85][k] : 1 })),
  }));
  const boards = [
    { el: $(".desk"), hinge: "50% 100%", lean: 20, drop: 90 }, // 底边着地，立起来
    { el: $(".ask .sheet"), hinge: "50% 0", lean: -32, drop: 30 }, // 上边挂在绸带下面，荡下来
  ].map((one) => ({ ...one, part: one.el.closest("section") }));

  // 在整页里的位置。不用 getBoundingClientRect：那里面算进了下面自己加的变形
  const pageTop = (el) => {
    let top = 0;
    for (; el; el = el.offsetParent) top += el.offsetTop;
    return top;
  };
  const near = (part) => {
    const box = part.getBoundingClientRect();
    return box.top < Site.H * 1.3 && box.bottom > -Site.H * 0.3;
  };

  Site.each.push(() => {
    const { H, small } = Site;
    for (const { el, part, hinge, lean, drop } of boards) {
      if (!near(part)) continue;
      const a = 1 - ease(clamp((H * 1.04 - (pageTop(el) - Site.glide)) / (H * 0.5)));
      el.style.transformOrigin = hinge;
      el.style.transform = a ? `perspective(1500px) translateY(${drop * a}px) rotateX(${lean * a}deg)` : "";
    }
    for (const { el, part, late, tilt, side, shots } of cards) {
      if (!near(part)) continue;
      const top = pageTop(el) - Site.glide, height = el.offsetHeight, a = 1 - ease(clamp((H * 1.04 - top) / (H * 0.42) - (small ? 0 : late)));
      el.style.transform = a ? `translate(${side * a * (small ? 0.4 : 1)}px, ${110 * a}px) rotate(${tilt * a}deg)` : "";
      const through = clamp((top + height / 2) / H, -0.3, 1.3) - 0.5;
      for (const { img, pace } of shots) img.style.translate = `0 ${-through * pace * 9}%`;
    }
  });

  /** 标题跟着绸带的头写出来，只写一次。返回每帧要做的事。 */
  Site.write = (title) => {
    let state = "blank";
    title.style.opacity = 0;
    const show = () => {
      state = "done";
      title.style.opacity = title.style.maskImage = title.style.webkitMaskImage = "";
    };
    return (active) => {
      if (state === "done") return;
      if (Site.small) return void show(); // 手机上绸带不从标题下面过，标题直接在
      if (!active && state === "blank") return;
      if (!active) return void show(); // 写到一半就滚走了
      const { flight } = ribbon, box = title.getBoundingClientRect(), cut = flight?.run ? (flight.front ?? 0) - box.left : Infinity;
      if (cut > box.width + 60) return void show();
      state = "writing";
      title.style.opacity = 1;
      title.style.maskImage = title.style.webkitMaskImage = `linear-gradient(90deg, #000 ${cut - 70}px, transparent ${cut + 30}px)`;
    };
  };
})();
