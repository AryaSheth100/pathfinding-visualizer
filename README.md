# Pathfinding Visualizer

An interactive, zero-dependency web app that animates how **A\***, **Dijkstra**, **breadth-first search** and **greedy best-first search** explore a grid. Draw walls and weighted "mud" cells, generate random mazes, drag the start and goal around, and compare how many cells each algorithm has to look at.

**Live demo:** https://aryasheth100.github.io/pathfinding-visualizer/

## Features

- Four search algorithms behind one shared implementation
- Hand-written binary min-heap priority queue
- Weighted cells (cost 5) so Dijkstra/A\* and BFS actually behave differently
- Perfect-maze generator (randomized depth-first search)
- Click-and-drag drawing, draggable start/goal, adjustable animation speed
- Algorithms are pure functions with no DOM access, unit-tested with Node's built-in test runner

## Run it

```bash
python3 -m http.server   # or: npx serve .
# open http://localhost:8000
npm test                 # run the algorithm tests (Node 18+)
```

## How it works

### The grid
Every cell gets a number: `id = row * cols + col`. Walls are a `Set` of ids, and weighted cells are a `Map` from id to cost. A cell's neighbours are the up/down/left/right ids that aren't walls.

### One algorithm, four behaviours
Dijkstra, A\* and greedy search are the same loop (`bestFirst` in `src/algorithms.js`):

1. Put the start in a priority queue.
2. Pop the cell with the **lowest priority** and mark it visited.
3. For each neighbour, compute the cost of reaching it through the current cell. If that's cheaper than any route found before, record it (and remember which cell we came from), then push it into the queue.
4. Stop when the goal is popped, then follow the "came from" links backwards to rebuild the path.

The only difference between them is what "priority" means:

| Algorithm | Priority | Result |
|---|---|---|
| Dijkstra | `g`: cost so far | Always finds the cheapest path, but explores in every direction like a ripple |
| A\* | `g + h`: cost so far + estimated cost left | Still finds the cheapest path, but explores toward the goal |
| Greedy | `h`: estimated cost left | Very fast, but the path it finds can be far from optimal |

`h` is the **Manhattan distance** (`|Δrow| + |Δcol|`). Moving one cell always costs at least 1, so `h` never *over*estimates the true remaining cost. That property ("admissible") is what guarantees A\* still finds an optimal path. The tests check that A\* finds the same cost as Dijkstra while exploring less than a third as many cells on an open grid.

BFS uses a plain FIFO queue and ignores weights. It finds the path with the fewest *steps*, which isn't always the cheapest once weights are involved (also covered by a test).

### The priority queue
`MinHeap` is a binary heap stored in an array. The children of index `i` sit at `2i+1` and `2i+2`. `push` adds to the end and "bubbles up" while the parent is larger; `pop` moves the last item to the root and "sinks it down". Both take O(log n).

Instead of a "decrease-key" operation, the code pushes a cell again whenever it finds a cheaper route, and skips stale copies when they're popped (`if (closed.has(cur)) continue`). It's a common trick that keeps the heap simple.

### Maze generation
`generateMaze` starts with the grid full of walls. Cells at odd (row, col) positions are "rooms". It runs a depth-first walk: from the current room, pick a random unvisited room two cells away, knock down the wall between them, and move there. When it gets stuck, it backtracks. The result is a *perfect maze*: exactly one route between any two rooms, with no loops. A seeded random number generator (`mulberry32`) makes mazes reproducible in tests.

### Animation
The algorithm runs instantly and returns the order cells were visited. `app.js` then replays that list with `setInterval`, adding CSS classes to a few cells per frame. Keeping the algorithms separate from the drawing is what makes them easy to test.

## Project layout

```
index.html
src/algorithms.js   # grid helpers, MinHeap, BFS/Dijkstra/A*/greedy, maze generator
src/app.js          # DOM, input handling, animation
src/style.css
test/algorithms.test.js
```
