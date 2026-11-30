import { getBlinkScale, getBobOffset, getPoseTargets, getWaveOffset, getWingFlapAngle } from "./angel-animation";

describe("angel animation helpers", () => {
  it("lifts the arms for cheering and keeps them down at rest", () => {
    expect(getPoseTargets("rest").armRight).toBeLessThan(1);
    expect(getPoseTargets("cheer").armRight).toBeGreaterThan(2);
    expect(getPoseTargets("cheer").armLeft).toBeLessThan(-2);
    expect(getPoseTargets("point").armRight).toBeGreaterThan(1);
    expect(getPoseTargets("wave").armRight).toBeGreaterThan(2);
  });

  it("gives every pose a distinct glide target so Gabi visibly flies between steps", () => {
    const targets = (["cheer", "point", "rest", "wave"] as const).map((pose) => {
      const { offsetX, offsetY } = getPoseTargets(pose);
      return `${offsetX},${offsetY}`;
    });
    expect(new Set(targets).size).toBe(4);
  });

  it("hovers up and down within the bob amplitude", () => {
    for (let time = 0; time < 10; time += 0.37) {
      expect(Math.abs(getBobOffset(time))).toBeLessThanOrEqual(0.09 + 1e-9);
    }
    expect(getBobOffset(0)).toBe(0);
  });

  it("flaps the wings, and keeps them still when motion is reduced", () => {
    expect(getWingFlapAngle(0.3, false)).not.toBe(0);
    expect(getWingFlapAngle(0.3, true)).toBe(0);
  });

  it("keeps the eyes open except for a short blink at the end of each period", () => {
    expect(getBlinkScale(0)).toBe(1);
    expect(getBlinkScale(2)).toBe(1);
    expect(getBlinkScale(3.92)).toBeLessThan(0.3);
    expect(getBlinkScale(4)).toBe(1);
    expect(getBlinkScale(6.5)).toBe(1);
  });

  it("only waves the lifted arm in the wave pose and when motion is allowed", () => {
    expect(getWaveOffset(0.4, "wave", false)).not.toBe(0);
    expect(getWaveOffset(0.4, "wave", true)).toBe(0);
    expect(getWaveOffset(0.4, "point", false)).toBe(0);
  });
});
