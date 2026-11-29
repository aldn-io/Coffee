/**
 * La portée: the editable step list of « Écrire ma partition ».
 * Three skeleton rows follow the steppers (grind, shot, stop); the user adds steps, extras
 * and notes between them and reorders everything.
 */
import { formatStepTime } from "./format";

export interface StaffParams {
  grind: number;
  dose: number;
  out: number;
  time: number;
}

export type StaffItem =
  | { id: string; kind: "grind" | "shot" | "stop"; note?: string }
  | { id: string; kind: "step" | "extra"; label: string; time: string; note?: string };

export type AddKind = "step" | "extra";

export function initialStaff(): StaffItem[] {
  return [
    { id: "grind", kind: "grind" },
    { id: "shot", kind: "shot" },
    { id: "stop", kind: "stop" },
  ];
}

/** Text shown for a row; skeleton rows follow the steppers. */
export function rowLabel(item: StaffItem, p: StaffParams): string {
  switch (item.kind) {
    case "grind":
      return `Moudre à la mouture ${p.grind}`;
    case "shot":
      return "Lancer le shot";
    case "stop":
      return `Stop à ${p.out} g`;
    default:
      return item.label;
  }
}

export function rowTime(item: StaffItem, p: StaffParams): string {
  switch (item.kind) {
    case "grind":
      return formatStepTime(-60);
    case "shot":
      return formatStepTime(0);
    case "stop":
      return formatStepTime(p.time);
    default:
      return item.time;
  }
}

export const isSkeleton = (item: StaffItem) =>
  item.kind === "grind" || item.kind === "shot" || item.kind === "stop";

/** Where new rows go: just before the last row (the insertion row sits there too). */
export function insertIndex(items: StaffItem[]): number {
  return Math.max(0, items.length - 1);
}

let seq = 0;
export const newId = () => `n${Date.now().toString(36)}${(seq++).toString(36)}`;

export function addRow(items: StaffItem[], kind: AddKind, id = newId()): StaffItem[] {
  const at = insertIndex(items);
  const row: StaffItem = { id, kind, label: "", time: "" };
  return [...items.slice(0, at), row, ...items.slice(at)];
}

/** « + note »: a note on the row just above the insertion row. Returns that row's id. */
export function noteTarget(items: StaffItem[]): string | undefined {
  return items[insertIndex(items) - 1]?.id;
}

export function addNote(items: StaffItem[], id: string): StaffItem[] {
  return items.map((it) => (it.id === id && it.note === undefined ? { ...it, note: "" } : it));
}

export function updateRow(
  items: StaffItem[],
  id: string,
  patch: { label?: string; time?: string; note?: string | undefined },
): StaffItem[] {
  return items.map((it) => {
    if (it.id !== id) return it;
    if (isSkeleton(it)) return "note" in patch ? { ...it, note: patch.note } : it;
    return { ...it, ...patch } as StaffItem;
  });
}

export function removeRow(items: StaffItem[], id: string): StaffItem[] {
  return items.filter((it) => it.id !== id || isSkeleton(it));
}

export function moveRow(items: StaffItem[], from: number, to: number): StaffItem[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) {
    return items;
  }
  const next = [...items];
  const [row] = next.splice(from, 1);
  next.splice(to, 0, row);
  return next;
}
