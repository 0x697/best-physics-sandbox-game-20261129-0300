// The three goals and how they are judged, from the physics state alone: the tower goal
// watches the highest part stay above the sky line, the bridge goal watches a boulder
// reach the far cliff, the vehicle goal watches a wheel hub pass the finish flag.
import { FINISH_X, PIT, SKY_LINE_Y } from './config.js';
import { FIELD } from './config.js';

export function createGoals() {
  const state = {
    tower: { done: false, hold: 0 },
    bridge: { done: false },
    vehicle: { done: false },
  };
  return state;
}

/** Advance the goals one step; returns the ids completed by this step. */
export function updateGoals(goals, world, dt) {
  const done = [];
  if (!goals.tower.done) {
    let top = FIELD.groundY;
    for (const p of world.particles) {
      if (!p.dead && p.y < top) top = p.y;
    }
    if (top < SKY_LINE_Y) {
      goals.tower.hold += dt;
      if (goals.tower.hold >= 3) {
        goals.tower.done = true;
        done.push('tower');
      }
    } else {
      goals.tower.hold = 0;
    }
  }
  if (!goals.bridge.done) {
    for (const p of world.particles) {
      if (!p.dead && p.kind === 'ball' && p.x > PIT.x1 + 20 && p.y > FIELD.groundY - 40) {
        goals.bridge.done = true;
        done.push('bridge');
        break;
      }
    }
  }
  if (!goals.vehicle.done) {
    for (const w of world.wheels) {
      const hub = world.particles.find((p) => p.id === w.hub);
      if (hub && !hub.dead && hub.x > FINISH_X) {
        goals.vehicle.done = true;
        done.push('vehicle');
        break;
      }
    }
  }
  return done;
}
