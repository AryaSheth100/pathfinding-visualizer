// UI layer: builds the grid, handles mouse input and animates algorithm output.
import { ALGORITHMS, generateMaze, id } from "./algorithms.js";

const ROWS = 23;
const COLS = Math.min(51, Math.floor((window.innerWidth - 40) / (window.innerWidth < 700 ? 15 : 23)) | 1);

const state = {
  grid: { rows: ROWS, cols: COLS, walls: new Set(), weights: new Map() },
  start: id({ cols: COLS }, 11, 5),
  goal: id({ cols: COLS }, 11, COLS - 6),
  running: false,
  timer: null,
};

const $ = (s) => document.querySelector(s);
const gridEl = $("#grid");
gridEl.style.gridTemplateColumns = `repeat(${COLS}, auto)`;
const cells = [];
for (let i = 0; i < ROWS * COLS; i++) {
  const el = document.createElement("div");
  el.className = "cell";
  el.dataset.i = i;
  gridEl.appendChild(el);
  cells.push(el);
}

function paint() {
  const { walls, weights } = state.grid;
  cells.forEach((el, i) => {
    el.className = "cell";
    if (walls.has(i)) el.classList.add("wall");
    else if (weights.has(i)) el.classList.add("weight");
    if (i === state.start) el.classList.add("start");
    if (i === state.goal) el.classList.add("goal");
  });
}

function clearSearch() {
  clearInterval(state.timer);
  state.running = false;
  $("#run").disabled = false;
  cells.forEach((el) => el.classList.remove("visited", "path"));
}

// ---- mouse / touch drawing ----
let drag = null; // "start" | "goal" | "draw"
function cellFromEvent(e) {
  const t = document.elementFromPoint(e.clientX, e.clientY);
  return t && t.classList.contains("cell") ? Number(t.dataset.i) : null;
}
function applyTool(i) {
  if (i === state.start || i === state.goal) return;
  const { walls, weights } = state.grid;
  const tool = $("#tool").value;
  walls.delete(i);
  weights.delete(i);
  if (tool === "wall") walls.add(i);
  if (tool === "weight") weights.set(i, 5);
}
gridEl.addEventListener("pointerdown", (e) => {
  const i = cellFromEvent(e);
  if (i === null || state.running) return;
  clearSearch();
  drag = i === state.start ? "start" : i === state.goal ? "goal" : "draw";
  if (drag === "draw") applyTool(i);
  paint();
});
window.addEventListener("pointermove", (e) => {
  if (!drag) return;
  const i = cellFromEvent(e);
  if (i === null) return;
  if (drag === "draw") applyTool(i);
  else if (!state.grid.walls.has(i) && i !== state.start && i !== state.goal) state[drag] = i;
  paint();
});
window.addEventListener("pointerup", () => (drag = null));

// ---- animation ----
function run() {
  clearSearch();
  const name = $("#algo").value;
  const t0 = performance.now();
  const { visited, path, cost } = ALGORITHMS[name](state.grid, state.start, state.goal);
  const ms = (performance.now() - t0).toFixed(2);
  const frames = [...visited.map((i) => ["visited", i]), ...path.map((i) => ["path", i])];
  state.running = true;
  $("#run").disabled = true;
  let k = 0;
  state.timer = setInterval(() => {
    const perTick = Number($("#speed").value);
    for (let n = 0; n < perTick && k < frames.length; n++, k++) {
      const [cls, i] = frames[k];
      if (i !== state.start && i !== state.goal) cells[i].classList.add(cls);
    }
    if (k >= frames.length) {
      clearInterval(state.timer);
      state.running = false;
      $("#run").disabled = false;
      $("#stats").textContent = path.length
        ? `${$("#algo").selectedOptions[0].text}: explored ${visited.length} cells, path length ${path.length - 1}, cost ${cost} (computed in ${ms} ms)`
        : `No path exists. Explored ${visited.length} cells.`;
    }
  }, 16);
}

$("#run").onclick = run;
$("#clear").onclick = () => {
  clearSearch();
  state.grid.walls.clear();
  state.grid.weights.clear();
  paint();
};
$("#maze").onclick = () => {
  clearSearch();
  state.grid.walls = generateMaze(ROWS, COLS);
  state.grid.weights.clear();
  // Snap start/goal onto open "room" cells (odd row, odd col).
  state.start = id(state.grid, 1, 1);
  state.goal = id(state.grid, ROWS - 2, COLS - 2);
  paint();
};

paint();
