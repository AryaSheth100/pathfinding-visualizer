// Pathfinding and maze generation on a grid.
// Pure functions with no DOM access, so they run in the browser and in Node tests.
//
// A grid is { rows, cols, walls: Set<number>, weights: Map<number, number> }.
// Cells are numbered id = row * cols + col.

export const id = (g, r, c) => r * g.cols + c;
export const rc = (g, i) => [Math.floor(i / g.cols), i % g.cols];

export function neighbors(g, i) {
  const [r, c] = rc(g, i);
  const out = [];
  if (r > 0) out.push(i - g.cols);
  if (c < g.cols - 1) out.push(i + 1);
  if (r < g.rows - 1) out.push(i + g.cols);
  if (c > 0) out.push(i - 1);
  return out.filter((n) => !g.walls.has(n));
}

const cost = (g, i) => g.weights.get(i) ?? 1;

const manhattan = (g, a, b) => {
  const [r1, c1] = rc(g, a);
  const [r2, c2] = rc(g, b);
  return Math.abs(r1 - r2) + Math.abs(c1 - c2);
};

// Binary min-heap keyed on priority. O(log n) push/pop.
export class MinHeap {
  constructor() { this.items = []; }
  get size() { return this.items.length; }
  push(value, priority) {
    const a = this.items;
    a.push({ value, priority });
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p].priority <= a[i].priority) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.items;
    const top = a[0];
    const last = a.pop();
    if (a.length > 0) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < a.length && a[l].priority < a[m].priority) m = l;
        if (r < a.length && a[r].priority < a[m].priority) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top.value;
  }
}

function buildPath(prev, start, goal) {
  if (start !== goal && !prev.has(goal)) return [];
  const path = [goal];
  while (path[path.length - 1] !== start) path.push(prev.get(path[path.length - 1]));
  return path.reverse();
}

// Generic best-first search. `priority(g, node, gScore, goal)` decides the order:
//   Dijkstra: g          A*: g + h          Greedy: h
// Returns { visited: [ids in order explored], path: [ids], cost }.
function bestFirst(g, start, goal, priority) {
  const dist = new Map([[start, 0]]);
  const prev = new Map();
  const closed = new Set();
  const visited = [];
  const open = new MinHeap();
  open.push(start, priority(g, start, 0, goal));
  while (open.size) {
    const cur = open.pop();
    if (closed.has(cur)) continue; // stale heap entry
    closed.add(cur);
    visited.push(cur);
    if (cur === goal) break;
    for (const n of neighbors(g, cur)) {
      if (closed.has(n)) continue;
      const d = dist.get(cur) + cost(g, n);
      if (d < (dist.get(n) ?? Infinity)) {
        dist.set(n, d);
        prev.set(n, cur);
        open.push(n, priority(g, n, d, goal));
      }
    }
  }
  const path = buildPath(prev, start, goal);
  return { visited, path, cost: path.length ? dist.get(goal) : Infinity };
}

export const dijkstra = (g, s, t) => bestFirst(g, s, t, (_g, _n, d) => d);
// Tie-break on h so A* heads toward the goal among equal f-scores.
export const astar = (g, s, t) =>
  bestFirst(g, s, t, (gr, n, d, goal) => {
    const h = manhattan(gr, n, goal);
    return d + h + h * 1e-6;
  });
export const greedy = (g, s, t) => bestFirst(g, s, t, (gr, n, _d, goal) => manhattan(gr, n, goal));

// BFS ignores weights; shortest path by number of steps.
export function bfs(g, start, goal) {
  const prev = new Map();
  const seen = new Set([start]);
  const visited = [];
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    visited.push(cur);
    if (cur === goal) break;
    for (const n of neighbors(g, cur)) {
      if (!seen.has(n)) {
        seen.add(n);
        prev.set(n, cur);
        queue.push(n);
      }
    }
  }
  const path = buildPath(prev, start, goal);
  return { visited, path, cost: path.length ? path.slice(1).reduce((s, i) => s + cost(g, i), 0) : Infinity };
}

export const ALGORITHMS = { astar, dijkstra, bfs, greedy };

// Seeded PRNG (mulberry32) so mazes are reproducible in tests.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Randomized depth-first search maze ("recursive backtracker").
// Cells at odd (row, col) are rooms; walls between them get knocked down.
// Returns the set of wall ids; every room is reachable from every other.
export function generateMaze(rows, cols, random = Math.random) {
  const g = { rows, cols };
  const walls = new Set();
  for (let i = 0; i < rows * cols; i++) walls.add(i);
  const start = id(g, 1, 1);
  walls.delete(start);
  const stack = [start];
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const [r, c] = rc(g, cur);
    const options = [[-2, 0], [2, 0], [0, -2], [0, 2]]
      .map(([dr, dc]) => [r + dr, c + dc, r + dr / 2, c + dc / 2])
      .filter(([nr, nc]) => nr > 0 && nc > 0 && nr < rows - 1 && nc < cols - 1 && walls.has(id(g, nr, nc)));
    if (!options.length) { stack.pop(); continue; }
    const [nr, nc, wr, wc] = options[Math.floor(random() * options.length)];
    walls.delete(id(g, wr, wc));
    walls.delete(id(g, nr, nc));
    stack.push(id(g, nr, nc));
  }
  return walls;
}
