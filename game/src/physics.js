// The physics core: verlet particles, distance constraints, and circle collision. No
// drawing and no browser in here — step() advances the world one fixed step and returns the
// events that happened (breaks, thuds, splashes, explosions) so the caller can score them
// and play sounds without the engine knowing about either.
//
// A "body" is just particles joined by constraints: a beam is two nodes, a crate is four
// nodes with edges and a diagonal, a wheel is a hub with a ring of rim nodes. That is what
// makes structures collapse the way they do instead of sliding around as rigid boxes.
import { FIELD, GRAVITY, ITERATIONS, PIT, SUBSTEPS } from './config.js';
import { MATERIALS } from './materials.js';
import { clamp } from './vec.js';

let nextId = 1;

export function createParticle(x, y, radius, opts = {}) {
  const mass = opts.mass ?? 1;
  return {
    id: nextId++,
    x, y, px: x, py: y,
    r: radius,
    invMass: opts.fixed ? 0 : 1 / mass,
    fixed: !!opts.fixed,
    kind: opts.kind ?? 'node',
    material: opts.material ?? 'wood',
    // Balloon lift (upward acceleration) and thruster state live on the particle.
    lift: opts.lift ?? 0,
    thrust: opts.thrust ?? 0,
    thrustDir: opts.thrustDir ?? -Math.PI / 2,
    ignited: false,
    fuel: opts.fuel ?? 0,
    motor: !!opts.motor,
    dead: false,
  };
}

export function createConstraint(a, b, type, material) {
  const rest = Math.hypot(b.x - a.x, b.y - a.y);
  return {
    a: a.id, b: b.id, type, material,
    rest: Math.max(rest, 1),
    broken: false,
    // stress is 0..1+ : the worst pre-solve strain this step, over the break limit.
    stress: 0,
  };
}

export function createPhysics() {
  return {
    particles: [],
    constraints: [],
    wheels: [], // { hub, rim: [particle], radius }
    time: 0,
    wind: 0,
    gravityOn: true,
    events: [],
  };
}

export function particleById(world, id) {
  for (let i = 0; i < world.particles.length; i += 1) {
    if (world.particles[i].id === id) return world.particles[i];
  }
  return null;
}

export function addParticle(world, p) {
  world.particles.push(p);
  return p;
}

export function addConstraint(world, c) {
  world.constraints.push(c);
  return c;
}

function onGround(x) {
  return x < PIT.x0 || x > PIT.x1;
}

function collideGround(p, events) {
  if (!onGround(p.x)) return;
  if (p.y + p.r > FIELD.groundY) {
    const impact = p.y - p.py;
    p.y = FIELD.groundY - p.r;
    // Friction: the ground drags the particle's old position toward its new one.
    p.px = p.x - (p.x - p.px) * 0.82;
    if (impact > 4.5) events.push({ type: 'thud', x: p.x, y: FIELD.groundY, hard: impact > 9 });
    if (p.py > p.y) p.py = p.y;
  }
  if (p.x - p.r < 0) { p.x = p.r; p.px = p.x; }
  if (p.x + p.r > FIELD.width) { p.x = FIELD.width - p.r; p.px = p.x; }
  if (p.y - p.r < 0) { p.y = p.r; p.py = p.y; }
}

function collideParticles(world) {
  const ps = world.particles;
  for (let i = 0; i < ps.length; i += 1) {
    const a = ps[i];
    if (a.dead) continue;
    for (let j = i + 1; j < ps.length; j += 1) {
      const b = ps[j];
      if (b.dead) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const min = a.r + b.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const overlap = (min - d) / d;
      const wa = a.invMass / (a.invMass + b.invMass || 1);
      const wb = b.invMass / (a.invMass + b.invMass || 1);
      a.x -= dx * overlap * wa;
      a.y -= dy * overlap * wa;
      b.x += dx * overlap * wb;
      b.y += dy * overlap * wb;
    }
  }
}

