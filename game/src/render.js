// Drawing only: the world state and the UI state in, pixels out. The 1280x720 playfield
// is scaled to fit the window. The toolbar and the goals panel are drawn in the canvas so
// a screenshot shows the game exactly as the player sees it: build tools across the top,
// three goals down the left, the canyon and the finish flag in the world itself.
import { FIELD, FONT, GOALS, PALETTE, PIT, SKY_LINE_Y, TOOLS, FINISH_X } from './config.js';
import { clamp, lerp } from './vec.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_HELP = 'help';

export const TOOLBAR = { x: 8, y: 8, height: 58, scoreWidth: 168 };
export const TOOLBAR_BUTTON_GAP = 4;

export function toolbarButtonRect(index) {
  const inner = FIELD.width - TOOLBAR.x * 2 - TOOLBAR.scoreWidth;
  const w = (inner - TOOLBAR_BUTTON_GAP * (TOOLS.length - 1)) / TOOLS.length;
  return {
    x: TOOLBAR.x + index * (w + TOOLBAR_BUTTON_GAP),
    y: TOOLBAR.y,
    width: w,
    height: TOOLBAR.height,
  };
}

/** Which toolbar button, if any, holds the point; -1 for none. */
export function toolbarHit(x, y) {
  if (y < TOOLBAR.y || y > TOOLBAR.y + TOOLBAR.height) return -1;
  for (let i = 0; i < TOOLS.length; i += 1) {
    const r = toolbarButtonRect(i);
    if (x >= r.x && x <= r.x + r.width) return i;
  }
  return -1;
}

