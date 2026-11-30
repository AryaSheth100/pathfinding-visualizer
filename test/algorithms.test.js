import { test } from "node:test";
import assert from "node:assert/strict";
import { astar, dijkstra, bfs, greedy, generateMaze, rng, id, MinHeap, neighbors } from "../src/algorithms.js";

const grid = (rows, cols, walls = [], weights = []) => ({
  rows, cols, walls: new Set(walls), weights: new Map(weights),
});

test("min-heap pops in priority order", () => {
  const h = new MinHeap();
  const r = rng(1);
  const vals = Array.from({ length: 200 }, () => Math.floor(r() * 1000));
  vals.forEach((v) => h.push(v, v));
  const out = [];
  while (h.size) out.push(h.pop());
  assert.deepEqual(out, [...vals].sort((a, b) => a - b));
});

test("open grid: all optimal algorithms find a shortest path", () => {
  const g = grid(10, 10);
  for (const algo of [astar, dijkstra, bfs]) {
    const { path, cost } = algo(g, 0, 99);
    assert.equal(path.length, 19);
    assert.equal(cost, 18);
    assert.equal(path[0], 0);
    assert.equal(path.at(-1), 99);
  }
});

test("A* explores fewer cells than Dijkstra on an open grid", () => {
  const g = grid(30, 30);
  const a = astar(g, id(g, 15, 2), id(g, 15, 27));
  const d = dijkstra(g, id(g, 15, 2), id(g, 15, 27));
  assert.equal(a.cost, d.cost);
  assert.ok(a.visited.length < d.visited.length / 3, `${a.visited.length} vs ${d.visited.length}`);
});

test("weights: Dijkstra and A* route around heavy cells, BFS does not", () => {
  // 3x5 grid; the straight middle row is expensive.
  const g = grid(3, 5, [], [[6, 50], [7, 50], [8, 50]]);
  const s = id(g, 1, 0), t = id(g, 1, 4);
  assert.equal(dijkstra(g, s, t).cost, 6);
  assert.equal(astar(g, s, t).cost, 6);
  assert.ok(bfs(g, s, t).cost > 6);
});

test("paths never pass through walls and every step is adjacent", () => {
  const walls = generateMaze(21, 21, rng(7));
  const g = { rows: 21, cols: 21, walls, weights: new Map() };
  for (const algo of [astar, dijkstra, bfs, greedy]) {
    const { path } = algo(g, id(g, 1, 1), id(g, 19, 19));
    assert.ok(path.length > 0);
    for (let i = 1; i < path.length; i++) {
      assert.ok(!walls.has(path[i]));
      assert.ok(neighbors(g, path[i - 1]).includes(path[i]));
    }
  }
});

test("unreachable goal returns empty path", () => {
  // Wall off column 2 completely
  const g = grid(3, 5, [2, 7, 12]);
  for (const algo of [astar, dijkstra, bfs, greedy]) {
    const r = algo(g, 0, 4);
    assert.deepEqual(r.path, []);
    assert.equal(r.cost, Infinity);
  }
});

test("maze is a perfect maze: every room reachable", () => {
  const rows = 15, cols = 25;
  const walls = generateMaze(rows, cols, rng(42));
  const g = { rows, cols, walls, weights: new Map() };
  const reached = new Set(bfs(g, id(g, 1, 1), -1).visited);
  for (let r = 1; r < rows - 1; r += 2)
    for (let c = 1; c < cols - 1; c += 2) assert.ok(reached.has(id(g, r, c)), `room ${r},${c}`);
});
