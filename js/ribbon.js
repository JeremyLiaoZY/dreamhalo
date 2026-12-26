// 整页那根绸带：一条中心线按曲率算出来（直线慢慢弯成圆，再慢慢拉直），上面有一排弹簧，
// 碰一下，波纹就顺着绸带传出去。画在一张铺满窗口、不挡点击的 WebGL 画布上。
// 外面只管说“圈到哪、多大、多宽、什么颜色”（to），怎么过去由弹簧决定。
// 换了要圈的东西（goal.spot 不一样），就松开、飘过去、再绕一圈，不拖着一个圆圈走。

// 用普通脚本，不用模块：双击 index.html 也能直接打开看。
(() => {
  const TURN = Math.PI * 2;
  const BEND = 4; // 进弯、出弯的过渡有多长（单位：圆的半径）
  const TAIL = 14; // 两头各伸出去多长
  const STEP = 0.045;
  const SLOTS = 7; // 每个顶点几个数
  const LIGHT = [-0.447, -0.894]; // 光从左上方来

  const LEAVE = 0.55; // 飘的时候，过了交叉点多远离开旧圈、差多远进新圈（单位：圆的半径）
  const LAG = 0.34; // 绸带尾巴比头晚动多少
  const CUT = 0.4; // 两处挨着的时候，前面这么多时间用来抽走旧圈

  const smooth = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /** 半径为 1、圆心在原点的中心线；两头水平。 */
  function centerLine() {
    const loop = BEND * 2 + (TURN - BEND);
    const bend = (s) => (s < 0 || s > loop ? 0 : s < BEND ? smooth(s / BEND) : s < TURN ? 1 : 1 - smooth((s - TURN) / BEND));
    const points = [];
    let x = 0, y = 0, angle = 0;
    for (let s = 0; s <= loop + 1e-6; s += STEP) {
      points.push({ x, y, s });
      angle += (bend(s) * STEP) / 2;
      x += Math.cos(angle) * STEP;
      y -= Math.sin(angle) * STEP;
      angle += (bend(s) * STEP) / 2;
    }
    // 中间那段就是圆，拿它定半径和圆心
    const mid = points.slice(points.length >> 2, (points.length * 3) >> 2);
    const xs = mid.map((p) => p.x);
    const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...points.map((p) => p.y));
    const k = 2 / (right - left);
    for (const p of points) {
      p.x = (p.x - (left + right) / 2) * k;
      p.y = (p.y - top) * k - 1;
    }
    const first = points[0], last = points[points.length - 1], gap = STEP * k;
    const before = [], after = [];
    for (let d = gap; d < TAIL; d += gap) {
      before.unshift({ x: first.x - d, y: first.y });
      after.push({ x: last.x + d, y: last.y });
    }
    const line = [...before, ...points, ...after];
    line.forEach((p, i) => {
      const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y);
      p.tx = (b.x - a.x) / l;
      p.ty = (b.y - a.y) / l;
    });
    // 自己和自己交叉的两个位置：a 在下面，b 在上面
    let best = [Infinity, 0, 0];
    const half = line.length >> 1;
    for (let i = before.length; i < half; i++) {
      for (let j = half; j < line.length - after.length; j++) {
        const d = (line[i].x - line[j].x) ** 2 + (line[i].y - line[j].y) ** 2;
        if (d < best[0]) best = [d, i, j];
      }
    }
    return { line, gap, under: best[1], over: best[2], start: before.length, end: before.length + points.length };
  }

  const VERTEX = `
  attribute vec2 at; attribute vec4 info; attribute float keep; // info：横向 -1..1、明暗、内侧亮边、沿长度的位置；keep：离绸带的头还有多少像素
  uniform vec2 size; varying vec4 v; varying float stay;
  void main(){ v = info; stay = keep; vec2 p = at / size * 2.0 - 1.0; gl_Position = vec4(p.x, -p.y, 0.0, 1.0); }`;

  const FRAGMENT = `
  precision highp float; varying vec4 v; varying float stay;
  uniform vec3 hi, mid, lo, rim, shade; uniform float half_, soft, drawn, alpha, shadow, glow;
  void main(){
    float edge = clamp((1.0 - abs(v.x)) * half_ / soft + 0.0, 0.0, 1.0);
    float cut = clamp(min(stay, drawn - v.w) - half_ * 0.95 * (1.0 - abs(v.x)), 0.0, 1.0); // 头上剪成燕尾口，像真绸带
    if (shadow > 0.5) {
      float side = 1.0 - smoothstep(0.42, 1.0, abs(v.x));
      float a = side * v.y * alpha * cut * 0.62;
      gl_FragColor = vec4(shade * a, a); return;
    }
    float t = clamp(v.y + 0.035 * v.x, 0.0, 1.0);
    vec3 c = t < 0.45 ? mix(hi, mid, t / 0.45) : mix(mid, lo, (t - 0.45) / 0.55);
    float inside = 1.0 - v.x;                       // 离内侧边多远
    c = mix(c, rim, v.z * glow * exp(-inside * inside * 34.0));
    c = mix(c, rim, 0.42 * glow * smoothstep(0.09, 0.0, inside));
    float a = edge * alpha * cut;
    gl_FragColor = vec4(c * a, a);
  }`;

  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const ORANGE = { hi: rgb("#ff9a66"), mid: rgb("#ff6238"), lo: rgb("#ea3a1e"), rim: rgb("#ffe9d6"), shade: rgb("#d42c06") };
  const WHITE = { hi: rgb("#ffffff"), mid: rgb("#fff9f2"), lo: rgb("#ffe0cf"), rim: rgb("#ffffff"), shade: rgb("#ef9a80") };

  class Ribbon {
    constructor(canvas, { still = false } = {}) {
      this.canvas = canvas;
      this.still = still; // 用户要求少动：不飘、不画出来，直接到位
      this.gl = canvas.getContext("webgl", { alpha: true, antialias: true, stencil: true, premultipliedAlpha: true });
      this.shape = centerLine();
      const n = this.shape.line.length;
      this.gap = this.shape.gap; // 相邻两点隔多远（单位：圆的半径）
      this.push = new Float32Array(n); // 每一小段被推开多少（像素）
      this.speed = new Float32Array(n);
      this.now = { x: 0, y: 0, r: 100, w: 54, white: 0, alpha: 1, drawn: still ? 1 : 0, sway: 1, tail: TAIL };
      this.goal = { ...this.now };
      this.velocity = { x: 0, y: 0, r: 0, w: 0 };
      this.stiff = 90;
      this.clock = 0;
      this.vertices = new Float32Array(n * 2 * SLOTS);
      this.points = new Float32Array(n * 2);
      this.normals = new Float32Array(n * 2);
      this.bare = new Float32Array(n * 2); // 没算弹簧时每一点在哪
      this.flight = null;
      if (this.gl) {
        this.prepare();
        // 手机切走再回来，显卡那边可能已经清空了：等它好了重新准备
        canvas.addEventListener("webglcontextlost", (event) => event.preventDefault());
        canvas.addEventListener("webglcontextrestored", () => this.prepare());
      } else this.pen = canvas.getContext("2d");
      this.resize();
    }

    prepare() {
      const { gl } = this;
      const program = gl.createProgram();
      for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        console.error(gl.getProgramInfoLog(program));
        this.gl = null;
        return;
      }
      gl.useProgram(program);
      this.at = {};
      for (const name of ["size", "hi", "mid", "lo", "rim", "shade", "half_", "soft", "drawn", "alpha", "shadow", "glow"]) {
        this.at[name] = gl.getUniformLocation(program, name);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      for (const [name, count, offset] of [["at", 2, 0], ["info", 4, 8], ["keep", 1, 24]]) {
        const slot = gl.getAttribLocation(program, name);
        gl.enableVertexAttribArray(slot);
        gl.vertexAttribPointer(slot, count, gl.FLOAT, false, SLOTS * 4, offset);
      }
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }

    resize() {
      this.width = innerWidth;
      this.height = innerHeight;
      this.ratio = Math.min(devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(this.width * this.ratio);
      this.canvas.height = Math.round(this.height * this.ratio);
      this.gl?.viewport(0, 0, this.canvas.width, this.canvas.height);
    }

    /** 要去哪：x、y 圆心，r 半径，w 绸带宽，white 0 柿红 1 白，alpha 深浅，sway 飘得多厉害，tail 两头留多长（圆的几倍，14 就是伸出画面），spot 圈的是什么。 */
    to(goal, stiff = 90) {
      const other = goal.spot && this.goal.spot && goal.spot !== this.goal.spot;
      Object.assign(this.goal, goal, { spot: goal.spot });
      this.stiff = stiff;
      if (this.flight?.led) this.flight = null; // 不再由滚动牵着走
      if (other) this.fly();
    }

    /** 由滚动牵着走：t 从 0 到 1，旧圈从尾巴解开，新圈同时绕起来，太阳从旧圈滚进新圈。 */
    lead(from, goal, t) {
      Object.assign(this.goal, goal, { spot: goal.spot });
      this.flight = { run: true, led: true, both: true, from: { ...this.goal, ...from }, t };
    }

    /** 松开现在这个圈，飘到新的地方再绕一圈。 */
    fly() {
      if (this.still) return;
      const { now, goal } = this, { x, y, r, w, tail } = now, far = Math.hypot(goal.x - x, goal.y - y);
      if (goal.run) {
        // 换到下一段：旧圈抽走，新圈一笔画进来。旧圈早就看不见了，就只画新的
        const both = now.alpha > 0.5 && y > -r * 2 && y < this.height + r * 2;
        if (this.flight?.run) now.alpha = 0; // 上一次还没画完又换了：先隐去，免得跳一下
        this.flight = { run: true, both, from: { x, y, r, w, tail }, t: 0, time: 1.25 };
        return;
      }
      const from = { x, y, r, w }, side = goal.x >= x ? 1 : -1;
      if (this.moved) this.rest(now, this.bare); // 刚挪过地方、还没画过：从挪到的地方算起
      // 挨得太近、弯得太急，或者旧圈大得出了画面：中间没法好好飘，就抽走旧圈，再一笔画出新圈
      const near = far < r + goal.r + w || r > goal.r * 2.2 || this.way(from, side).tight < Math.max(w, goal.w) * 1.2;
      this.flight = { near, t: 0, time: clamp(0.62 + far / 1900, 0.7, 1.15), side, from, start: this.bare.slice() };
    }

    /** 从旧圈到新圈，空中走的那道弧：arc(0..1) 是弧上的点，long 多长，tight 最急的那个弯半径多大。 */
    way(from, side) {
      const { shape, goal } = this, { line } = shape, skip = Math.round(LEAVE / this.gap);
      const leave = side > 0 ? shape.over + skip : shape.under - skip, enter = side > 0 ? shape.under - skip : shape.over + skip;
      const a = line[leave], b = line[enter], ax = from.x + a.x * from.r, ay = from.y + a.y * from.r, bx = goal.x + b.x * goal.r, by = goal.y + b.y * goal.r;
      const pull = Math.max(Math.hypot(bx - ax, by - ay) * 1.05, (from.r + goal.r) * 1.1) * side;
      const arc = (u) => {
        const u2 = u * u, u3 = u2 * u, p = 2 * u3 - 3 * u2 + 1, q = (u3 - 2 * u2 + u) * pull, s = 3 * u2 - 2 * u3, t = (u3 - u2) * pull;
        return [p * ax + q * a.tx + s * bx + t * b.tx, p * ay + q * a.ty + s * by + t * b.ty];
      };
      let long = 0, tight = Infinity, last = arc(0), was = null;
      for (let k = 1; k <= 24; k++) {
        const p = arc(k / 24), dx = p[0] - last[0], dy = p[1] - last[1], l = Math.hypot(dx, dy) || 1, angle = Math.atan2(dy, dx);
        if (was !== null) tight = Math.min(tight, l / Math.max(1e-3, Math.abs(Math.atan2(Math.sin(angle - was), Math.cos(angle - was)))));
        was = angle;
        long += l;
        last = p;
      }
      return { arc, long, tight, leave, enter };
    }

    /** 圈在哪、合上了几分（飘着的时候没有圈）。 */
    get loop() {
      const { flight, now, goal } = this;
      if (!flight) return { ...now, closed: 1 };
      const { t, from } = flight;
      if (flight.run) {
        const { under, over } = this.shape, k = ((flight.k ?? 0) - under) / (over - under); // 绕到第几分
        if (flight.led) {
          const q = smooth((k - 0.2) / 0.6), mix = (key) => from[key] + (goal[key] - from[key]) * q; // 旧圈右边先开口，新圈左边最后合上，太阳正好滚过去
          return { ...now, x: mix("x"), y: mix("y"), r: mix("r"), w: mix("w"), closed: 1 };
        }
        return k < 0.5 ? { ...now, ...from, closed: flight.both ? 1 - smooth(k / 0.3) : 0 } : { ...now, x: goal.x, y: goal.y, r: goal.r, w: goal.w, closed: smooth((k - 0.7) / 0.3) };
      }
      return t < 0.5 ? { ...now, ...from, closed: 1 - smooth(t / 0.16) } : { ...now, x: goal.x, y: goal.y, r: goal.r, w: goal.w, closed: smooth((t - (flight.near ? 0.78 : 0.62)) / 0.2) };
    }

    /** 直接到位，不走过去（第一次摆放、改窗口大小）。 */
    jump(goal) {
      this.flight = null;
      this.moved = true;
      Object.assign(this.goal, goal, { spot: goal.spot });
      Object.assign(this.now, goal);
      this.velocity = { x: 0, y: 0, r: 0, w: 0 };
    }

    /** 在 (x, y) 碰了一下，力道是 (dx, dy)。只有碰到绸带附近才有反应。 */
    touch(x, y, dx, dy) {
      if (this.still) return;
      const { points, normals, speed } = this, reach = this.now.w * 0.9 + 26;
      for (let i = 0; i < speed.length; i++) {
        const ox = points[i * 2] - x, oy = points[i * 2 + 1] - y;
        const near = 1 - (ox * ox + oy * oy) / (reach * reach);
        if (near > 0) speed[i] += clamp(dx * normals[i * 2] + dy * normals[i * 2 + 1], -40, 40) * near * 5;
      }
    }

    /** 往前走一小步。ride：页面滚动把绸带带走了多少像素；wind：绸带没动，但滚动带起了多大的风。 */
    step(dt, ride = 0, wind = 0) {
      const { now, goal, velocity } = this;
      if (!this.still) now.y += ride;
      this.clock += dt;
      if (this.still) {
        Object.assign(now, goal, { drawn: 1 });
        return;
      }
      const damp = 2 * Math.sqrt(this.stiff) * 0.82; // 稍微过一点头再回来
      const { flight } = this;
      if (flight) {
        flight.from.y += ride;
        if (!flight.led) flight.t = Math.min(1, flight.t + dt / flight.time);
        const e = smooth(flight.t);
        for (const key of ["x", "y", "r", "w"]) {
          velocity[key] = 0;
          now[key] = flight.from[key] + (goal[key] - flight.from[key]) * e;
        }
        if (flight.run) now.tail = goal.tail;
        if (flight.t >= 1 && !flight.led) this.flight = null;
      } else for (const key of ["x", "y", "r", "w"]) {
        velocity[key] += ((goal[key] - now[key]) * this.stiff - velocity[key] * damp) * dt;
        now[key] += velocity[key] * dt;
      }
      for (const key of ["white", "sway"]) now[key] += (goal[key] - now[key]) * (1 - Math.exp(-dt * 5));
      // 飘的时候：两头先收短，到了地方再放长
      const quick = !flight ? 5 : goal.tail < now.tail ? 30 : flight.t > 0.7 ? 9 : 0;
      now.tail += (goal.tail - now.tail) * (1 - Math.exp(-dt * quick));
      now.alpha += (goal.alpha - now.alpha) * (1 - Math.exp(-dt * 13));
      // 绸带跟着圈走的时候，两边会被带起来
      const { push, speed, shape } = this, n = push.length, drag = -clamp(velocity.y + ((ride + wind) / dt) * 0.5, -1600, 1600) * dt * 5;
      // 一步最多走 4 毫秒：跨大了，帧率低的电脑上会越算越皱。thick 让相邻的小段一起动，抹掉细褶子
      const rounds = Math.ceil(dt / 0.004), h = dt / rounds, pull = 5200, back = 26, loss = 2.1, thick = 30;
      for (let round = 0; round < rounds; round++) {
        for (let i = 1; i < n - 1; i++) {
          const far = Math.abs(i - (i < shape.under ? shape.start : shape.end));
          const free = i < shape.start || i > shape.end ? Math.min(1, far / 60) : 0.12;
          speed[i] += ((push[i - 1] + push[i + 1] - 2 * push[i]) * pull - push[i] * back - speed[i] * loss + (speed[i - 1] + speed[i + 1] - 2 * speed[i]) * thick + (drag * free) / h / rounds) * h;
        }
        for (let i = 1; i < n - 1; i++) push[i] += speed[i] * h;
      }
    }

    /** 圈好以后（at 是圆心和半径），每一点该在哪。 */
    rest(at, out) {
      const { shape, now, clock } = this, { line } = shape;
      const swing = this.still ? 0 : now.sway * at.r * 0.055;
      // 圈小、屏幕宽的时候，两头拉长一点，保证伸出画面；只露一小截的时候不拉
      const stretch = Math.max(0, (this.width * 1.1) / (TAIL * at.r) - 1) * smooth(((at.tail ?? now.tail) - 2) / (TAIL - 2));
      for (let i = 0; i < line.length; i++) {
        const outside = i < shape.start ? shape.start - i : i > shape.end ? i - shape.end : 0;
        const free = smooth(outside / 90);
        const wave = free * swing * (Math.sin(i * 0.042 - clock * 1.15) + 0.5 * Math.sin(i * 0.071 + clock * 0.8 + 1.7));
        out[i * 2] = at.x + (line[i].x + (outside ? (line[i].x - line[i < shape.start ? shape.start : shape.end].x) * stretch : 0)) * at.r;
        out[i * 2 + 1] = at.y + line[i].y * at.r + wave;
      }
    }

    /**
     * 飘着的时候每一点在哪。一条长路：旧圈 → 空中一道弧 → 新圈，绸带顺着它滑过去，头先走，尾巴跟上。
     * 往右飘是头朝右，往左飘反过来走，都不用掉头。
     */
    soar(out) {
      const { shape, now, goal, flight, clock } = this, { line } = shape, { t, from, side, start } = flight;
      const n = line.length, { arc, long, leave, enter } = this.way(from, side);
      const at = (one, i) => [one.x + line[i].x * one.r, one.y + line[i].y * one.r];
      const span = long / (this.gap * (from.r + goal.r) * 0.5), total = Math.abs(leave - enter) + span;
      const margin = 1.4 / this.gap, low = shape.start - margin, high = shape.end + margin;
      this.rest(goal, out);
      const loose = smooth(t / 0.24), firm = smooth((t - 0.76) / 0.24), air = Math.sin(Math.PI * t);
      for (let i = 0; i < n; i++) {
        const h = clamp((i - low) / (high - low), 0, 1), lead = side > 0 ? h : 1 - h;
        const go = smooth((t - LAG * (1 - lead)) / (1 - LAG)) * total;
        const j = (i - leave) * side + go; // 离开旧圈多远（负的就是还在旧圈上）
        let x, y;
        if (j > 0 && j < span) {
          const u = j / span, p = arc(u), q = arc(Math.min(1, u + 0.01)), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
          const wave = Math.sin(Math.PI * u) * air * (from.r + goal.r) * 0.05 * Math.sin(j * 0.055 - clock * 6);
          x = p[0] - ((q[1] - p[1]) / l) * wave;
          y = p[1] + ((q[0] - p[0]) / l) * wave;
        } else {
          const one = j <= 0 ? from : goal, k = clamp(j <= 0 ? leave + j * side : enter + (j - span) * side, 0, n - 1), a = Math.floor(k), b = Math.min(n - 1, a + 1);
          const p = at(one, a), q = at(one, b);
          x = p[0] + (q[0] - p[0]) * (k - a);
          y = p[1] + (q[1] - p[1]) * (k - a);
        }
        x = start[i * 2] + (x - start[i * 2]) * loose;
        y = start[i * 2 + 1] + (y - start[i * 2 + 1]) * loose;
        out[i * 2] = x + (out[i * 2] - x) * firm;
        out[i * 2 + 1] = y + (out[i * 2 + 1] - y) * firm;
      }
    }

    /** 两处挨着：前半段旧圈从尾巴抽走，后半段新圈从左边一笔画进来。返回第 i 点露出几分。 */
    redraw(out) {
      const { shape, now, goal, flight } = this, { t, from, start } = flight, leaving = t < CUT;
      this.rest(leaving ? from : goal, out);
      const loose = leaving ? smooth(t / 0.2) : 1;
      if (loose < 1) for (let i = 0; i < out.length; i++) out[i] = start[i] + (out[i] - start[i]) * loose;
      // 只算画面里看得见的那一段，免得在画面外空等
      const soft = 0.9 / this.gap, margin = now.tail / this.gap, inside = (i) => out[i * 2] > -now.w && out[i * 2] < this.width + now.w;
      let low = Math.max(0, Math.round(shape.start - margin)), high = Math.min(out.length / 2 - 1, Math.round(shape.end + margin));
      while (low < shape.under && !inside(low)) low++;
      while (high > shape.over && !inside(high)) high--;
      const p = leaving ? (t / CUT) ** 1.5 : smooth((t - CUT) / (1 - CUT)) ** 0.9, tip = low + (high + soft - low) * p;
      return leaving ? (i) => i - tip + soft : (i) => tip - i;
    }

    /** 两头接着走：前 k 点已经在新圈上，后面的还在旧圈上。返回第 i 点离那一头有几点远。 */
    run(out) {
      const { shape, goal, flight } = this, { from, t, both } = flight, n = shape.line.length, soft = 0.9 / this.gap;
      this.spare ??= new Float32Array(n * 2);
      const old = this.spare;
      this.rest(from, old);
      this.rest(goal, out);
      let low = Infinity, high = -Infinity; // 只算画面里看得见的那一段，免得滚了半天没动静
      for (const [one, pts] of both ? [[from, old], [goal, out]] : [[goal, out]]) {
        const margin = Math.min(one.tail, TAIL) / this.gap, inside = (i) => pts[i * 2] > -one.w && pts[i * 2] < this.width + one.w;
        let a = Math.max(0, Math.round(shape.start - margin)), b = Math.min(n - 1, Math.round(shape.end + margin));
        while (a < shape.under && !inside(a)) a++;
        while (b > shape.over && !inside(b)) b--;
        low = Math.min(low, a - soft * (flight.led ? 0.1 : 1)); // 一滚就要有反应，不先空走一截
        high = Math.max(high, b + soft);
      }
      const k = low + (high - low) * (flight.led ? t : smooth(t));
      flight.k = k;
      // 新绸带的头跑到了多靠右（绕圈的时候接着往右算），首页的字跟着它收走
      const tip = Math.round(clamp(k, 0, n - 1)), past = smooth((k - shape.under) / ((shape.over - shape.under) * 0.45));
      flight.front = out[Math.min(tip, shape.under) * 2] * (1 - past) + (this.width + 80) * past;
      for (let i = Math.max(0, Math.ceil(k)); i < n; i++) {
        out[i * 2] = old[i * 2];
        out[i * 2 + 1] = old[i * 2 + 1];
      }
      // 头是活的，轻轻飘着；停下不滚的时候也在动
      const reach = 2.4 / this.gap;
      if (!this.still) for (let i = Math.max(0, Math.ceil(k - reach)); i < Math.min(n, k + reach); i++) {
        const far = Math.abs(i - k), one = i < k ? goal : from, off = Math.sin(this.clock * 3 - far * this.gap * 2.2) * one.w * 0.17 * (1 - far / reach) ** 1.5;
        out[i * 2] += shape.line[i].ty * off;
        out[i * 2 + 1] -= shape.line[i].tx * off;
      }
      return (i) => (i >= k && !both ? -1 : Math.abs(i - k) - 1);
    }

    build() {
      const { shape, now, goal, push, points, normals, vertices, clock, bare, flight } = this, { line } = shape, n = line.length;
      const shown = flight?.run ? this.run(bare) : flight?.near ? this.redraw(bare) : () => 1e6;
      if (!flight) this.rest(now, bare);
      else if (!flight.near && !flight.run) this.soar(bare);
      points.set(bare);
      const seam = flight?.run ? clamp(Math.ceil(flight.k), 1, n - 1) : n; // 新旧两段在这里断开，不互相牵着
      this.moved = false;
      const calm = flight && !flight.near && !flight.run ? Math.max(1 - smooth(flight.t / 0.14), smooth((flight.t - 0.86) / 0.14)) : 1; // 圈合着的时候才有内侧的亮边和影子
      this.calm = calm;
      for (let i = 0; i < n; i++) {
        const a = Math.max(i < seam ? 0 : seam, i - 1), b = Math.min(i < seam ? seam - 1 : n - 1, i + 1);
        const dx = points[b * 2] - points[a * 2], dy = points[b * 2 + 1] - points[a * 2 + 1], l = Math.hypot(dx, dy) || 1;
        normals[i * 2] = dy / l;
        normals[i * 2 + 1] = -dx / l;
      }
      const small = clamp(now.r / 170, 0.12, 1); // 绸带小的时候，荡得也小
      const most = now.r * 0.5; // 再怎么甩，也不离开太远
      for (let i = 0; i < n; i++) {
        const off = most * Math.tanh((push[i] * small) / most);
        points[i * 2] += normals[i * 2] * off;
        points[i * 2 + 1] += normals[i * 2 + 1] * off;
      }
      const half = now.w / 2 + 1, span = shape.over - shape.under;
      for (let i = 0; i < n; i++) {
        const a = Math.max(i < seam ? 0 : seam, i - 1), b = Math.min(i < seam ? seam - 1 : n - 1, i + 1);
        const dx = points[b * 2] - points[a * 2], dy = points[b * 2 + 1] - points[a * 2 + 1], l = Math.hypot(dx, dy) || 1;
        const nx = dy / l, ny = -dx / l, one = flight?.run ? (i < flight.k ? goal : flight.from) : now, wide = (one.w / 2 + 1) * (1 - (1 - calm) * (0.2 + 0.16 * Math.sin(i * 0.045 - clock * 4))); // 飘起来的时候侧一点身，看着窄一些
        // 朝着光的地方亮；绸面上再有一层慢慢流过去的光
        const flow = this.still ? 0 : 0.045 * now.sway * Math.sin(i * 0.05 - clock * 0.9) + 0.02 * Math.sin(i * 0.13 + clock * 0.6);
        const ripple = 0.15 * Math.tanh((push[b] - push[a]) * small * 0.28);
        const light = clamp(0.46 - 0.36 * (nx * LIGHT[0] + ny * LIGHT[1]) + flow + ripple, 0, 1);
        const outside = i < shape.start ? shape.start - i : i > shape.end ? i - shape.end : 0;
        const tail = flight?.run ? one.tail : now.tail, tip = Math.min(shown(i) * this.gap, tail >= TAIL ? 1e6 : tail - outside * this.gap) * one.r;
        const along = (i - shape.under) / span;
        const rim = smooth(Math.min(along, 1 - along) / 0.27);
        for (const side of [1, -1]) {
          const o = (i * 2 + (side === 1 ? 0 : 1)) * SLOTS;
          vertices[o] = points[i * 2] + nx * wide * side;
          vertices[o + 1] = points[i * 2 + 1] + ny * wide * side;
          vertices[o + 2] = side;
          vertices[o + 3] = light;
          vertices[o + 4] = rim * calm;
          vertices[o + 5] = i * this.gap * now.r;
          vertices[o + 6] = tip;
        }
      }
      return half;
    }

    /** 上面那段投在下面那段上的影子：比绸带宽一点，两头淡出。 */
    shadow(from, to, half) {
      const count = to - from, out = new Float32Array(count * 2 * SLOTS), wide = half * 1.5;
      for (let k = 0; k < count; k++) {
        const i = from + k, fade = smooth(Math.min(k, count - 1 - k) / (count * 0.28));
        for (const side of [1, -1]) {
          const o = (k * 2 + (side === 1 ? 0 : 1)) * SLOTS;
          out[o] = this.points[i * 2] + this.normals[i * 2] * wide * side;
          out[o + 1] = this.points[i * 2 + 1] + this.normals[i * 2 + 1] * wide * side;
          out[o + 2] = side;
          out[o + 3] = fade;
          out[o + 5] = i * this.gap * this.now.r;
          out[o + 6] = this.vertices[i * 2 * SLOTS + 6];
        }
      }
      return out;
    }

    /** 圈里面那块的形状（clip-path 用），以 (left, top) 为原点。tuck：往绸带底下多塞几像素，免得露缝。 */
    hole(left, top, tuck) {
      const { points, normals, shape, loop, flight } = this, reach = (loop.w / 2) * (1 - (1 - (this.calm ?? 1)) * 0.4) - tuck, out = []; // 飘着时绸带窄一些，圈里就大一些
      for (let i = shape.under; i <= shape.over; i += 3) {
        const p = shape.line[i];
        if (flight) out.push(`${(loop.x + p.x * loop.r + p.ty * reach - left).toFixed(1)}px ${(loop.y + p.y * loop.r - p.tx * reach - top).toFixed(1)}px`);
        else out.push(`${(points[i * 2] + normals[i * 2] * reach - left).toFixed(1)}px ${(points[i * 2 + 1] + normals[i * 2 + 1] * reach - top).toFixed(1)}px`);
      }
      return `polygon(${out.join(",")})`;
    }

    /** 画面里看得见的那一段，从全长的哪里到哪里（开场从左边画到右边用）。 */
    seen() {
      this.build();
      const n = this.push.length, inside = (i) => this.points[i * 2] > -this.now.w && this.points[i * 2] < this.width + this.now.w;
      let first = 0, last = n - 1;
      while (first < last && !inside(first)) first++;
      while (last > first && !inside(last)) last--;
      return [first / n, last / n];
    }

    /** 浏览器不让用显卡时的画法：一小截一小截地填色，没有影子和绸光，形状一样。 */
    flat() {
      const { pen, ratio, now, vertices: v } = this;
      pen.setTransform(ratio, 0, 0, ratio, 0, 0);
      pen.clearRect(0, 0, this.width, this.height);
      if (now.alpha < 0.01) return;
      this.build();
      const n = this.push.length, side = SLOTS, next = SLOTS * 4;
      for (let i = 0; i < Math.min(n - 2, now.drawn * n); i++) {
        const o = i * 2 * SLOTS, t = v[o + 3], from = t < 0.45 ? "hi" : "mid", to = t < 0.45 ? "mid" : "lo", part = t < 0.45 ? t / 0.45 : (t - 0.45) / 0.55;
        const color = [0, 1, 2].map((k) => {
          const [a, b] = [ORANGE, WHITE].map((set) => set[from][k] + (set[to][k] - set[from][k]) * part);
          return Math.round((a + (b - a) * now.white) * 255);
        });
        pen.fillStyle = `rgba(${color}, ${now.alpha * clamp(v[o + 6], 0, 1)})`;
        pen.beginPath();
        pen.moveTo(v[o], v[o + 1]);
        pen.lineTo(v[o + side], v[o + side + 1]);
        pen.lineTo(v[o + next + side], v[o + next + side + 1]);
        pen.lineTo(v[o + next], v[o + next + 1]);
        pen.fill();
      }
    }

    draw() {
      const { gl, at, now, shape } = this;
      if (!gl) return void (this.pen && this.flat());
      gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      if (now.alpha < 0.01) return;
      const half = this.build(), n = shape.line.length;
      const color = (key) => ORANGE[key].map((v, i) => v + (WHITE[key][i] - v) * now.white);
      gl.uniform2f(at.size, this.width, this.height);
      for (const key of ["hi", "mid", "lo", "rim", "shade"]) gl.uniform3fv(at[key], color(key));
      gl.uniform1f(at.half_, half);
      gl.uniform1f(at.soft, 1.2);
      gl.uniform1f(at.drawn, now.drawn >= 1 ? 1e6 : now.drawn * n * this.gap * now.r);
      gl.uniform1f(at.alpha, now.alpha);
      gl.uniform1f(at.glow, 0.8);
      // 1 下面那段；2 影子只落在下面那段上；3 上面那段。每一截只画一次，不然淡出的地方叠两遍会有一道硬边
      const turn = shape.over - shape.under, lift = Math.round(turn * 0.2), top = shape.over - lift;
      gl.bufferData(gl.ARRAY_BUFFER, this.vertices, gl.DYNAMIC_DRAW);
      gl.uniform1f(at.shadow, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, (top + 1) * 2);
      gl.enable(gl.STENCIL_TEST);
      gl.colorMask(false, false, false, false);
      gl.stencilFunc(gl.ALWAYS, 1, 1);
      gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
      const low = Math.max(0, shape.under - lift);
      gl.drawArrays(gl.TRIANGLE_STRIP, low * 2, lift * 4);
      gl.colorMask(true, true, true, true);
      gl.stencilFunc(gl.EQUAL, 1, 1);
      gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
      const cast = this.shadow(shape.over - lift, shape.over + Math.round(lift * 0.7), half);
      gl.bufferData(gl.ARRAY_BUFFER, cast, gl.DYNAMIC_DRAW);
      gl.uniform1f(at.shadow, 1);
      gl.uniform1f(at.alpha, now.alpha * this.calm);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, cast.length / SLOTS);
      gl.uniform1f(at.alpha, now.alpha);
      gl.disable(gl.STENCIL_TEST);
      gl.bufferData(gl.ARRAY_BUFFER, this.vertices, gl.DYNAMIC_DRAW);
      gl.uniform1f(at.shadow, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, top * 2, (n - top) * 2);
    }
  }
  window.Ribbon = Ribbon;
})();
