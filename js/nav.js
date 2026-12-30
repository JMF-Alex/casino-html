// Grid pathfinding so click-to-walk goes around buildings. Pure: tested in Node.
export function createNav(bounds, obstacles, pad = 0.45) {
  const { x0, x1, z0, z1 } = bounds;
  const W = Math.round(x1 - x0) + 1, H = Math.round(z1 - z0) + 1;
  const blocked = (x, z) =>
    x < x0 || x > x1 || z < z0 || z > z1 ||
    obstacles.some((o) => (o.r ? Math.hypot(x - o.x, z - o.z) < o.r + pad : x > o.x0 - pad && x < o.x1 + pad && z > o.z0 - pad && z < o.z1 + pad));
  const grid = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) grid[j * W + i] = blocked(x0 + i, z0 + j) ? 1 : 0;

  const clear = (a, b) => {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.3);
    for (let k = 1; k <= n; k++) if (blocked(a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n)) return false;
    return true;
  };
  // Closest open cell to a point (rings outwards).
  const cellNear = (p) => {
    const ci = Math.round(p.x - x0), cj = Math.round(p.z - z0);
    for (let r = 0; r < 12; r++) {
      let best = -1, bd = Infinity;
      for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
        if (i < 0 || j < 0 || i >= W || j >= H || grid[j * W + i]) continue;
        const d = Math.hypot(x0 + i - p.x, z0 + j - p.z);
        if (d < bd) { bd = d; best = j * W + i; }
      }
      if (best >= 0) return best;
    }
    return -1;
  };

  // Returns waypoints [{x, z}, ...] ending at (or next to) `to`; empty if unreachable.
  function path(from, to) {
    if (!blocked(to.x, to.z) && clear(from, to)) return [{ x: to.x, z: to.z }];
    const start = cellNear(from), goal = cellNear(to);
    if (start < 0 || goal < 0) return [];
    const came = new Int32Array(W * H).fill(-1), cost = new Float32Array(W * H).fill(Infinity);
    const gx = goal % W, gz = Math.floor(goal / W);
    const open = [[0, start]];
    cost[start] = 0;
    // binary heap keyed on [score, cell]
    const push = (item) => {
      let i = open.push(item) - 1;
      while (i) {
        const p = (i - 1) >> 1;
        if (open[p][0] <= open[i][0]) break;
        [open[p], open[i]] = [open[i], open[p]]; i = p;
      }
    };
    const pop = () => {
      const top = open[0], last = open.pop();
      if (open.length) {
        open[0] = last;
        for (let i = 0; ;) {
          let c = i * 2 + 1;
          if (c >= open.length) break;
          if (c + 1 < open.length && open[c + 1][0] < open[c][0]) c++;
          if (open[i][0] <= open[c][0]) break;
          [open[i], open[c]] = [open[c], open[i]]; i = c;
        }
      }
      return top;
    };
    while (open.length) {
      const [, cur] = pop();
      if (cur === goal) break;
      const ci = cur % W, cj = Math.floor(cur / W);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const i = ci + di, j = cj + dj;
        if ((!di && !dj) || i < 0 || j < 0 || i >= W || j >= H || grid[j * W + i]) continue;
        if (di && dj && (grid[cj * W + i] || grid[j * W + ci])) continue; // no corner cutting
        const n = j * W + i, c = cost[cur] + Math.hypot(di, dj);
        if (c >= cost[n]) continue;
        cost[n] = c; came[n] = cur;
        push([c + Math.hypot(i - gx, j - gz), n]);
      }
    }
    if (goal !== start && came[goal] < 0) return [];
    const cells = [];
    for (let c = goal; c >= 0 && c !== start; c = came[c]) cells.unshift({ x: x0 + (c % W), z: z0 + Math.floor(c / W) });
    if (!blocked(to.x, to.z)) cells.push({ x: to.x, z: to.z });
    // Drop waypoints we can walk straight past.
    const out = [];
    let at = from;
    for (let i = 0; i < cells.length; i++) {
      if (i + 1 < cells.length && clear(at, cells[i + 1])) continue;
      out.push(cells[i]); at = cells[i];
    }
    return out;
  }
  return { blocked, path };
}
