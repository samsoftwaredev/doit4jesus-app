import { getArmorActionLabel, getArmorStatusLabel, isArmorEquipped } from "./armorOfGod.utils";

describe("Armor of God status utilities", () => {
  it.each([
    ["available", "HELMET", "EQUIP HELMET", "Available", false],
    ["completed", "SWORD", "VIEW CHALLENGE", "Completed", true],
    ["equipped", "SHIELD", "EQUIPPED", "Equipped", true],
    ["locked", "BOOTS", "LOCKED", "Locked", false],
  ] as const)("maps %s armor status", (status, shortName, actionLabel, statusLabel, equipped) => {
    expect(getArmorActionLabel(status, shortName)).toBe(actionLabel);
    expect(getArmorStatusLabel(status)).toBe(statusLabel);
    expect(isArmorEquipped(status)).toBe(equipped);
  });
});
