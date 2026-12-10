/**
 * GameConfig - World constants shared by every system.
 *
 * The game simulates in a fixed virtual playfield (VIEW_H logical units tall)
 * at a fixed 60 Hz tick, so physics, obstacle timing and the Daily course are
 * identical on every screen size and refresh rate.
 */

export const VIEW_H = 720;          // Logical playfield height
export const MIN_VIEW_W = 600;      // Narrowest playfield (portrait phones get letterboxed)
export const MAX_VIEW_W = 1800;     // Widest playfield: 16:9 and 21:9 fill the screen edge to edge

export const TICK_MS = 1000 / 60;   // Fixed simulation step
export const MAX_FRAME_MS = 250;    // Ignore huge gaps (tab switches, breakpoints)

export const PLAYER_X = 160;        // Ship's fixed horizontal position

// Physics: identical in every sector, so the controls never change mid-run
export const GRAVITY = 0.38;
export const THRUST = -7.0;         // Velocity set by each tap (apex ≈ 64 units)
export const SPEED_BLEND = 0.02;    // Per-tick easing towards a new sector's speed (~3 s)

export const PIPE_WIDTH = 64;
export const PIPE_MARGIN = 50;      // Minimum pylon length at top/bottom
export const SPAWN_X = MAX_VIEW_W + 80;   // Course is generated up to here, off-screen for every view
export const FIRST_PIPE_X = PLAYER_X + 560;

// Course planning: a gap is only placed where a player can get to in time.
// RISE_PER_TICK is a deliberately conservative sustained climb/dive rate
// (expert tapping manages ~5); PLAN_SPEED_MARGIN covers a sector speed-up
// that happens after a stretch of course was generated.
export const RISE_PER_TICK = 2.4;
export const PLAN_SPEED_MARGIN = 1.15;

export const COMBO_WINDOW_TICKS = 180;    // 3 s to chain the next near-miss
export const NEAR_MISS_PX = 25;

export const DEATH_SLOWMO_MS = 550;       // Real time spent in slow motion after a crash
export const DEATH_TIME_SCALE = 0.25;
export const RETRY_ARM_MS = 350;          // Ignore taps right after the results appear