const CLOUDS = [
  { x: 120, y: 90, s: 1.1, v: 6 },
  { x: 520, y: 60, s: 0.8, v: 9 },
  { x: 900, y: 120, s: 1.3, v: 5 },
  { x: 1150, y: 70, s: 0.7, v: 11 },
];

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixColor(a, b, t) {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return `rgb(${Math.round(lerp(ca[0], cb[0], t))},${Math.round(lerp(ca[1], cb[1], t))},${Math.round(lerp(ca[2], cb[2], t))})`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align = 'left', baseline = 'alphabetic') {
    const key = `${size}`;
    if (!fonts.has(key)) fonts.set(key, `700 ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = baseline;
    context.fillText(value, x, y);
  }

  function textPlain(value, x, y, size, color, align = 'left', baseline = 'alphabetic') {
    const key = `p${size}`;
    if (!fonts.has(key)) fonts.set(key, `${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = baseline;
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function drawSky(time) {
    const grad = context.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(0.55, PALETTE.skyMid);
    grad.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Sun.
    context.fillStyle = PALETTE.sun;
    context.beginPath();
    context.arc(1120, 92, 34, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255,214,107,0.25)';
    context.beginPath();
    context.arc(1120, 92, 52, 0, Math.PI * 2);
    context.fill();
    // Drifting clouds.
    context.fillStyle = 'rgba(255,255,255,0.85)';
    for (const c of CLOUDS) {
      const cx = ((c.x + time * c.v) % (FIELD.width + 220)) - 110;
      context.beginPath();
      context.ellipse(cx, c.y, 52 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
      context.ellipse(cx + 34 * c.s, c.y + 6, 36 * c.s, 13 * c.s, 0, 0, Math.PI * 2);
      context.ellipse(cx - 36 * c.s, c.y + 7, 30 * c.s, 12 * c.s, 0, 0, Math.PI * 2);
      context.fill();
    }
    // Distant hills.
    context.fillStyle = PALETTE.hillFar;
    context.beginPath();
    context.moveTo(0, FIELD.groundY);
    context.quadraticCurveTo(300, 520, 640, FIELD.groundY);
    context.quadraticCurveTo(980, 540, 1280, FIELD.groundY);
    context.lineTo(1280, FIELD.groundY);
    context.closePath();
    context.fill();
  }

  function drawGround() {
    // The river at the bottom of the canyon.
    context.fillStyle = PALETTE.riverDeep;
    context.fillRect(PIT.x0, FIELD.groundY, PIT.x1 - PIT.x0, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.river;
    context.fillRect(PIT.x0, FIELD.groundY + 26, PIT.x1 - PIT.x0, 18);
    context.fillStyle = 'rgba(255,255,255,0.35)';
    context.fillRect(PIT.x0 + 20, FIELD.groundY + 30, 60, 3);
    context.fillRect(PIT.x0 + 130, FIELD.groundY + 38, 44, 3);
    // Ground slabs on both sides of the canyon.
    for (const seg of [{ x0: 0, x1: PIT.x0 }, { x0: PIT.x1, x1: FIELD.width }]) {
      context.fillStyle = PALETTE.ground;
      context.fillRect(seg.x0, FIELD.groundY, seg.x1 - seg.x0, FIELD.height - FIELD.groundY);
      context.fillStyle = PALETTE.groundTop;
      context.fillRect(seg.x0, FIELD.groundY, seg.x1 - seg.x0, 10);
      context.fillStyle = PALETTE.groundEdge;
      context.fillRect(seg.x0 === 0 ? PIT.x0 - 4 : PIT.x1, FIELD.groundY, 4, FIELD.height - FIELD.groundY);
    }
    // Grass tufts.
    context.strokeStyle = PALETTE.groundTop;
    context.lineWidth = 2;
    for (let x = 20; x < FIELD.width; x += 46) {
      if (x > PIT.x0 - 10 && x < PIT.x1 + 10) continue;
      context.beginPath();
      context.moveTo(x, FIELD.groundY);
      context.lineTo(x - 4, FIELD.groundY - 9);
      context.moveTo(x + 6, FIELD.groundY);
      context.lineTo(x + 10, FIELD.groundY - 8);
      context.stroke();
    }
    // Sky-line marker for the tower goal, and the finish flag.
    context.save();
    context.setLineDash([10, 8]);
    context.strokeStyle = 'rgba(255,255,255,0.65)';
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(0, SKY_LINE_Y);
    context.lineTo(FIELD.width, SKY_LINE_Y);
    context.stroke();
    context.restore();
    textPlain('SKY LINE', FIELD.width / 2, SKY_LINE_Y - 8, 13, 'rgba(255,255,255,0.85)', 'center');
    context.fillStyle = '#3a2c1a';
    context.fillRect(FINISH_X, FIELD.groundY - 92, 4, 92);
    context.fillStyle = PALETTE.good;
    context.beginPath();
    context.moveTo(FINISH_X + 4, FIELD.groundY - 92);
    context.lineTo(FINISH_X + 44, FIELD.groundY - 80);
    context.lineTo(FINISH_X + 4, FIELD.groundY - 68);
    context.closePath();
    context.fill();
    textPlain('FINISH', FINISH_X - 8, FIELD.groundY - 100, 13, '#2c4a2c', 'right');
  }

  function drawBeam(a, b, c) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const stress = clamp(c.stress || 0, 0, 1);
    context.lineCap = 'round';
    if (c.type === 'rope') {
      context.strokeStyle = mixColor(PALETTE.rope, '#ff3b30', stress * 0.8);
      context.lineWidth = 2.5;
      context.beginPath();
      context.moveTo(a.x, a.y);
      context.quadraticCurveTo((a.x + b.x) / 2 + nx * 6, (a.y + b.y) / 2 + 8, b.x, b.y);
      context.stroke();
      return;
    }
    if (c.type === 'spring') {
      context.strokeStyle = mixColor(PALETTE.spring, '#ff3b30', stress * 0.8);
      context.lineWidth = 2.5;
      const coils = 7;
      context.beginPath();
      context.moveTo(a.x, a.y);
      for (let i = 1; i < coils; i += 1) {
        const t = i / coils;
        const off = (i % 2 === 0 ? -1 : 1) * 7;
        context.lineTo(a.x + dx * t + nx * off, a.y + dy * t + ny * off);
      }
      context.lineTo(b.x, b.y);
      context.stroke();
      return;
    }
    const base = c.material === 'steel' ? PALETTE.steel : c.material === 'crate' ? PALETTE.crate : c.material === 'rim' ? PALETTE.wheel : c.material === 'spoke' ? PALETTE.steelDark : PALETTE.wood;
    const dark = c.material === 'steel' ? PALETTE.steelDark : c.material === 'crate' ? PALETTE.crateDark : PALETTE.woodDark;
    const width = c.material === 'rim' ? 6 : c.material === 'spoke' ? 3 : c.material === 'crate' ? 6 : 8;
    context.strokeStyle = mixColor(base, '#ff3b30', stress * 0.85);
    context.lineWidth = width;
    context.beginPath();
    context.moveTo(a.x, a.y);
    context.lineTo(b.x, b.y);
    context.stroke();
    context.strokeStyle = mixColor(dark, '#ff3b30', stress * 0.5);
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(a.x, a.y);
    context.lineTo(b.x, b.y);
    context.stroke();
    // Bolt heads at the joints of wood and steel beams.
    if (c.material === 'wood' || c.material === 'steel') {
      context.fillStyle = dark;
      context.beginPath();
      context.arc(a.x, a.y, 2.5, 0, Math.PI * 2);
      context.arc(b.x, b.y, 2.5, 0, Math.PI * 2);
      context.fill();
    }
  }

  function crateQuads(world) {
    const adj = new Map();
    for (const c of world.constraints) {
      if (c.material !== 'crate' || c.broken) continue;
      if (!adj.has(c.a)) adj.set(c.a, new Set());
      if (!adj.has(c.b)) adj.set(c.b, new Set());
      adj.get(c.a).add(c.b);
      adj.get(c.b).add(c.a);
    }
    const seen = new Set();
    const quads = [];
    const byId = new Map(world.particles.map((p) => [p.id, p]));
    for (const id of adj.keys()) {
      if (seen.has(id)) continue;
      const stack = [id];
      const comp = [];
      seen.add(id);
      while (stack.length) {
        const cur = stack.pop();
        comp.push(cur);
        for (const nb of adj.get(cur) ?? []) {
          if (!seen.has(nb)) { seen.add(nb); stack.push(nb); }
        }
      }
      if (comp.length !== 4) continue;
      const pts = comp.map((i) => byId.get(i)).filter(Boolean);
      if (pts.length !== 4) continue;
      const cx = pts.reduce((s, p) => s + p.x, 0) / 4;
      const cy = pts.reduce((s, p) => s + p.y, 0) / 4;
      pts.sort((p, q) => Math.atan2(p.y - cy, p.x - cx) - Math.atan2(q.y - cy, q.x - cx));
      quads.push(pts);
    }
    return quads;
  }

  function drawParticle(p, time) {
    if (p.kind === 'node') {
      context.fillStyle = PALETTE.node;
      context.beginPath();
      context.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.woodDark;
      context.beginPath();
      context.arc(p.x, p.y, 2, 0, Math.PI * 2);
      context.fill();
      return;
    }
    if (p.kind === 'anchor') {
      context.fillStyle = PALETTE.accent;
      context.beginPath();
      context.arc(p.x, p.y, 8, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#3a2c1a';
      context.lineWidth = 2.5;
      context.beginPath();
      context.moveTo(p.x - 5, p.y - 5);
      context.lineTo(p.x + 5, p.y + 5);
      context.moveTo(p.x + 5, p.y - 5);
      context.lineTo(p.x - 5, p.y + 5);
      context.stroke();
      return;
    }
    if (p.kind === 'ball') {
      context.fillStyle = PALETTE.ball;
      context.beginPath();
      context.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.ballDark;
      context.beginPath();
      context.arc(p.x - 5, p.y - 5, 5, 0, Math.PI * 2);
      context.arc(p.x + 7, p.y + 6, 3.5, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = PALETTE.ballDark;
      context.lineWidth = 1.5;
      context.beginPath();
      context.moveTo(p.x - 10, p.y + 2);
      context.lineTo(p.x - 2, p.y + 8);
      context.lineTo(p.x + 6, p.y + 2);
      context.stroke();
      return;
    }
    if (p.kind === 'hub') {
      context.fillStyle = PALETTE.wheelHub;
      context.beginPath();
      context.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.wheel;
      context.beginPath();
      context.arc(p.x, p.y, 3, 0, Math.PI * 2);
      context.fill();
      return;
    }
    if (p.kind === 'rim') {
      context.fillStyle = PALETTE.wheel;
      context.beginPath();
      context.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      context.fill();
      return;
    }
    if (p.kind === 'balloon') {
      context.fillStyle = PALETTE.balloon;
      context.beginPath();
      context.ellipse(p.x, p.y, 15, 19, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.balloonDark;
      context.beginPath();
      context.ellipse(p.x - 5, p.y - 4, 5, 9, -0.4, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#7a4a21';
      context.fillRect(p.x - 4, p.y + 19, 8, 6);
      return;
    }
    if (p.kind === 'thruster') {
      context.fillStyle = PALETTE.thruster;
      context.beginPath();
      context.moveTo(p.x - 9, p.y - 6);
      context.lineTo(p.x + 9, p.y - 6);
      context.lineTo(p.x + 5, p.y + 12);
      context.lineTo(p.x - 5, p.y + 12);
      context.closePath();
      context.fill();
      context.fillStyle = '#5d6b7a';
      context.fillRect(p.x - 9, p.y - 8, 18, 4);
      if (p.ignited && p.fuel > 0) {
        const flick = 14 + Math.sin(time * 40) * 5;
        context.fillStyle = '#ff9f1c';
        context.beginPath();
        context.moveTo(p.x - 6, p.y + 12);
        context.lineTo(p.x + 6, p.y + 12);
        context.lineTo(p.x, p.y + 12 + flick + 10);
        context.closePath();
        context.fill();
      }
      return;
    }
    if (p.kind === 'bomb') {
      context.fillStyle = PALETTE.bomb;
      context.beginPath();
      context.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#c9a86a';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(p.x, p.y - p.r);
      context.quadraticCurveTo(p.x + 8, p.y - p.r - 10, p.x + 12, p.y - p.r - 6);
      context.stroke();
      context.fillStyle = '#ffd66b';
      context.beginPath();
      context.arc(p.x + 12, p.y - p.r - 6, 2.5 + Math.sin(time * 30) * 1, 0, Math.PI * 2);
      context.fill();
      return;
    }
  }

  function drawToolIcon(id, cx, cy) {
    context.save();
    context.translate(cx, cy);
    context.strokeStyle = PALETTE.text;
    context.fillStyle = PALETTE.text;
    context.lineWidth = 2.5;
    context.lineCap = 'round';
    if (id === 'move') {
      context.beginPath();
      context.moveTo(0, -9); context.lineTo(0, 9);
      context.moveTo(-9, 0); context.lineTo(9, 0);
      context.stroke();
      context.beginPath(); context.arc(0, 0, 3, 0, Math.PI * 2); context.fill();
    } else if (id === 'wood' || id === 'steel') {
      context.strokeStyle = id === 'wood' ? PALETTE.woodLight : PALETTE.steel;
      context.lineWidth = 6;
      context.beginPath(); context.moveTo(-11, 8); context.lineTo(11, -8); context.stroke();
    } else if (id === 'rope') {
      context.beginPath(); context.moveTo(-11, -6); context.quadraticCurveTo(0, 10, 11, -6); context.stroke();
    } else if (id === 'spring') {
      context.beginPath(); context.moveTo(-11, 0);
      for (let i = 1; i < 6; i += 1) context.lineTo(-11 + i * 4.4, i % 2 ? -7 : 7);
      context.lineTo(11, 0); context.stroke();
    } else if (id === 'ball') {
      context.beginPath(); context.arc(0, 0, 9, 0, Math.PI * 2); context.fill();
    } else if (id === 'crate') {
      context.strokeRect(-8, -8, 16, 16);
      context.beginPath(); context.moveTo(-8, -8); context.lineTo(8, 8); context.moveTo(8, -8); context.lineTo(-8, 8); context.stroke();
    } else if (id === 'wheel') {
      context.beginPath(); context.arc(0, 0, 10, 0, Math.PI * 2); context.stroke();
      context.beginPath(); context.arc(0, 0, 3, 0, Math.PI * 2); context.fill();
    } else if (id === 'balloon') {
      context.beginPath(); context.ellipse(0, -3, 7, 9, 0, 0, Math.PI * 2); context.fill();
      context.beginPath(); context.moveTo(0, 6); context.lineTo(0, 11); context.stroke();
    } else if (id === 'thruster') {
      context.beginPath(); context.moveTo(-6, -8); context.lineTo(6, -8); context.lineTo(0, 8); context.closePath(); context.fill();
    } else if (id === 'anchor') {
      context.beginPath(); context.arc(0, 0, 7, 0, Math.PI * 2); context.stroke();
      context.beginPath(); context.moveTo(-4, -4); context.lineTo(4, 4); context.moveTo(4, -4); context.lineTo(-4, 4); context.stroke();
    } else if (id === 'bomb') {
      context.beginPath(); context.arc(0, 2, 8, 0, Math.PI * 2); context.fill();
    } else if (id === 'erase') {
      context.save(); context.rotate(0.6);
      context.fillRect(-2, -10, 4, 20);
      context.restore();
    }
    context.restore();
  }

  function drawToolbar(ui) {
    context.fillStyle = PALETTE.toolbar;
    roundRect(TOOLBAR.x, TOOLBAR.y, FIELD.width - TOOLBAR.x * 2, TOOLBAR.height, 10);
    context.fill();
    for (let i = 0; i < TOOLS.length; i += 1) {
      const tool = TOOLS[i];
      const r = toolbarButtonRect(i);
      const selected = ui.tool === tool.id;
      context.fillStyle = selected ? 'rgba(255,214,107,0.22)' : 'rgba(255,255,255,0.05)';
      roundRect(r.x, r.y + 3, r.width, r.height - 6, 7);
      context.fill();
      if (selected) {
        context.strokeStyle = PALETTE.accent;
        context.lineWidth = 2;
        roundRect(r.x, r.y + 3, r.width, r.height - 6, 7);
        context.stroke();
      }
      drawToolIcon(tool.id, r.x + r.width / 2, r.y + 20);
      textPlain(tool.name, r.x + r.width / 2, r.y + 44, 10.5, selected ? PALETTE.accent : PALETTE.text, 'center');
      textPlain(tool.key, r.x + r.width - 5, r.y + 13, 9, PALETTE.muted, 'right');
    }
    const sx = FIELD.width - TOOLBAR.x - TOOLBAR.scoreWidth + 8;
    text('SCORE ' + ui.score, sx, TOOLBAR.y + 22, 20, PALETTE.text);
    textPlain(`best ${ui.best}   parts ${ui.parts}`, sx, TOOLBAR.y + 42, 11, PALETTE.muted);
  }

  function drawGoals(ui) {
    const x = 8;
    const y = 74;
    const w = 252;
    const rowH = 44;
    const h = 34 + GOALS.length * rowH + 8;
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, w, h, 10);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    roundRect(x, y, w, h, 10);
    context.stroke();
    text('GOALS  ·  A / D drive wheels', x + 12, y + 22, 13, PALETTE.accent);
    for (let i = 0; i < GOALS.length; i += 1) {
      const g = GOALS[i];
      const done = ui.goals[g.id]?.done;
      const gy = y + 34 + i * rowH;
      context.fillStyle = done ? PALETTE.good : 'rgba(255,255,255,0.12)';
      context.beginPath();
      context.arc(x + 22, gy + 12, 9, 0, Math.PI * 2);
      context.fill();
      if (done) {
        context.strokeStyle = '#0e1420';
        context.lineWidth = 2.5;
        context.beginPath();
        context.moveTo(x + 18, gy + 12);
        context.lineTo(x + 21, gy + 16);
        context.lineTo(x + 27, gy + 7);
        context.stroke();
      }
      text(g.name, x + 38, gy + 10, 13, done ? PALETTE.good : PALETTE.text);
      textPlain(g.text, x + 38, gy + 26, 11, PALETTE.muted);
      textPlain(`+${g.points}`, x + w - 12, gy + 10, 12, PALETTE.accent, 'right');
    }
  }

  function drawFx(fx) {
    for (const f of fx) {
      const t = Math.max(f.life / f.maxLife, 0);
      if (f.kind === 'spark') {
        context.fillStyle = `rgba(255,${Math.round(140 + 80 * t)},40,${t})`;
        context.beginPath();
        context.arc(f.x, f.y, 2.5 * t + 0.5, 0, Math.PI * 2);
        context.fill();
      } else if (f.kind === 'smoke') {
        context.fillStyle = `rgba(120,120,130,${0.35 * t})`;
        context.beginPath();
        context.arc(f.x, f.y, 4 + (1 - t) * 10, 0, Math.PI * 2);
        context.fill();
      } else if (f.kind === 'debris') {
        context.fillStyle = `rgba(176,122,62,${t})`;
        context.fillRect(f.x - 3, f.y - 2, 6, 4);
      } else if (f.kind === 'splash') {
        context.fillStyle = `rgba(61,143,196,${t})`;
        context.beginPath();
        context.arc(f.x, f.y, 3 + (1 - t) * 8, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawPanel(title, lines, prompt) {
    const width = 620;
    const height = 150 + lines.length * 32;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, width, height, 14);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1.5;
    roundRect(x, y, width, height, 14);
    context.stroke();
    text(title, FIELD.width / 2, y + 62, 44, PALETTE.text, 'center');
    for (let i = 0; i < lines.length; i += 1) {
      textPlain(lines[i], FIELD.width / 2, y + 104 + i * 32, 17, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 30, 19, PALETTE.accent, 'center');
  }

  /** Paint one frame. `ui` carries screen, score, goals, tool, preview, fx, time, toast. */
  function draw(world, ui) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(ui.time);
    drawGround();
    // Crate fills first, so their edge beams draw over them.
    for (const quad of crateQuads(world)) {
      context.fillStyle = 'rgba(201,143,78,0.85)';
      context.beginPath();
      context.moveTo(quad[0].x, quad[0].y);
      for (let i = 1; i < quad.length; i += 1) context.lineTo(quad[i].x, quad[i].y);
      context.closePath();
      context.fill();
    }
    const byId = new Map(world.particles.map((p) => [p.id, p]));
    for (const c of world.constraints) {
      if (c.broken) continue;
      const a = byId.get(c.a);
      const b = byId.get(c.b);
      if (!a || !b) continue;
      drawBeam(a, b, c);
    }
    // Wheel tires: a ring around each hub.
    for (const w of world.wheels) {
      const hub = byId.get(w.hub);
      if (!hub) continue;
      context.strokeStyle = PALETTE.wheel;
      context.lineWidth = 7;
      context.beginPath();
      context.arc(hub.x, hub.y, w.radius, 0, Math.PI * 2);
      context.stroke();
      context.strokeStyle = 'rgba(255,255,255,0.25)';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(hub.x, hub.y, w.radius - 5, 0, Math.PI * 2);
      context.stroke();
    }
    for (const p of world.particles) drawParticle(p, ui.time);
    drawFx(ui.fx);
    // Build preview: the link being dragged, snapped to the nearest joint.
    if (ui.preview) {
      const pv = ui.preview;
      context.save();
      context.setLineDash([8, 6]);
      context.strokeStyle = 'rgba(255,214,107,0.9)';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(pv.x0, pv.y0);
      context.lineTo(pv.x1, pv.y1);
      context.stroke();
      context.restore();
      context.fillStyle = PALETTE.accent;
      context.beginPath();
      context.arc(pv.x1, pv.y1, 6, 0, Math.PI * 2);
      context.fill();
    }
    // Grabbed particle ring.
    if (ui.grabbed) {
      context.strokeStyle = PALETTE.accent;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(ui.grabbed.x, ui.grabbed.y, ui.grabbed.r + 7, 0, Math.PI * 2);
      context.stroke();
    }
    drawToolbar(ui);
    drawGoals(ui);
    // Status line: wind / gravity / hint.
    const status = [];
    if (!ui.gravityOn) status.push('ZERO-G');
    if (ui.wind !== 0) status.push(ui.wind > 0 ? 'WIND →' : '← WIND');
    if (ui.paused) status.push('PAUSED');
    textPlain(status.join('   ·   '), FIELD.width - 14, FIELD.height - 38, 13, PALETTE.accent, 'right');
    textPlain('Space play/pause · Z undo · C clear · R reset · H help · right-click erase', 14, FIELD.height - 14, 12, 'rgba(255,255,255,0.75)');
    if (ui.toast) {
      context.fillStyle = 'rgba(16,22,34,0.85)';
      const tw = context.measureText(ui.toast) + 0; // width via font below
      context.font = `700 20px ${FONT}`;
      const w = context.measureText(ui.toast).width + 36;
      roundRect((FIELD.width - w) / 2, 78, w, 40, 9);
      context.fill();
      text(ui.toast, FIELD.width / 2, 105, 20, PALETTE.accent, 'center');
    }
    if (ui.screen === SCREEN_TITLE) {
      drawPanel('TUMBLEWORKS', [
        'Build it. Break it. Launch it.',
        'Drag beams between joints — wood snaps, steel holds, ropes only pull.',
        'Bridge the canyon, raise a tower past the sky line, drive a wheel to the flag.',
      ], 'Press SPACE or click to start building');
    } else if (ui.screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The world waits for you.'], 'Press P or SPACE to resume');
    } else if (ui.screen === SCREEN_HELP) {
      drawPanel('How to play', [
        '1–0 or click the toolbar to pick a tool · drag to place beams, ropes, springs',
        'A / D or ← → drive motor wheels · click a bomb to blow it · X places a barrel',
        'Anchor pins a joint in place · balloons lift · thrusters burn till their fuel runs out',
        'Wood breaks under load and turns red first — steel holds, rope sags, springs bounce.',
      ], 'Press H to close this help');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
