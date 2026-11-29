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
  const name = label || (item.kind === "extra" ? "extra" : "étape");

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
            aria-label={`Temps de « ${name} »`}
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
              placeholder={item.kind === "extra" ? "Nouvel extra…" : "Nouvelle étape…"}
              aria-label={item.kind === "extra" ? "Extra" : "Étape"}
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
              aria-label={`Supprimer « ${name} »`}
              onClick={onRemove}
            >
              <CloseIcon size={14} />
            </button>
          )}
          <button
            type="button"
            ref={setActivatorNodeRef}
            className={`${styles.iconBtn} ${styles.handle}`}
            aria-label={`Déplacer « ${name} »`}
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
            placeholder="Une note…"
            aria-label={`Note de « ${name} »`}
            autoFocus={focus === "note"}
          />
          <button
            type="button"
            className={styles.iconBtn}
            aria-label={`Supprimer la note de « ${name} »`}
            onClick={() => onChange({ note: undefined })}
          >
            <CloseIcon size={14} />
          </button>
        </div>
      )}
    </li>
  );
}

/** La portée: steps with drag handles; insertion row before the last step. */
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
    return it ? rowLabel(it, params) || "étape" : "étape";
  };
  const position = (id: UniqueIdentifier) => items.findIndex((i) => i.id === id) + 1;

  const announcements: Announcements = {
    onDragStart: ({ active }) =>
      `« ${nameOf(active.id)} » saisie, position ${position(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over ? `« ${nameOf(active.id)} » vers la position ${position(over.id)}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? `« ${nameOf(active.id)} » posée en position ${position(over.id)}.`
        : `« ${nameOf(active.id)} » reposée.`,
    onDragCancel: ({ active }) => `Déplacement annulé, « ${nameOf(active.id)} » reste en place.`,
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
      id="portee"
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={onDragEnd}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable:
            "Pour déplacer une étape, appuyez sur Espace ou Entrée, utilisez les flèches haut et bas, puis Espace ou Entrée pour la poser. Échap annule.",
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
                    + ÉTAPE
                  </button>
                  <button type="button" className={styles.addExtra} onClick={() => add("extra")}>
                    + EXTRA
                  </button>
                  <button
                    type="button"
                    className={`${styles.addNote} t-display`}
                    onClick={note}
                    aria-label={`Ajouter une note à « ${nameOf(items[at - 1]?.id ?? "")} »`}
                  >
                    + note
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
