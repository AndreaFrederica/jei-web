// Adapted from CalculatorCirrus DagHitTester and DagEdgeRenderer (MIT, see THIRD-PARTY_LICENSES.md).
type Point = [number, number];
export type Box = { id: string; x: number; y: number; width: number; height: number };
export type Wire = {
  id: string;
  data?: { returnY?: number; trunk?: string };
  source: string;
  target: string;
  sourceX: number;
  sourceY: number;
  targetX: number;
  targetY: number;
};

function draw(points: Point[], junction?: Point) {
  const vertices = [points[0]!];
  let best = -1;
  let labelX = 0,
    labelY = 0;
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i]!;
    const [px, py] = points[i - 1]!;
    const length = Math.hypot(x - px, y - py);
    const score = length * (y === py ? 1.5 : 1);
    if (score > best) {
      best = score;
      labelX = (x + px) / 2;
      labelY = (y + py) / 2;
    }
    const next = points[i + 1];
    if (next) {
      const dx = next[0] - x,
        dy = next[1] - y;
      const out = Math.hypot(dx, dy);
      const cut = Math.min(7, 0.38 * Math.min(length, out));
      if (cut >= 1.2) {
        vertices.push(
          [x + ((px - x) * cut) / length, y + ((py - y) * cut) / length],
          [x + (dx * cut) / out, y + (dy * cut) / out],
        );
        continue;
      }
    }
    vertices.push([x, y]);
  }
  return { junction, path: 'M' + vertices.join(' L'), labelX, labelY };
}

