// The screenshot scenes behind ?shot=tower|bridge|vehicle|blast. Each one builds a real
// scene with the same builder the player uses, then steps the real physics forward for a
// fixed number of steps, so the frame is what the game really looks like and the same seed
// always gives the same frame. The four shots cover the four things the brief asks the
// screenshots to show: built parts in motion, a structure mid-collapse, a vehicle
// mid-flight, and the build toolbar with a visible player construction.
import { FIELD, PIT, STEP } from './config.js';
import { stepPhysics } from './physics.js';

function runSteps(world, seconds, drive = 0) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) stepPhysics(world, STEP, drive, null);
}

function towerShot(world, builder) {
  // A tall X-braced tower, base pinned to the cliff, reaching past the sky line with a
  // boulder balanced on top; a crane arm holds a hanging load and a balloon lifts a crate.
  builder.buildDemoScene();
  const baseY = FIELD.groundY;
  const x0 = 330;
  const x1 = 430;
  const spacing = 54;
  const levels = 9;
  for (let level = 1; level <= levels; level += 1) {
    const yTop = baseY - level * spacing;
    const yBot = baseY - (level - 1) * spacing;
    const mat = level <= 3 ? 'steel' : 'wood';
    builder.placeLink(x0, yBot, x0, yTop, 'beam', mat);
    builder.placeLink(x1, yBot, x1, yTop, 'beam', mat);
    builder.placeLink(x0, yTop, x1, yTop, 'beam', mat);
    builder.placeLink(x0, yBot, x1, yTop, 'beam', mat);
    builder.placeLink(x1, yBot, x0, yTop, 'beam', mat);
  }
  builder.placeAnchor(x0, baseY);
  builder.placeAnchor(x1, baseY);
  // A mid joint on the top beam makes a cradle the boulder can sit in.
  builder.placeLink(x0, baseY - levels * spacing, (x0 + x1) / 2, baseY - levels * spacing, 'beam', 'wood');
  builder.placeLink((x0 + x1) / 2, baseY - levels * spacing, x1, baseY - levels * spacing, 'beam', 'wood');
  builder.placeBall((x0 + x1) / 2, baseY - levels * spacing - 20);
  // Crane arm off the tower's LEFT side, over land: rope down to a hanging crate, and a
  // balloon tied to that crate so it bobs instead of yanking the tower.
  builder.placeCrate(x0 - 110, baseY - levels * spacing + 83);
  builder.placeLink(x0, baseY - levels * spacing, x0 - 110, baseY - levels * spacing - 30, 'beam', 'wood');
  builder.placeLink(x0 - 110, baseY - levels * spacing - 30, x0 - 133, baseY - levels * spacing + 60, 'rope', 'rope');
  builder.placeBalloon(x0 - 110, baseY - levels * spacing + 130);
  runSteps(world, 1.6);
  return 'play';
}

function bridgeShot(world, builder) {
  builder.buildDemoScene();
  // A triangulated truss bridge across the canyon: a steel bottom chord (the deck), a wood
  // top chord, verticals and diagonals between them, both ends pinned to the cliffs — then
  // a crate and a boulder in the middle, so the frame sags and strains mid-span.
  const yDeck = FIELD.groundY - 40;
  const yTop = yDeck - 44;
  const step = 40;
  for (let x = PIT.x0; x < PIT.x1; x += step) {
    const x2 = Math.min(x + step, PIT.x1);
    builder.placeLink(x, yDeck, x2, yDeck, 'beam', 'steel');
    builder.placeLink(x, yTop, x2, yTop, 'beam', 'wood');
    builder.placeLink(x, yDeck, x, yTop, 'beam', 'wood');
    builder.placeLink(x, yDeck, x2, yTop, 'beam', 'wood');
    builder.placeLink(x2, yDeck, x, yTop, 'beam', 'wood');
  }
  builder.placeLink(PIT.x1, yDeck, PIT.x1, yTop, 'beam', 'wood');
  builder.placeAnchor(PIT.x0, yDeck);
  builder.placeAnchor(PIT.x1, yDeck);
  builder.placeCrate(640, yTop - 23);
  runSteps(world, 2.0);
  return 'play';
}

