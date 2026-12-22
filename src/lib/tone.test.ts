import { describe, expect, it } from "vitest";
import { efficiencyNote, efficiencyTone } from "./tone";

describe("efficiencyTone", () => {
  it("grades against the median", () => {
    expect(efficiencyTone(150, 150)).toBe("good");
    expect(efficiencyTone(170, 150)).toBe("warn");
    expect(efficiencyTone(181, 150)).toBe("bad");
  });

  it("has no tone without both values", () => {
    expect(efficiencyTone(null, 150)).toBeNull();
    expect(efficiencyTone(150, null)).toBeNull();
    expect(efficiencyTone(150, 0)).toBeNull();
  });
});

describe("efficiencyNote", () => {
  it("says how far from the median", () => {
    expect(efficiencyNote(165, 150)).toBe("10% above your median");
    expect(efficiencyNote(135, 150)).toBe("10% below your median");
    expect(efficiencyNote(150, 150)).toBe("same as your median");
  });
});
