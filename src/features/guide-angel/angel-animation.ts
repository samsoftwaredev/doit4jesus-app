export type GuidePose = "cheer" | "point" | "rest" | "wave";

export type GuidePoseTargets = {
  /** Z rotation of the arm on the viewer's left (negative lifts it). */
  armLeft: number;
  /** Z rotation of the arm on the viewer's right (positive lifts it). */
  armRight: number;
  /** Horizontal glide target in scene units. */
  offsetX: number;
  /** Vertical glide target in scene units. */
  offsetY: number;
  /** Sideways head/body tilt in radians. */
  tilt: number;
};

const POSE_TARGETS: Record<GuidePose, GuidePoseTargets> = {
  cheer: { armLeft: -2.55, armRight: 2.55, offsetX: 0, offsetY: 0.18, tilt: 0 },
  point: { armLeft: -0.3, armRight: 1.5, offsetX: -0.22, offsetY: 0.04, tilt: -0.07 },
  rest: { armLeft: -0.35, armRight: 0.35, offsetX: 0, offsetY: 0, tilt: 0 },
  wave: { armLeft: -0.3, armRight: 2.3, offsetX: 0.12, offsetY: 0.08, tilt: 0.08 },
};

const BLINK_PERIOD_SECONDS = 4;
const BLINK_DURATION_SECONDS = 0.16;

/** Returns where each limb and the whole body should settle for a pose. */
export function getPoseTargets(pose: GuidePose): GuidePoseTargets {
  return POSE_TARGETS[pose];
}

/** Gentle up-and-down hover that makes the angel look like he is flying. */
export function getBobOffset(elapsedSeconds: number, amplitude = 0.09, speed = 2.1): number {
  return Math.sin(elapsedSeconds * speed) * amplitude;
}

/** Wing flap angle in radians; zero when motion is reduced so the wings rest open. */
export function getWingFlapAngle(elapsedSeconds: number, reduceMotion: boolean, amplitude = 0.32, speed = 5.2): number {
  if (reduceMotion) return 0;
  return Math.sin(elapsedSeconds * speed) * amplitude;
}

/** Vertical eye scale: 1 when open, dipping toward 0.1 for a quick blink every few seconds. */
export function getBlinkScale(elapsedSeconds: number): number {
  const phase = elapsedSeconds % BLINK_PERIOD_SECONDS;
  const blinkStart = BLINK_PERIOD_SECONDS - BLINK_DURATION_SECONDS;
  if (phase < blinkStart) return 1;
  const progress = (phase - blinkStart) / BLINK_DURATION_SECONDS;
  return 1 - Math.sin(progress * Math.PI) * 0.9;
}

/** Small oscillation added to the lifted arm while waving. */
export function getWaveOffset(elapsedSeconds: number, pose: GuidePose, reduceMotion: boolean): number {
  if (reduceMotion || pose !== "wave") return 0;
  return Math.sin(elapsedSeconds * 7) * 0.32;
}