function vehicleShot(world, builder) {
  // A clean scene with one cart only: two motor wheels, a wood deck, a crate, a balloon
  // and a lit thruster, driven fast off the left cliff so the frame catches it sailing
  // over the canyon, wheels spinning, with a small pinned tower left behind for scale.
  builder.clearAll();
  const baseY = FIELD.groundY;
  // A small pinned tower on the left, built cell by cell (verticals join each level to
  // the one below it), as set dressing the cart drives away from.
  builder.placeLink(140, baseY, 220, baseY, 'beam', 'wood');
  for (let level = 1; level <= 3; level += 1) {
    const yTop = baseY - level * 52;
    const yBot = baseY - (level - 1) * 52;
    builder.placeLink(140, yTop, 140, yBot, 'beam', 'wood');
    builder.placeLink(220, yTop, 220, yBot, 'beam', 'wood');
    builder.placeLink(140, yTop, 220, yTop, 'beam', 'wood');
    builder.placeLink(140, yBot, 220, yTop, 'beam', 'wood');
    builder.placeLink(220, yBot, 140, yTop, 'beam', 'wood');
  }
  builder.placeAnchor(140, baseY);
  builder.placeAnchor(220, baseY);
  builder.placeBall(180, baseY - 3 * 52 - 20);
  const hub1 = builder.placeWheel(850, baseY - 34);
  const hub2 = builder.placeWheel(950, baseY - 34);
  // A rigid steel deck box: two deck nodes, every diagonal present, so the cart drives
  // as one piece. No balloon here: lift is what kept tearing the cart apart mid-flight.
  builder.placeLink(hub1.x, hub1.y, 870, baseY - 90, 'beam', 'steel');
  builder.placeLink(hub2.x, hub2.y, 930, baseY - 90, 'beam', 'steel');
  builder.placeLink(hub1.x, hub1.y, 930, baseY - 90, 'beam', 'steel');
  builder.placeLink(hub2.x, hub2.y, 870, baseY - 90, 'beam', 'steel');
  builder.placeLink(870, baseY - 90, 930, baseY - 90, 'beam', 'steel');
  builder.placeLink(850, baseY - 34, 950, baseY - 34, 'beam', 'steel');
  builder.placeCrate(900, baseY - 130);
  builder.placeBall(1080, baseY - 17);
  // Drive it toward the finish flag and catch it rolling, whole, wheels spinning.
  runSteps(world, 0.8, 1);
  return 'play';
}

function blastShot(world, builder) {
  builder.buildDemoScene();
  // A second tower, pinned and steel-braced, stands untouched while the demo tower's foot
  // barrels go off: debris mid-air, the blast tower folding, the far tower still standing.
  const baseY = FIELD.groundY;
  for (let level = 1; level <= 5; level += 1) {
    const yTop = baseY - level * 52;
    const yBot = baseY - (level - 1) * 52;
    builder.placeLink(360, yBot, 360, yTop, 'beam', 'steel');
    builder.placeLink(440, yBot, 440, yTop, 'beam', 'steel');
    builder.placeLink(360, yTop, 440, yTop, 'beam', 'steel');
    builder.placeLink(360, yBot, 440, yTop, 'beam', 'steel');
    builder.placeLink(440, yBot, 360, yTop, 'beam', 'steel');
  }
  builder.placeAnchor(360, baseY);
  builder.placeAnchor(440, baseY);
  builder.placeBall(400, baseY - 5 * 52 - 20);
  builder.placeBomb(150, baseY - 14);
  builder.placeBomb(230, baseY - 14);
  runSteps(world, 0.8);
  builder.detonateAt(150, baseY - 14);
  builder.detonateAt(230, baseY - 14);
  runSteps(world, 0.4);
  return 'play';
}

const SHOTS = { tower: towerShot, bridge: bridgeShot, vehicle: vehicleShot, blast: blastShot };

/** Stage the named scene on a fresh world and return the screen to draw over it. */
export function stageShot(name, world, builder) {
  const fn = SHOTS[name] ?? SHOTS.tower;
  return fn(world, builder);
}
