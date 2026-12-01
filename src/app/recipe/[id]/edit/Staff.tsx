"use client";

import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Fragment, useState, type Dispatch, type SetStateAction } from "react";
import { Tag } from "@/components/Bits";
import { CloseIcon, DragHandleIcon } from "@/components/icons";
import {
  addNote,
  addRow,
  insertIndex,
  isSkeleton,
  moveRow,
  newId,
  noteTarget,
  removeRow,
  rowLabel,
  rowTime,
  updateRow,
  type AddKind,
  type StaffItem,
  type StaffParams,
} from "@/lib/staff";
import styles from "./editor.module.css";
import { fill, t } from "@/i18n";

function Row({
  item,
  params,
  focus,
  onChange,
  onRemove,
}: {
  item: StaffItem;
  params: StaffParams;
  focus: "label" | "note" | null;
  onChange: (patch: { label?: string; time?: string; note?: string | undefined }) => void;
  onRemove: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });
  const skeleton = isSkeleton(item);
  const label = rowLabel(item, params);
  const name = label || (item.kind === "extra" ? t.edit.row.extra : t.edit.row.step);

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={styles.item}
      data-dragging={isDragging || undefined}
      data-strong={item.kind === "stop" || undefined}
    >
      <div className={styles.row}>
        {skeleton ? (
          <span className={styles.time}>{rowTime(item, params)}</span>
        ) : (
          <input
            className={`${styles.time} ${styles.field}`}
            value={rowTime(item, params)}
            onChange={(e) => onChange({ time: e.target.value })}
            placeholder="0:00"
            inputMode="numeric"
            aria-label={fill(t.edit.row.timeOf, { name })}
          />
        )}
        <span className={styles.rowLabel}>
          {skeleton ? (
            label
          ) : (
            <input
              className={styles.field}
              value={label}
              onChange={(e) => onChange({ label: e.target.value })}
              placeholder={item.kind === "extra" ? t.edit.row.newExtra : t.edit.row.newStep}
              aria-label={item.kind === "extra" ? t.edit.row.extraLabel : t.edit.row.stepLabel}
              autoFocus={focus === "label"}
            />
          )}
          {item.kind === "extra" && <Tag />}
        </span>
        <span className={styles.rowActions}>
          {!skeleton && (
            <button
              type="button"
              className={styles.iconBtn}
              aria-label={fill(t.edit.row.remove, { name })}
              onClick={onRemove}
            >
              <CloseIcon size={14} />
            </button>
          )}
          <button
            type="button"
            ref={setActivatorNodeRef}
            className={`${styles.iconBtn} ${styles.handle}`}
            aria-label={fill(t.edit.row.move, { name })}
            {...attributes}
            {...listeners}
          >
            <DragHandleIcon />
          </button>
        </span>
      </div>
      {item.note !== undefined && (
        <div className={styles.noteRow}>
          <input
            className={`${styles.field} ${styles.noteInput} t-display`}
            value={item.note}
            onChange={(e) => onChange({ note: e.target.value })}
            placeholder={t.edit.row.notePlaceholder}
            aria-label={fill(t.edit.row.noteOf, { name })}
            autoFocus={focus === "note"}
          />
          <button
            type="button"
            className={styles.iconBtn}
            aria-label={fill(t.edit.row.removeNote, { name })}
            onClick={() => onChange({ note: undefined })}
          >
            <CloseIcon size={14} />
          </button>
        </div>
      )}
    </li>
  );
}

/** The staff: steps with drag handles; insertion row before the last step. */
export function Staff({
  params,
  items,
  setItems,
}: {
  params: StaffParams;
  items: StaffItem[];
  setItems: Dispatch<SetStateAction<StaffItem[]>>;
}) {
  const [focus, setFocus] = useState<{ id: string; field: "label" | "note" } | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const nameOf = (id: UniqueIdentifier) => {
    const it = items.find((i) => i.id === id);
    return it ? rowLabel(it, params) || t.edit.row.step : t.edit.row.step;
  };
  const position = (id: UniqueIdentifier) => items.findIndex((i) => i.id === id) + 1;

  const announcements: Announcements = {
    onDragStart: ({ active }) =>
      fill(t.edit.drag.start, { name: nameOf(active.id), position: position(active.id) }),
    onDragOver: ({ active, over }) =>
      over
        ? fill(t.edit.drag.over, { name: nameOf(active.id), position: position(over.id) })
        : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? fill(t.edit.drag.end, { name: nameOf(active.id), position: position(over.id) })
        : fill(t.edit.drag.endInPlace, { name: nameOf(active.id) }),
    onDragCancel: ({ active }) => fill(t.edit.drag.cancel, { name: nameOf(active.id) }),
  };

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    setItems((prev) =>
      moveRow(
        prev,
        prev.findIndex((i) => i.id === active.id),
        prev.findIndex((i) => i.id === over.id),
      ),
    );
  }

  function add(kind: AddKind) {
    const id = newId();
    setItems((prev) => addRow(prev, kind, id));
    setFocus({ id, field: "label" });
  }

  function note() {
    const id = noteTarget(items);
    if (!id) return;
    setItems((prev) => addNote(prev, id));
    setFocus({ id, field: "note" });
  }

  const at = insertIndex(items);

  return (
    <DndContext
      id="staff-rows"
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={onDragEnd}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable: t.edit.drag.instructions,
        },
      }}
    >
      <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
        <ol className={styles.rows}>
          {items.map((item, k) => (
            <Fragment key={item.id}>
              {k === at && (
                <li className={styles.insert}>
                  <button type="button" className={styles.addStep} onClick={() => add("step")}>
                    {t.edit.addStep}
                  </button>
                  <button type="button" className={styles.addExtra} onClick={() => add("extra")}>
                    {t.edit.addExtra}
                  </button>
                  <button
                    type="button"
                    className={`${styles.addNote} t-display`}
                    onClick={note}
                    aria-label={fill(t.edit.addNoteTo, { name: nameOf(items[at - 1]?.id ?? "") })}
                  >
                    {t.edit.addNote}
                  </button>
                </li>
              )}
              <Row
                item={item}
                params={params}
                focus={focus?.id === item.id ? focus.field : null}
                onChange={(patch) => setItems((prev) => updateRow(prev, item.id, patch))}
                onRemove={() => setItems((prev) => removeRow(prev, item.id))}
              />
            </Fragment>
          ))}
        </ol>
      </SortableContext>
    </DndContext>
  );
}
