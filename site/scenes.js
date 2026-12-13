"use strict";
const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
const root = document.documentElement,
  reduced = matchMedia("(prefers-reduced-motion: reduce)");
const legacy = ["#simulator", "#impact", "#study", "#method", "#main"];
function preserveLinks() {
  if (legacy.includes(location.hash))
    location.replace("replay.html" + location.hash);
}
preserveLinks();
addEventListener("hashchange", preserveLinks);
const dialog = $("#chapters");
$("#menu").onclick = () => dialog.showModal();
dialog.onclick = (e) => {
  if (e.target.closest("a,button")) dialog.close();
};

// Outline of the final 40% is cut out of the opaque layer above the skyline.
// Zoom from a point inside the right stem of the zero to its final text slot.
const lead = $(".lead"),
  edges = $(".edges"),
  result = $(".result"),
  city = $(".city"),
  cut = $(".cut"),
  pin = $(".pin"),
  story = $(".still"),
  bay = $(".outro>img");
const clamp = (x) => Math.max(0, Math.min(1, x));
let frame = 0,
  moving = false,
  slot,
  finishScale,
  offset,
  distance,
  h;
function measure() {
  h = pin.clientHeight;
  distance = $(".opening").offsetHeight - h;
  slot = $(".result h2 span").getBoundingClientRect();
  offset = slot.top + slot.height / 2 - pin.getBoundingClientRect().top - h / 2;
  finishScale = (slot.height * 0.78) / Math.min(innerWidth / 2.7, h);
  update();
}
function update() {
  frame = 0;
  $("header").classList.toggle("scrolled", scrollY > 60);
  if (!moving) return;
  const p = clamp(scrollY / distance),
    intro = clamp(1 - p * 3.4),
    end = clamp((p - 0.65) * 3.1);
  const z = clamp((p - 0.1) / 0.85);
  const eased = 1 - Math.pow(1 - z, 2.8);
  const scale =
    finishScale *
    Math.pow(
      Math.max(13, ((4 * h) / innerWidth) * 13.5) / finishScale,
      1 - eased,
    );
  const unit = Math.min(pin.clientWidth / 270, h / 100);
  cut.firstElementChild.setAttribute(
    "transform",
    "translate(135 " +
      (50 + (offset * eased) / unit) +
      ") scale(" +
      scale +
      ") translate(-135 -50)",
  );
  cut.style.visibility = p < 0.1 ? "hidden" : "visible";
  lead.style.opacity = edges.style.opacity = intro;
  lead.style.transform = "translateY(" + -p * 140 + "px)";
  $(".lead .actions").inert = edges.inert = !intro;
  result.style.opacity = end;
  result.style.visibility = end ? "visible" : "hidden";
  city.style.setProperty("--veil", 1 - 0.95 * end);
  city.style.transform = "scale(" + (1 + 0.16 * p) + ")";
  const pos = story.getBoundingClientRect();
  if (pos.top < innerHeight && pos.bottom > 0) {
    const t = clamp((innerHeight - pos.top) / (innerHeight + pos.height));
    story.style.transform =
      "translateY(" + (55 - t * 110) + "px) rotate(" + (-10 + t * 11) + "deg)";
    story.firstElementChild.style.transform =
      "translateY(" + (t - 0.5) * 10 + "%)";
  }
  const tail = bay.parentElement.getBoundingClientRect();
  if (tail.top < innerHeight)
    bay.style.transform =
      "scale(" + (1 + clamp(tail.top / innerHeight) * 0.2) + ")";
}
function queue() {
  if (!frame) frame = requestAnimationFrame(update);
}
addEventListener("scroll", queue, { passive: true });
addEventListener("resize", measure);
document.fonts.ready.then(measure);
const observer = new IntersectionObserver(
  (entries) =>
    entries.forEach((e) => {
      if (e.isIntersecting) {
        e.target.classList.remove("waiting");
        observer.unobserve(e.target);
      }
    }),
  { rootMargin: "0px 0px -6% 0px" },
);
function motion(on) {
  moving = on;
  root.classList.toggle("moving", moving);
  root.classList.toggle("static", !moving);
  const label = moving ? "Pause motion" : "Enable motion";
  $("#pause").setAttribute("aria-label", label);
  $("#pause").title = label;
  for (const el of [
    cut,
    lead,
    result,
    edges,
    city,
    story,
    story.firstElementChild,
    bay,
  ]) {
    el.removeAttribute("style");
    el.inert = false;
  }
  all(".enter").forEach((el) => {
    el.classList.toggle(
      "waiting",
      moving && el.getBoundingClientRect().top > innerHeight,
    );
    if (moving) observer.observe(el);
  });
  $(".lead .actions").inert = false;
  measure();
  startGlints();
}
$("#pause").onclick = () => {
  const oldY = scrollY,
    oldDistance = distance,
    oldHeight = $(".opening").offsetHeight,
    visibleHeight = $(".lead").offsetHeight;
  motion(!moving);
  const target =
    oldY >= oldDistance && !moving
      ? oldY - oldHeight + $(".opening").offsetHeight
      : moving
        ? oldY >= visibleHeight
          ? oldY - oldHeight + $(".opening").offsetHeight
          : oldY
        : oldY > oldDistance / 2
          ? $(".lead").offsetHeight
          : 0;
  scrollTo({ top: target, behavior: "instant" });
};
reduced.onchange = () => motion(!reduced.matches);

// Fine highlights on the bay, drawn on a low resolution transparent layer.
const canvas = $("canvas"),
  ctx = canvas.getContext("2d");
