"use strict";
const $ = (id) => document.getElementById(id);
const usd = (n) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD" });
const names = ["GPT-4.1 mini", "GPT-4.1", "o4-mini", "Claude 3.7 Sonnet"];
const { archive, replay } = evidence;
const row = (cells) =>
  "<tr>" +
  cells
    .map((v, i) =>
      i === 0 ? '<th scope="row">' + v + "</th>" : "<td>" + v + "</td>",
    )
    .join("") +
  "</tr>";
$("models").innerHTML = archive.models
  .map((m, i) =>
    row([
      names[i],
      m.passes + " (" + (m.passes / 4.56).toFixed(1) + "%)",
      m.reliable,
      usd(m.cost),
      "$" + (m.cost / m.passes).toFixed(3),
    ]),
  )
  .join("");
$("plot").innerHTML = names
  .map(
    (name) =>
      '<div class="series"><b>' +
      name +
      "</b><strong></strong><div><i></i><i></i></div></div>",
  )
  .join("");
function costs() {
  const price = Number($("cost").value);
  $("dollars").textContent = usd(price);
  $("cost").setAttribute("aria-valuetext", usd(price));
  const values = archive.models.map((m) => m.cost + price * (456 - m.passes));
  const max = Math.max(...values),
    min = Math.min(...values);
  document.querySelectorAll(".series").forEach((box, i) => {
    const base = archive.models[i].cost;
    box.querySelector("strong").textContent = usd(values[i]);
    box.querySelector("i").style.width = (base / max) * 100 + "%";
    box.querySelector("i+i").style.width =
      ((values[i] - base) / max) * 100 + "%";
    box.classList.toggle("best", values[i] === min);
  });
  const order = values.map((v, i) => i).sort((a, b) => values[a] - values[b]);
  const margin = values[order[1]] - min;
  $("winner").textContent =
    names[order[0]] +
    " has the lowest modeled spend at " +
    usd(price) +
    " per miss, " +
    (margin < 0.01 ? "less than one cent" : usd(margin)) +
    " below " +
    names[order[1]] +
    " across 456 attempts. " +
    (values[1] < values[0] ? "Compared with GPT-4.1 mini, GPT-4.1 saves " : "Compared with GPT-4.1, mini saves ") +
    usd(Math.abs(values[1]-values[0])) + ".";
}
$("cost").oninput = costs;
for (const button of document.querySelectorAll("[data-price]"))
  button.onclick = () => {
    $("cost").value = button.dataset.price;
    costs();
  };
costs();
function show(view) {
  const result = replay[view];
  document
    .querySelectorAll("[data-view]")
    .forEach((b) => b.setAttribute("aria-pressed", b.dataset.view === view));
  $("condition").textContent =
    view === "quote"
      ? "The model receives the simulator’s net refund quote alongside the item price and fees. The checker uses only the components."
      : "In this deliberate stress test, we withhold the net quote from the model. Both approaches use the same adjusted item price and fee breakdown.";
  $("replay").innerHTML = [
    ["Model alone", result.model],
    ["Model + rules", result.checked],
  ]
    .map(([name, m]) => row([name, 168 - m.mistakes, m.passes, m.allThree]))
    .join("");
  $("finding").textContent =
    "The rule check changed " +
    result.checked.fixes +
    " of 168 amounts. It turned " +
    result.helped +
    " failed state checks into passes and " +
    result.hurt +
    " passes into failures. " +
    (result.model.invalid
      ? result.model.invalid + " invalid responses. "
      : "") +
    "Before checking, simulated overpayments totaled " +
    usd(result.over) +
    " and underpayments totaled " +
    usd(result.under) +
    " across the three repeats.";
}
for (const b of document.querySelectorAll("[data-view]"))
  b.onclick = () => show(b.dataset.view);
show("quote");
$("trials").innerHTML = archive.taskMatrix
  .map(([task, ...values]) =>
    row([
      task,
      ...values.map(
        (s) =>
          '<span aria-label="' +
          [...s].map((n) => (n === "1" ? "pass" : "miss")).join(", ") +
          '">' +
          [...s].map((n) => (n === "1" ? "●" : "–")).join(" ") +
          "</span>",
      ),
    ]),
  )
  .join("");
const source =
  "https://github.com/microsoft/STATE-Bench/blob/9f947e10e4be541535548e0b95651225afbafa1d/datasets/train_task_trajectories/customer_support/";
$("cases").innerHTML = replay.taskMatrix
  .map(([id, ...values]) =>
    row([
      '<a href="' +
        source +
        encodeURIComponent(id) +
        '.json">' +
        id.replaceAll("_", " ") +
        " ↗</a>",
      ...values,
    ]),
  )
  .join("");