function solveConstraints(world, grabbedId) {
  const ps = world.particles;
  const byId = new Map();
  for (const p of ps) byId.set(p.id, p);
  // Alternate the sweep direction each iteration: a one-way Gauss-Seidel sweep drags a
  // long structure sideways a little every step, and the lean feeds on itself until a
  // tower buckles. Alternating cancels that bias.
  for (let iter = 0; iter < ITERATIONS; iter += 1) {
    const list = iter % 2 === 0 ? world.constraints : [...world.constraints].reverse();
    for (const c of list) {
      if (c.broken) continue;
      const a = byId.get(c.a);
      const b = byId.get(c.b);
      if (!a || !b || a.dead || b.dead) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 0.0001;
      const strain = (d - c.rest) / c.rest;
      if (iter === 0) {
        // The pre-solve stretch is the load the joint carries this step.
        const limit = MATERIALS[c.material]?.breakStrain ?? 0.1;
        c.stress = clamp(Math.abs(strain) / limit, 0, 1.5);
        if (Math.abs(strain) > limit && a.id !== grabbedId && b.id !== grabbedId) {
          c.broken = true;
          world.events.push({ type: 'break', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, material: c.material });
          continue;
        }
      }
      // Ropes only pull, never push.
      if (c.type === 'rope' && d <= c.rest) continue;
      const k = c.type === 'spring' ? 0.18 : 1;
      const diff = ((d - c.rest) / d) * k;
      const wa = a.invMass / (a.invMass + b.invMass || 1);
      const wb = b.invMass / (a.invMass + b.invMass || 1);
      a.x += dx * diff * wa;
      a.y += dy * diff * wa;
      b.x -= dx * diff * wb;
      b.y -= dy * diff * wb;
    }
  }
}

/** Radial blast: shove every particle in range, snap nearby joints, report the event. */
export function explode(world, x, y, radius = 230, power = 34) {
  for (const p of world.particles) {
    if (p.dead || p.fixed) continue;
    const dx = p.x - x;
    const dy = p.y - y;
    const d = Math.hypot(dx, dy) || 1;
    if (d > radius) continue;
    const fall = 1 - d / radius;
    const push = power * fall;
    p.px -= (dx / d) * push;
    p.py -= (dy / d) * push - push * 0.35;
  }
  for (const c of world.constraints) {
    if (c.broken) continue;
    const a = particleById(world, c.a);
    const b = particleById(world, c.b);
    if (!a || !b) continue;
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    if (Math.hypot(mx - x, my - y) < radius * 0.55) {
      c.broken = true;
      world.events.push({ type: 'break', x: mx, y: my, material: c.material });
    }
  }
  world.events.push({ type: 'explosion', x, y, radius });
}

/**
 * One fixed step. `drive` is -1, 0 or 1: motor wheels spin that way. `grabbedId` is the
 * particle the player is dragging, if any: its joints never snap while held.
 */
export function stepPhysics(world, dt, drive, grabbedId) {
  world.events.length = 0;
  const sub = dt / SUBSTEPS;
  for (let s = 0; s < SUBSTEPS; s += 1) {
    world.time += sub;
    for (const p of world.particles) {
      if (p.dead || p.fixed) continue;
      const vx = (p.x - p.px) * 0.999;
      const vy = (p.y - p.py) * 0.999;
      let ax = world.wind * (p.kind === 'balloon' ? 1.6 : 0.25);
      let ay = world.gravityOn ? GRAVITY : 0;
      if (p.lift) ay -= p.lift;
      if (p.ignited && p.fuel > 0) {
        ax += Math.cos(p.thrustDir) * p.thrust;
        ay += Math.sin(p.thrustDir) * p.thrust;
        p.fuel -= sub * 22;
        if (Math.floor(world.time * 30) !== Math.floor((world.time - sub) * 30)) {
          world.events.push({ type: 'exhaust', x: p.x, y: p.y, dir: p.thrustDir });
        }
        if (p.fuel <= 0) p.ignited = false;
      }
      p.px = p.x;
      p.py = p.y;
      p.x += vx + ax * sub * sub;
      p.y += vy + ay * sub * sub;
    }
    // Motor wheels: spin the rim around the hub.
    if (drive !== 0) {
      for (const w of world.wheels) {
        const hub = particleById(world, w.hub);
        if (!hub || hub.dead) continue;
        for (const rimId of w.rim) {
          const rim = particleById(world, rimId);
          if (!rim || rim.dead || rim.fixed) continue;
          const dx = rim.x - hub.x;
          const dy = rim.y - hub.y;
          const len = Math.hypot(dx, dy) || 1;
          const tx = -dy / len;
          const ty = dx / len;
          rim.x += tx * drive * 230 * sub * sub * 60;
          rim.y += ty * drive * 230 * sub * sub * 60;
        }
      }
    }
    solveConstraints(world, grabbedId);
    for (const p of world.particles) {
      if (p.dead) continue;
      collideGround(p, world.events);
      // Fell into the canyon: gone with a splash, not stuck under the world.
      if (p.y > FIELD.height + 60) {
        p.dead = true;
        world.events.push({ type: 'splash', x: p.x, y: FIELD.height });
      }
    }
    collideParticles(world);
  }
  // Sweep the dead and the snapped.
  if (world.particles.some((p) => p.dead)) {
    world.particles = world.particles.filter((p) => !p.dead);
    world.wheels = world.wheels.filter((w) => particleById(world, w.hub) !== null);
  }
  world.constraints = world.constraints.filter((c) => !c.broken);
  return world.events;
}

export function countParts(world) {
  return world.particles.length + world.constraints.length;
}
