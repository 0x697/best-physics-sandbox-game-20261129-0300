// Every tuning number, colour and tool definition in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size. Tumbleworks: build it, break it, launch it.
export const FIELD = { width: 1280, height: 720, groundY: 640 };
// The canyon the bridge goal must span: ground exists left of PIT.x0 and right of PIT.x1.
export const PIT = { x0: 520, x1: 760 };
export const SKY_LINE_Y = 200; // tower goal: a part must stay above this line
export const FINISH_X = 1150; // vehicle goal: a wheel hub must pass this x
export const STEP = 1 / 60;
export const GRAVITY = 900;
export const SUBSTEPS = 2;
export const ITERATIONS = 24;
export const SNAP_RADIUS = 22;
export const BEST_KEY = 'tumbleworks.best';

export const PALETTE = {
  backdrop: '#0e1420',
  skyTop: '#7ec8e3',
  skyMid: '#a8d8ea',
  skyBottom: '#f6d9a8',
  sun: '#ffd66b',
  hillFar: '#8fb8a0',
  hillNear: '#6da287',
  ground: '#7a5230',
  groundTop: '#5da24a',
  groundEdge: '#4a3520',
  river: '#3d8fc4',
  riverDeep: '#2a6ea8',
  grid: 'rgba(255,255,255,0.10)',
  wood: '#b07a3e',
  woodDark: '#7d5527',
  woodLight: '#d9a45f',
  steel: '#9aa7b5',
  steelDark: '#5d6b7a',
  rope: '#c9a86a',
  spring: '#e8e8e8',
  ball: '#8d99a6',
  ballDark: '#5c6672',
  crate: '#c98f4e',
  crateDark: '#8a5f2c',
  wheel: '#2b2f36',
  wheelHub: '#d8dee6',
  balloon: '#e5534b',
  balloonDark: '#b03a34',
  thruster: '#c0c8d2',
  bomb: '#22262e',
  node: '#f2e3c6',
  panel: 'rgba(16,22,34,0.88)',
  panelEdge: 'rgba(255,255,255,0.16)',
  text: '#f2f5f8',
  muted: '#aab4c0',
  accent: '#ffd66b',
  good: '#7ee787',
  danger: '#ff7b72',
  toolbar: 'rgba(14,20,32,0.92)',
};

// The toolbar, in order. key = hotkey, kind = what a click/drag does.
export const TOOLS = [
  { id: 'move', name: 'Move', key: '1', hint: 'Drag parts around' },
  { id: 'wood', name: 'Wood beam', key: '2', hint: 'Drag between two points' },
  { id: 'steel', name: 'Steel beam', key: '3', hint: 'Drag between two points' },
  { id: 'rope', name: 'Rope', key: '4', hint: 'Drag between two points' },
  { id: 'spring', name: 'Spring', key: '5', hint: 'Drag between two points' },
  { id: 'ball', name: 'Boulder', key: '6', hint: 'Click to drop a heavy ball' },
  { id: 'crate', name: 'Crate', key: '7', hint: 'Click to place a crate' },
  { id: 'wheel', name: 'Wheel', key: '8', hint: 'Click to place a motor wheel' },
  { id: 'balloon', name: 'Balloon', key: '9', hint: 'Click near a part to lift it' },
  { id: 'thruster', name: 'Thruster', key: '0', hint: 'Click to bolt on a rocket' },
  { id: 'anchor', name: 'Anchor pin', key: 'N', hint: 'Click a joint to pin it in place' },
  { id: 'bomb', name: 'Boom barrel', key: 'X', hint: 'Click to place, click again to blow' },
  { id: 'erase', name: 'Eraser', key: 'E', hint: 'Click a part to remove it' },
];

export const GOALS = [
  { id: 'tower', name: 'SKY TOWER', text: 'Build above the sky line and hold it 3 s', points: 50 },
  { id: 'bridge', name: 'CANYON BRIDGE', text: 'Get a boulder across the canyon', points: 50 },
  { id: 'vehicle', name: 'ROAD RUNNER', text: 'Drive a wheel past the finish flag', points: 50 },
];

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
