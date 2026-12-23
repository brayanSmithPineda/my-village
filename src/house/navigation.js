// Search a quarter-metre grid only when a destination is picked. Test the
// actual wall segments so doors and the ends of walls have the same clearance
// for automatic routes and manual movement.
export function walkRoute(start, target, blocked) {
  const step = 0.25;
  const key = (x, z) => Math.round(x / step) * 100 + Math.round(z / step);
  const queue = [{ x: start.x, z: start.z, parent: null }];
  const seen = new Set([key(start.x, start.z)]);
  let best = queue[0],
    distance = Infinity;
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i];
    const d = Math.hypot(p.x - target.x, p.z - target.z);
    if (d < distance) {
      best = p;
      distance = d;
    }
    if (d < step * 0.75) break;
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const x = p.x + dx * step,
        z = p.z + dz * step,
        id = key(x, z);
      if (seen.has(id)) continue;
      seen.add(id);
      if (!blocked(x, z)) queue.push({ x, z, parent: p });
    }
  }
  // Skip intermediate cells on straight, clear stretches.
  const clear = (a, b) => {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.08);
    for (let i = 1; i < n; i++) if (blocked(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) return false;
    return true;
  };
  const route = [];
  while (best.parent) {
    route.unshift({ x: best.x, z: best.z });
    let next = best.parent;
    while (next.parent && clear(next.parent, best)) next = next.parent;
    best = next;
  }
  return route;
}

export function thumbstick(el) {
  const stick = { x: 0, y: 0 };
  let pointer;
  const move = (e) => {
    if (pointer !== e.pointerId) return;
    const r = el.getBoundingClientRect(),
      dx = e.clientX - r.left - r.width / 2,
      dy = e.clientY - r.top - r.height / 2;
    const radius = r.width * 0.3;
    const scale = Math.max(radius, Math.hypot(dx, dy));
    stick.x = dx / scale;
    stick.y = dy / scale;
    el.firstElementChild.style.transform = `translate(${stick.x * radius}px,${stick.y * radius}px)`;
  };
  stick.reset = () => {
    pointer = null;
    stick.x = stick.y = 0;
    el.firstElementChild.style.transform = '';
  };
  el.onpointerdown = (e) => {
    if (pointer != null) return;
    pointer = e.pointerId;
    el.setPointerCapture(pointer);
    move(e);
  };
  el.onpointermove = move;
  el.onlostpointercapture =
    el.onpointerup =
    el.onpointercancel =
      (e) => {
        if (pointer === e.pointerId) stick.reset();
      };
  return stick;
}
