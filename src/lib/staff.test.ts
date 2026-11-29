import { describe, expect, it } from "vitest";
import {
  addNote,
  addRow,
  initialStaff,
  moveRow,
  noteTarget,
  removeRow,
  rowLabel,
  rowTime,
  updateRow,
} from "./staff";

const p = { grind: 14, dose: 18, out: 36, time: 28 };

describe("staff", () => {
  it("starts with the mockup's skeleton, following the steppers", () => {
    const s = initialStaff();
    expect(s.map((i) => rowLabel(i, p))).toEqual([
      "Moudre à la mouture 14",
      "Lancer le shot",
      "Stop à 36 g",
    ]);
    expect(s.map((i) => rowTime(i, p))).toEqual(["−1:00", "0:00", "0:28"]);
  });

  it("adds steps and extras just before the last row", () => {
    let s = addRow(initialStaff(), "extra", "a");
    s = addRow(s, "step", "b");
    expect(s.map((i) => i.id)).toEqual(["grind", "shot", "a", "b", "stop"]);
    expect(s[2].kind).toBe("extra");
  });

  it("puts « + note » on the row above the insertion row", () => {
    const s = addRow(initialStaff(), "step", "a");
    expect(noteTarget(s)).toBe("a");
    const withNote = addNote(s, "a");
    expect(withNote[2].note).toBe("");
    expect(addNote(updateRow(withNote, "a", { note: "x" }), "a")[2].note).toBe("x");
  });

  it("edits added rows, and only the note of skeleton rows", () => {
    let s = addRow(initialStaff(), "step", "a");
    s = updateRow(s, "a", { label: "Remuer", time: "0:30" });
    expect(rowLabel(s[2], p)).toBe("Remuer");
    expect(rowTime(s[2], p)).toBe("0:30");
    s = updateRow(s, "shot", { label: "ignored", note: "Préinfusion auto" });
    expect(rowLabel(s[1], p)).toBe("Lancer le shot");
    expect(s[1].note).toBe("Préinfusion auto");
  });

  it("removes added rows but keeps the skeleton", () => {
    const s = addRow(initialStaff(), "step", "a");
    expect(removeRow(s, "a").map((i) => i.id)).toEqual(["grind", "shot", "stop"]);
    expect(removeRow(s, "shot")).toHaveLength(4);
  });

  it("reorders rows", () => {
    const s = addRow(initialStaff(), "extra", "a");
    expect(moveRow(s, 2, 0).map((i) => i.id)).toEqual(["a", "grind", "shot", "stop"]);
    expect(moveRow(s, 0, 9)).toBe(s);
  });
});

describe("staffToSteps", () => {
  it("turns the editor rows into recipe steps", async () => {
    const { staffToSteps } = await import("./staff");
    let s = addRow(initialStaff(), "extra", "a");
    s = updateRow(s, "a", {
      label: "Un carré de chocolat au fond",
      time: "0:00",
      note: "Il fond.",
    });
    s = addRow(s, "step", "b"); // left empty: dropped
    expect(staffToSteps(s, p)).toEqual([
      {
        meta: "MOUDRE 18 G",
        label: "Moudre 18 g à la mouture 14",
        note: null,
        is_extra: false,
        extra_object: null,
        at_s: null,
      },
      {
        meta: "0:00",
        label: "Lancer le shot",
        note: null,
        is_extra: false,
        extra_object: null,
        at_s: 0,
      },
      {
        meta: "0:00",
        label: "Un carré de chocolat au fond",
        note: "Il fond.",
        is_extra: true,
        extra_object: "chocolate",
        at_s: 0,
      },
      {
        meta: "36 G · ≈ 28 S",
        label: "Stop à 36 g dans la tasse",
        note: null,
        is_extra: false,
        extra_object: null,
        at_s: 28,
      },
    ]);
  });

  it("reads step times", async () => {
    const { parseStepTime } = await import("./staff");
    expect(parseStepTime("0:30")).toBe(30);
    expect(parseStepTime("1:05")).toBe(65);
    expect(parseStepTime("45")).toBe(45);
    expect(parseStepTime("−1:00")).toBe(-60);
    expect(parseStepTime("bientôt")).toBeNull();
  });
});
