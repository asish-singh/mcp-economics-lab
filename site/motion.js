/* The Notion replay uses the observed call count. Timing and prices are illustrative. */
(() => {
  "use strict";
  const el = (id) => document.getElementById(id);
  const canvas = el("flow"),
    ctx = canvas.getContext("2d");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const tau = 2 * Math.PI,
    duration = 8500,
    hold = 3600;
  let n = 34,
    passed = false,
    clock = reduce.matches ? duration : 0;
  let marks = [];
  let t = reduce.matches ? duration : 0,
    playing = !reduce.matches,
    visible = true,
    lastTime = 0,
    frame = 0,
    count = -1;
  let targetX = 0,
    targetY = 0,
    yaw = 0,
    pitch = 0;
  function resize() {
    const px = Math.min(1440, Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio)));
    if (!px) return;
    canvas.width = canvas.height = px;
    ctx.setTransform(px / 1000, 0, 0, px / 1000, px / 2, px / 2);
    draw(clock / 1000);
  }
  let seed = 903;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const dust = Array.from({ length: 1650 }, () => [rand() * tau, rand(), rand(), rand()]);
  const cos = Math.cos,
    sin = Math.sin;
  const steps = 224;
  const angles = Array.from({ length: steps }, (_, i) => {
    const a = (tau * i) / steps;
    return { a, x: cos(a), y: sin(a) };
  });
  // A twisted ribbon wrapped around a circular axis. Perspective projects the
  // strands and their travelling highlights from the same 3D coordinates.
  function draw(time) {
    if (!ctx) return;
    ctx.clearRect(-500, -500, 1000, 1000);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    const core = ctx.createRadialGradient(0, 0, 20, 0, 0, 415);
    core.addColorStop(0, "#05101ee8");
    core.addColorStop(0.36, "#051020d8");
    core.addColorStop(0.64, "#126eb353");
    core.addColorStop(1, "#0a234000");
    ctx.fillStyle = core;
    ctx.fillRect(-500, -500, 1000, 1000);
    const tint = ctx.createLinearGradient(-275, -196, 278, 175);
    tint.addColorStop(0, "#117bff");
    tint.addColorStop(0.28, "#4ce4ff");
    tint.addColorStop(0.54, "#527dff");
    tint.addColorStop(0.68, "#a7b5ff");
    tint.addColorStop(0.8, "#ff8952");
    tint.addColorStop(1, "#ff5227");
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = ctx.strokeStyle = tint;
    const spin = time * 0.39;
    for (const [a, d, u, w] of dust) {
      const dist = 232 + d * d * 197 + sin(3 * a + time) * 18;
      const angle = a + spin * (0.2 + u * 0.44);
      const r = 0.7 + 1.6 * w;
      ctx.globalAlpha = (1 - d) * (0.36 + 0.3 * cos(12 * a + 2 * time)) + 0.04;
      ctx.fillRect(cos(angle) * dist, sin(angle) * dist * 0.98, r, r);
    }
    const ry = 0.15 * cos(spin) + yaw * 0.22,
      rx = -0.14 + pitch * 0.22 + 0.13 * sin(spin * 0.62);
    const cx = cos(rx),
      sx = sin(rx),
      cy = cos(ry),
      sy = sin(ry);
    for (const v of angles) {
      v.base = 255 + 16 * sin(3 * v.a - spin * 2) + 11 * cos(5 * v.a + spin);
      const twist = 2 * v.a + spin + 0.41 * cos(3 * v.a - 2 * spin);
      v.c = cos(twist);
      v.s = sin(twist);
      v.z = 48 * cos(3 * v.a - spin * 1.5);
    }
    // Vary spacing and thickness to leave luminous edges and transparent folds.
    for (let j = 0; j < 108; j++) {
      const u = (j / 108) * tau;
      const w = 76 * cos(u + 0.28 * spin),
        h = 35 * sin(u + 0.28 * spin);
      const sparkle = j % 13 === 0;
      const focus = ((j * 97 + time * (22 + (j % 12))) % steps) | 0;
      ctx.beginPath();
      let px, py;
      for (let k = 0; k < steps; k++) {
        const v = angles[k];
        const radius = v.base + w * v.c - h * v.s;
        const x = v.x * radius,
          y = v.y * radius,
          z = v.z + w * v.s + h * v.c;
        const depth = z * cy - x * sy;
        const scale = 1120 / (1120 - (y * sx + depth * cx));
        const X = (x * cy + z * sy) * scale,
          Y = (y * cx - depth * sx) * scale;
        ctx.lineTo(X, Y);
        if (k === focus) {
          px = X;
          py = Y;
        }
      }
      ctx.closePath();
      ctx.lineWidth = sparkle ? 1.55 : 0.92;
      ctx.globalAlpha = sparkle ? 0.65 : 0.14 + 0.17 * (1 + cos(u * 4 + spin));
      ctx.stroke();
      if (j % 2 === 0) {
        ctx.globalAlpha = 0.85;
        ctx.fillRect(px - 1.4, py - 1.4, 2.8, 2.8);
        ctx.globalAlpha = 0.14;
        ctx.fillRect(px - 3.8, py - 3.8, 7.6, 7.6);
      }
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    for (let i = 0; i < n; i++) {
      const a = (i * tau) / n - Math.PI / 2;
      ctx.strokeStyle = i < count ? (count === n && !passed ? "#ff9966" : "#91e3ff") : "#a7c9fa44";
      ctx.lineWidth = i < count ? 2.7 : 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 145, a + 0.014, a + tau / n - 0.014);
      ctx.stroke();
    }
    if (count > 0 && count < n) {
      const a = (count * tau) / n - Math.PI / 2;
      ctx.beginPath();
      ctx.arc(145 * cos(a), 145 * sin(a), 4.7, 0, tau);
      ctx.fillStyle = "#fff";
      ctx.fill();
    }
  }
  function sync() {
    const c = Math.min(n, Math.floor((t * n) / duration + 1e-8));
    if (count !== c) {
      count = c;
      const value = "$" + (count * 0.02).toFixed(2);
      el("amount").textContent = value;
      el("times").textContent = count + " × $0.02";
      el("calls").textContent = String(count).padStart(2, "0");
      el("outcome").textContent =
        count === n ? (passed ? "Task passed" : "Task failed") : playing ? "Running" : "Paused";
      el("seek").value = count;
      el("seek").setAttribute(
        "aria-valuetext",
        count +
          " of " +
          n +
          " calls, " +
          value +
          (count === n ? (passed ? ", task passed" : ", task failed") : ""),
      );
      el("replay").classList.toggle("failed", count === n && !passed);
      marks.forEach((m, i) => {
        m.classList.toggle("done", i < count);
        m.classList.toggle("current", i === count - 1);
      });
    }
    draw(clock / 1000);
  }
  function animate(now) {
    frame = 0;
    if (!playing || !visible || document.hidden) return;
    if (!lastTime) lastTime = now;
    const elapsed = now - lastTime;
    if (elapsed >= 1000 / 32) {
      t += Math.min(elapsed, 110);
      clock += Math.min(elapsed, 110);
      lastTime = now;
      yaw += (targetX - yaw) * 0.1;
      pitch += (targetY - pitch) * 0.1;
      if (t >= duration + hold) t = 0;
      sync();
    }
    frame = requestAnimationFrame(animate);
  }
  function update() {
    cancelAnimationFrame(frame);
    lastTime = 0;
    el("play").setAttribute("aria-label", playing ? "Pause replay" : "Play replay");
    el("playIcon").setAttribute("d", playing ? "M8 6v12M16 6v12" : "M7 5L18 12L7 19Z");
    count = -1;
    sync();
    if (playing && visible && !document.hidden) frame = requestAnimationFrame(animate);
  }
  el("play").onclick = () => {
    playing = !playing;
    if (playing && t >= duration) t = 0;
    update();
  };
  el("seek").oninput = (e) => {
    playing = false;
    clock = t = n ? (duration * +e.target.value) / n : duration;
    update();
  };
  const stage = document.querySelector(".mast");
  stage.addEventListener("pointermove", (e) => {
    targetX = (e.clientX / innerWidth) * 2 - 1;
    targetY = (e.clientY / innerHeight) * 2 - 1;
  });
  stage.addEventListener("pointerleave", () => {
    targetX = targetY = 0;
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  }).observe(stage);
  new ResizeObserver(resize).observe(canvas);
  document.addEventListener("visibilitychange", update);
  reduce.addEventListener("change", () => {
    playing = n > 0 && !reduce.matches;
    clock = t = playing ? 0 : duration;
    update();
  });
  // The overview is ordered by outcome, then by the stable archive order.
  const runs = historyRows.slice().sort((a, b) => b.verified - a.verified);
  const initial = Math.max(
    0,
    runs.findIndex(
      (r) =>
        r.calls === 34 &&
        r.model === 2 &&
        r.trial === 2 &&
        panel.tasks[r.task] === "python_roadmap__learning_metrics_dashboard",
    ),
  );
  const largest = Math.max(...runs.map((r) => r.calls));
  const bars = runs.map((run, index) => {
    const bar = document.createElement("i");
    bar.style.height = (100 * run.calls) / largest + "%";
    bar.style.animationDelay = index * 1.6 + "ms";
    if (!run.verified) bar.className = "miss";
    el("stems").append(bar);
    return bar;
  });
  function selectRun(index) {
    const r = runs[index];
    el("pick").value = index;
    const name = display(panel.tasks[r.task]).replace(/(^|\s)\w/g, (c) => c.toUpperCase());
    const details = [
      models[r.model],
      "Trial " + r.trial,
      r.calls + (r.calls === 1 ? " call" : " calls"),
      r.verified ? "Passed" : "Failed",
    ].join(" · ");
    el("runTask").textContent = name;
    el("runDetails").textContent = details;
    el("pick").setAttribute("aria-valuetext", name + " " + details);
    document.querySelector("#stems .selected")?.classList.remove("selected");
    bars[index].classList.add("selected");
  }
  el("pick").oninput = (e) => selectRun(+e.target.value);
  function loadRun(r) {
    n = r.calls;
    passed = !!r.verified;
    el("seek").max = n;
    el("callTotal").textContent = n;
    el("ticks").replaceChildren();
    marks = Array.from({ length: n }, () => el("ticks").appendChild(document.createElement("i")));
    el("seek").disabled = el("play").disabled = !n;
    document.querySelector(".trackName a").href =
      panel.base +
      panel.models[r.model] +
      "__notion/run-" +
      r.trial +
      "/" +
      panel.tasks[r.task] +
      "/meta.json";
    document.querySelector(".trackName span").textContent = models[r.model] + " / Notion";
    document
      .querySelector(".meter")
      .setAttribute(
        "aria-label",
        models[r.model] +
          ", " +
          display(panel.tasks[r.task]) +
          ", " +
          n +
          " calls, " +
          (passed ? "passed" : "failed") +
          ". Illustrative price of two cents per call.",
      );
    playing = !!n && !reduce.matches;
    clock = t = playing ? 0 : duration;
    update();
  }
  el("watch").onclick = () => {
    loadRun(runs[+el("pick").value]);
    el("main").focus({ preventScroll: true });
    stage.scrollIntoView({ block: "start" });
  };
  selectRun(initial);
  loadRun(runs[initial]);
  const enter = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const item = entry.target;
        enter.unobserve(item);
        if (reduce.matches) continue;
        item.classList.add("arrived");
        if (item.classList.contains("split-legend")) {
          item.querySelectorAll("b").forEach((label) => {
            const amount = Number(label.textContent.replace(",", ""));
            const start = performance.now();
            function roll(now) {
              const p = Math.min(1, Math.max(0, (now - start) / 950));
              label.textContent = Math.round(amount * (1 - (1 - p) ** 3)).toLocaleString("en-US");
              if (p < 1) requestAnimationFrame(roll);
            }
            requestAnimationFrame(roll);
          });
        }
      }
    },
    { threshold: 0.08 },
  );
  document
    .querySelectorAll(
      ".study-intro,.split-legend,.strip,.explore,.insight,.lab h2,.bench,.money,.evidence,.review",
    )
    .forEach((section) => enter.observe(section));
})();