// Work in (flow, perpendicular) coordinates for both planner orientations.
export function routeWires(wires: Wire[], boxes: Box[], vertical: boolean, reverse = false) {
  const sign = reverse ? -1 : 1;
  const axis = (w: Wire) => sign * (vertical ? w.sourceY : w.sourceX);
  const end = (w: Wire) => sign * (vertical ? w.targetY : w.targetX);
  const branches = new Map<string, Wire[]>();
  for (const w of wires)
    if (w.data?.trunk && end(w) - axis(w) > 72) {
      const group = branches.get(w.data.trunk) ?? [];
      group.push(w);
      branches.set(w.data.trunk, group);
    }
  const obstacles = boxes.map(({ id, x, y, width, height }) => ({
    id,
    left: sign * (vertical ? y : x) - (reverse ? (vertical ? height : width) : 0) - 10,
    right: sign * (vertical ? y : x) + (reverse ? 0 : vertical ? height : width) + 10,
    top: (vertical ? x : y) - 10,
    bottom: (vertical ? x + width : y + height) + 10,
  }));
  const routes = new Map<string, ReturnType<typeof draw>>();
  const tracks = new Map<number, [number, number][]>();
  function reserve(a: number, p: number, q: number) {
    const key = Math.round(a / 8);
    const spans = tracks.get(key) ?? [];
    spans.push([Math.min(p, q), Math.max(p, q)]);
    tracks.set(key, spans);
  }
  function busy(a: number, p: number, q: number) {
    return tracks
      .get(Math.round(a / 8))
      ?.some(([lo, hi]) => lo < Math.max(p, q) && hi > Math.min(p, q));
  }
  const buses: { lo: number; hi: number; y: number }[] = [];
  for (const w of wires) {
    const a = axis(w),
      b = end(w);
    const p = vertical ? w.sourceX : w.sourceY,
      q = vertical ? w.targetX : w.targetY;
    if (![a, b, p, q].every(Number.isFinite)) continue;
    const near = obstacles.filter(
      (o) => o.right >= Math.min(a, b) - 32 && o.left <= Math.max(a, b) + 32,
    );
    function cross(x: number, l: number, h: number) {
      return near.some(
        (o) => x > o.left && x < o.right && Math.min(l, h) < o.bottom && Math.max(l, h) > o.top,
      );
    }
    function along(y: number, l: number, h: number, ignore?: string) {
      return near.some(
        (o) =>
          o.id !== ignore &&
          y > o.top &&
          y < o.bottom &&
          Math.min(l, h) < o.right &&
          Math.max(l, h) > o.left,
      );
    }
    let junction: Point | undefined;
    const project = ([x, y]: Point): Point => (vertical ? [y, sign * x] : [sign * x, y]);
    function finish(...middle: Point[]) {
      const pts: Point[] = [[a, p], ...middle, [b, q]];
      routes.set(w.id, draw(pts.map(project), junction));
    }
    const gap = b - a;
    const rail = w.data?.returnY;
    if (
      rail !== undefined &&
      !vertical &&
      !reverse &&
      gap < 0 &&
      !along(rail, b - 24, a + 24) &&
      !cross(a + 24, p, rail) &&
      !cross(b - 24, q, rail)
    ) {
      finish([a + 24, p], [a + 24, rail], [b - 24, rail], [b - 24, q]);
      continue;
    }
    const group = branches.get(w.data?.trunk ?? '');
    if (group && group.length > 1 && gap > 72) {
      const turn = a + 36;
      if (!cross(turn, p, q) && !along(q, turn, b, w.target) && !along(p, a, turn, w.source)) {
        const continues = group.some((other) => {
          const y = vertical ? other.targetX : other.targetY;
          return (
            other !== w &&
            (q === p ? y !== p : (y - p) / (q - p) > 1) &&
            !cross(turn, p, y) &&
            !along(y, turn, end(other), other.target)
          );
        });
        if (continues) junction = project([turn, q]);
        else if (
          q > p &&
          group.some((other) => {
            const y = vertical ? other.targetX : other.targetY;
            return y < p && !cross(turn, p, y) && !along(y, turn, end(other), other.target);
          })
        )
          junction = project([turn, p]);
        if (p === q) finish();
        else finish([turn, p], [turn, q]);
        reserve(turn, p, q);
        continue;
      }
    }
    if (gap > 0) {
      const mid = (a + b) / 2;
      const candidates = [mid, mid - 9, mid + 9, mid - 18, mid + 18, a + 14, b - 14];
      const turn = candidates.find(
        (x) =>
          x > a &&
          x < b &&
          !busy(x, p, q) &&
          !cross(x, p, q) &&
          !along(p, a, x, w.source) &&
          !along(q, x, b, w.target),
      );
      if (turn !== undefined) {
        if (p === q) finish();
        else {
          reserve(turn, p, q);
          finish([turn, p], [turn, q]);
        }
        continue;
      }
    }
    // Find an open bus between the exit and entry columns, including return edges.
    const stub = gap > 0 ? Math.min(16, gap / 3) : 16;
    const exit = a + stub,
      entry = b - stub;
    const spans = near.filter(
      (o) => o.left < Math.max(exit, entry) && o.right > Math.min(exit, entry),
    );
    const center = (p + q) / 2;
    const lo = Math.min(exit, entry),
      hi = Math.max(exit, entry);
    const occupied = buses.filter((t) => t.lo < hi && t.hi > lo);
    const lanes = [
      center,
      ...spans.flatMap((o) => [o.top, o.bottom]),
      ...occupied.flatMap((t) => [t.y - 9, t.y + 9]),
    ].sort((x, y) => Math.abs(x - center) - Math.abs(y - center));
    const clear = (y: number) =>
      !along(y, exit, entry) && !cross(exit, p, y) && !cross(entry, y, q);
    const lane =
      lanes.find((y) => !occupied.some((t) => Math.abs(t.y - y) < 8) && clear(y)) ??
      lanes.find(clear);
    // Overlapping dragged cards can close both exits. Keep endpoints attached until separated.
    const bus = lane ?? Math.min(p, q, ...spans.map((o) => o.top)) - 12;
    buses.push({ lo, hi, y: bus });
    finish(
      [exit, p],
      ...([...(bus === p ? [] : [[exit, bus]]), ...(bus === q ? [] : [[entry, bus]])] as Point[]),
      [entry, q],
    );
  }
  return routes;
}
