// Everything the player (and the screenshot stager) builds with: find-or-make a joint node
// at a point, join two nodes with a beam/rope/spring, drop boulders, crates, wheels,
// balloons, thrusters and boom barrels, pin a joint, erase a part, and undo. A "node" is a
// small particle other parts snap to; reusing a node is what makes a tower one structure
// instead of a pile of loose sticks.
import { FIELD, SNAP_RADIUS } from './config.js';
import { addConstraint, addParticle, createConstraint, createParticle, explode, particleById } from './physics.js';

export function createBuilder(world) {
  let undoStack = [];

  function nearestNode(x, y, maxDist = SNAP_RADIUS) {
    let best = null;
    let bestD = maxDist;
    for (const p of world.particles) {
      if (p.dead || (p.kind !== 'node' && p.kind !== 'anchor' && p.kind !== 'hub')) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  function nearestParticle(x, y, maxDist = 30) {
    let best = null;
    let bestD = maxDist;
    for (const p of world.particles) {
      if (p.dead) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  function makeNode(x, y) {
    return addParticle(world, createParticle(x, y, 5, { kind: 'node', mass: 1.0 }));
  }

  function snapshot() {
    undoStack.push(JSON.stringify({
      particles: world.particles,
      constraints: world.constraints,
      wheels: world.wheels,
    }));
    if (undoStack.length > 40) undoStack.shift();
  }

  function undo() {
    const raw = undoStack.pop();
    if (!raw) return false;
    const data = JSON.parse(raw);
    world.particles = data.particles;
    world.constraints = data.constraints;
    world.wheels = data.wheels;
    return true;
  }

  function clearAll() {
    snapshot();
    world.particles = [];
    world.constraints = [];
    world.wheels = [];
  }

  function joinNodes(a, b, type, material) {
    if (a.id === b.id) return null;
    for (const c of world.constraints) {
      if ((c.a === a.id && c.b === b.id) || (c.a === b.id && c.b === a.id)) return null;
    }
    return addConstraint(world, createConstraint(a, b, type, material));
  }

  /** A beam/rope/spring between two points, snapping both ends to nearby joints. */
  function placeLink(x0, y0, x1, y1, type, material) {
    if (Math.hypot(x1 - x0, y1 - y0) < 14) return null;
    snapshot();
    const a = nearestNode(x0, y0) ?? makeNode(x0, y0);
    const b = nearestNode(x1, y1) ?? makeNode(x1, y1);
    return joinNodes(a, b, type, material);
  }

  function placeBall(x, y) {
    snapshot();
    return addParticle(world, createParticle(x, y, 17, { kind: 'ball', mass: 3.5, material: 'ball' }));
  }

  function placeCrate(x, y) {
    snapshot();
    const s = 23;
    const corners = [
      addParticle(world, createParticle(x - s, y - s, 5, { kind: 'node', mass: 1 })),
      addParticle(world, createParticle(x + s, y - s, 5, { kind: 'node', mass: 1 })),
      addParticle(world, createParticle(x + s, y + s, 5, { kind: 'node', mass: 1 })),
      addParticle(world, createParticle(x - s, y + s, 5, { kind: 'node', mass: 1 })),
    ];
    for (let i = 0; i < 4; i += 1) joinNodes(corners[i], corners[(i + 1) % 4], 'beam', 'crate');
    joinNodes(corners[0], corners[2], 'beam', 'crate');
    return corners[0];
  }

  function placeWheel(x, y) {
    snapshot();
    const hub = addParticle(world, createParticle(x, y, 8, { kind: 'hub', mass: 2, motor: true }));
    const rim = [];
    const n = 8;
    const radius = 34;
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2;
      rim.push(addParticle(world, createParticle(
        x + Math.cos(a) * radius, y + Math.sin(a) * radius, 6,
        { kind: 'rim', mass: 0.9 },
      )));
    }
    for (let i = 0; i < n; i += 1) {
      joinNodes(hub, rim[i], 'beam', 'spoke');
      joinNodes(rim[i], rim[(i + 1) % n], 'beam', 'rim');
    }
    world.wheels.push({ hub: hub.id, rim: rim.map((p) => p.id), radius });
    return hub;
  }

  function placeBalloon(x, y, lift = 1250) {
    snapshot();
    const anchor = nearestParticle(x, y + 40, 130);
    const balloon = addParticle(world, createParticle(x, y, 16, { kind: 'balloon', mass: 0.4, lift }));
    if (anchor) {
      const string = addParticle(world, createParticle(x, y + 34, 4, { kind: 'node', mass: 0.2 }));
      joinNodes(balloon, string, 'rope', 'balloon');
      joinNodes(string, anchor, 'rope', 'balloon');
    }
    return balloon;
  }

  function placeThruster(x, y) {
    snapshot();
    const host = nearestParticle(x, y, 60) ?? makeNode(x, y);
    const jet = addParticle(world, createParticle(x, y + 26, 9, {
      kind: 'thruster', mass: 2.0, thrust: 1400, thrustDir: -Math.PI / 2, fuel: 100,
    }));
    joinNodes(host, jet, 'beam', 'steel');
    jet.ignited = true;
    return jet;
  }

  function placeAnchor(x, y) {
    snapshot();
    const p = nearestParticle(x, y, 34);
    if (!p) return null;
    p.fixed = !p.fixed;
    p.kind = p.fixed ? 'anchor' : 'node';
    if (p.fixed) { p.px = p.x; p.py = p.y; }
    return p;
  }

  function placeBomb(x, y) {
    snapshot();
    return addParticle(world, createParticle(x, y, 14, { kind: 'bomb', mass: 2 }));
  }

  function detonateAt(x, y) {
    let best = null;
    let bestD = 60;
    for (const p of world.particles) {
      if (p.kind !== 'bomb') continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = p; }
    }
    if (!best) return false;
    explode(world, best.x, best.y);
    best.dead = true;
    return true;
  }

  function detonateAll() {
    const bombs = world.particles.filter((p) => p.kind === 'bomb');
    for (const b of bombs) explode(world, b.x, b.y);
    world.particles = world.particles.filter((p) => p.kind !== 'bomb');
    return bombs.length;
  }

  function eraseAt(x, y) {
    const p = nearestParticle(x, y, 30);
    if (!p) return false;
    snapshot();
    const id = p.id;
    world.constraints = world.constraints.filter((c) => c.a !== id && c.b !== id);
    world.wheels = world.wheels.filter((w) => w.hub !== id && !w.rim.includes(id));
    world.particles = world.particles.filter((q) => q.id !== id);
    return true;
  }

  /** The opening scene: a small tower, a cart and a boulder, so the sandbox is alive at once. */
  function buildDemoScene() {
    world.particles = [];
    world.constraints = [];
    world.wheels = [];
    undoStack = [];
    // Wooden tower on the left cliff.
    const baseY = FIELD.groundY;
    const tower = [];
    for (let level = 0; level < 4; level += 1) {
      const y = baseY - level * 52;
      const left = makeNode(150, y);
      const right = makeNode(230, y);
      tower.push(left, right);
      if (level > 0) {
        joinNodes(tower[(level - 1) * 2], left, 'beam', 'wood');
        joinNodes(tower[(level - 1) * 2 + 1], right, 'beam', 'wood');
        joinNodes(tower[(level - 1) * 2], right, 'beam', 'wood');
        joinNodes(tower[(level - 1) * 2 + 1], left, 'beam', 'wood');
      }
      joinNodes(left, right, 'beam', 'wood');
    }
    placeBall(190, baseY - 4 * 52 - 30);
    // Pin the tower's feet: a base that cannot slide keeps the whole tower standing.
    placeAnchor(150, baseY);
    placeAnchor(230, baseY);
    // A two-wheel cart on the right cliff, ready to drive.
    const hub1 = placeWheel(900, baseY - 34);
    const hub2 = placeWheel(990, baseY - 34);
    const deckA = makeNode(890, baseY - 78);
    const deckB = makeNode(1000, baseY - 78);
    joinNodes(hub1, deckA, 'beam', 'wood');
    joinNodes(hub2, deckB, 'beam', 'wood');
    joinNodes(deckA, deckB, 'beam', 'wood');
    joinNodes(hub1, deckB, 'beam', 'wood');
    joinNodes(hub2, deckA, 'beam', 'wood');
    placeCrate(945, baseY - 130);
    placeBall(420, baseY - 17);
    placeBomb(1150, baseY - 14);
  }

  return {
    nearestNode, nearestParticle, placeLink, placeBall, placeCrate, placeWheel,
    placeBalloon, placeThruster, placeAnchor, placeBomb, detonateAt, detonateAll,
    eraseAt, undo, clearAll, snapshot, buildDemoScene,
  };
}

export { particleById };