canvas.width = 1280;
canvas.height = 720;
const glints = Array.from({ length: 88 }, () => [
  Math.random(),
  Math.random(),
  Math.random() * 7,
]);
let glintFrame;
function startGlints() {
  cancelAnimationFrame(glintFrame);
  ctx.clearRect(0, 0, 1280, 720);
  if (!moving || document.hidden || scrollY > pin.offsetHeight * 1.3) return;
  function paint(t) {
    if (!moving || scrollY > pin.offsetHeight * 1.3) return;
    ctx.clearRect(0, 0, 1280, 720);
    for (const [x, y, seed] of glints) {
      const phase = t * 0.0008 + seed;
      ctx.fillStyle =
        "rgba(255,231,153," +
        0.7 * Math.pow(Math.max(0, Math.sin(phase)), 4) +
        ")";
      ctx.beginPath();
      ctx.ellipse(
        x * 1280 + Math.cos(phase) * 14,
        (720 * (((y - t * 0.000013) % 1) + 1)) % 720,
        seed * 0.33 + 0.65,
        seed * 0.33 + 0.65,
        0,
        0,
        7,
      );
      ctx.fill();
    }
    glintFrame = requestAnimationFrame(paint);
  }
  glintFrame = requestAnimationFrame(paint);
}
new IntersectionObserver(([v]) => {
  if (v.isIntersecting) startGlints();
}).observe(city);
document.addEventListener("visibilitychange", startGlints);
motion(!reduced.matches);

// Opt-in, locally synthesized dusk soundtrack. Schedule only the next few beats.
let audio,
  master,
  beat = 0,
  nextBeat,
  timer;
const sound = $("#sound");
function schedule() {
  const chords = [
    [110, 164.81, 220, 261.63, 329.63],
    [87.31, 130.81, 220, 261.63, 329.63],
    [130.81, 196, 246.94, 293.66, 392],
    [98, 146.83, 196, 246.94, 293.66],
  ];
  function note(freq, len, amp, attack, type) {
    const osc = audio.createOscillator(),
      gain = audio.createGain();
    osc.frequency.value = freq;
    osc.type = type;
    gain.gain.setValueAtTime(0, nextBeat);
    gain.gain.linearRampToValueAtTime(amp, nextBeat + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, nextBeat + len);
    osc.connect(gain).connect(master);
    osc.start(nextBeat);
    osc.stop(nextBeat + len);
  }
  nextBeat = Math.max(nextBeat, audio.currentTime);
  while (nextBeat < audio.currentTime + 0.5) {
    const chord = chords[Math.floor(beat / 8) % 4];
    if (beat % 8 === 0)
      chord.forEach((f) => note(f, 4.4, 0.046, 0.65, "triangle"));
    if (beat % 2 === 0) note(chord[0] / 2, 0.68, 0.09, 0.045, "sine");
    note(
      chord[[1, 2, 3, 2, 4, 3, 2, 3][beat % 8]] * 2,
      1.2,
      0.028,
      0.035,
      "sine",
    );
    beat++;
    nextBeat += 0.375;
  }
}
function quiet() {
  if (!audio) return;
  clearInterval(timer);
  master.gain.setTargetAtTime(0, audio.currentTime, 0.06);
  const old = audio;
  setTimeout(() => old.close(), 450);
  audio = null;
  sound.lastChild.nodeValue = "Sound off";
  sound.setAttribute("aria-pressed", "false");
}
sound.onclick = () => {
  if (audio) return quiet();
  audio = new AudioContext();
  audio.resume();
  master = audio.createGain();
  master.gain.value = 0.66;
  master.connect(audio.destination);
  nextBeat = audio.currentTime;
  beat = 0;
  schedule();
  timer = setInterval(schedule, 240);
  sound.lastChild.nodeValue = "Sound on";
  sound.setAttribute("aria-pressed", "true");
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden) quiet();
});

// Signed bars use the same axis across the three scenarios.
const money = (n) =>
  (n < 0 ? "−" : "") + "$" + Math.abs(Math.round(n)).toLocaleString("en-US");
const signed = (n) => (n > 0 ? "+" : "") + money(n);
function calculate() {
  const params = {};
  all("input").forEach((input) => {
    const k = input.id,
      v = Number(input.value);
    params[k] = v;
    const formatted =
      k === "volume"
        ? (v / 100).toFixed(2) + "×"
        : k === "removed"
          ? v + "%"
          : k === "lost"
            ? v + " of 5"
            : money(v);
    input.previousElementSibling.textContent = formatted;
    input.setAttribute("aria-valuetext", formatted);
  });
  const { hold, retry, price } = compareBeacon(params);
  const values = [hold, retry, price],
    low = Math.min(0, ...values),
    spread = Math.max(0, ...values) - low || 1;
  all(".row").forEach((row, i) => {
    const value = values[i];
    row.querySelector("strong").textContent = money(value);
    row.classList.toggle("negative", value < 0);
    row.style.setProperty("--zero", (-low / spread) * 100 + "%");
    const bar = row.querySelector("i");
    bar.style.left = ((Math.min(0, value) - low) / spread) * 100 + "%";
    bar.style.width = (Math.abs(value) / spread) * 100 + "%";
  });
  function effect(n) {
    return n === 0
      ? "breaks even"
      : (n > 0 ? "adds " : "costs ") + money(Math.abs(n)) + " a month";
  }
  $("#finding").textContent =
    "Compared with current terms, reducing retries " +
    effect(retry - hold) +
    ". Repricing " +
    effect(price - hold) +
    ".";
  $("#delta").textContent =
    "Monthly change    /    Retries " +
    signed(retry - hold) +
    "    /    Price " +
    signed(price - hold);
}
$("#controls").oninput = calculate;
$("#controls").onreset = () => requestAnimationFrame(calculate);
calculate();
