import { Link } from "@tanstack/react-router";
import { Plus, Trash2 } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import type { PreferenceCard, PreferredProfessional, ServiceCategory } from "@/data/sample";
import { searchForScreen, type BookingId, type ProfessionalId } from "@/lib/app-navigation";
import {
  applyCardEdit,
  blankCardFor,
  editRowsFor,
  MAX_EDITED_LABEL_LENGTH,
  type EditRow,
} from "@/lib/card-edit";
import { cn } from "@/lib/utils";

import { useApp } from "./app-context";
import { cardTitle } from "./card-actions";
import { SavedCard } from "./saved-card";
import { ScreenHeading } from "./screen-heading";
import { actionClass, focusRingClass } from "./styles";

const INPUT_CLASS = cn(
  "min-h-12 w-full min-w-0 rounded-xl border border-input bg-card px-4 text-lg",
  "placeholder:text-muted-foreground",
  focusRingClass,
);

/**
 * A saved card with two actions: "Find similar" (Your options) and "Edit card". Editing
 * happens inline on this screen: change, remove or add preferences, then save explicitly.
 * Cancel leaves the card as it was. The preferred professional is kept.
 */
export function EditableCard({
  card,
  bookingId,
  professionalId,
  note,
  justSaved = false,
}: {
  card: PreferenceCard;
  bookingId: BookingId | null;
  professionalId: ProfessionalId | null;
  /** A short line above the heading, such as the professional's name. */
  note?: ReactNode;
  /** The card was just created in the empty editor: say it was saved. */
  justSaved?: boolean;
}) {
  const headingId = useId();
  const [editing, setEditing] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(justSaved ? "Card saved" : null);

  return (
    <div className="space-y-5">
      {note}
      <ScreenHeading id={headingId}>{cardTitle(card.category)}</ScreenHeading>
      {editing ? (
        <CardEditor
          card={card}
          onDone={(saved) => {
            setEditing(false);
            setSavedNotice(saved ? "Changes saved" : null);
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <>
          {savedNotice !== null ? (
            <p role="status" className="font-medium text-success">
              {savedNotice}
            </p>
          ) : null}
          <SavedCard card={card} labelledBy={headingId} />
          <div className="flex flex-col gap-3">
            <Link
              to="/"
              search={searchForScreen({
                view: "matches",
                cardId: card.id,
                bookingId,
                professionalId,
              })}
              className={cn(actionClass.primary, "w-full")}
            >
              Find similar
            </Link>
            <button
              type="button"
              onClick={() => {
                setSavedNotice(null);
                setEditing(true);
              }}
              className={cn(actionClass.secondary, "w-full")}
            >
              Edit card
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/**
 * A professional with no card yet: the editor opens straight away, empty. Saving creates
 * their card from the customer's own preferences only (nothing is invented); Cancel
 * creates nothing.
 */
export function NewCardEditor({
  category,
  professional,
  onCreated,
  onCancel,
}: {
  category: ServiceCategory;
  professional: PreferredProfessional;
  onCreated: () => void;
  onCancel: () => void;
}) {
  const [blank] = useState(() => blankCardFor(category, professional));
  return <CardEditor card={blank} isNew onDone={onCreated} onCancel={onCancel} />;
}

type Row = EditRow & { key: string };

function CardEditor({
  card,
  isNew = false,
  onDone,
  onCancel,
}: {
  card: PreferenceCard;
  /** A card that isn't stored yet: saving adds it, unless one appeared meanwhile. */
  isNew?: boolean;
  onDone: (saved: boolean) => void;
  onCancel: () => void;
}) {
  const { cards } = useApp();
  const addId = useId();
  const errorId = useId();
  const [rows, setRows] = useState<Row[]>(() =>
    editRowsFor(card).map((row) => ({ ...row, key: row.id ?? "" })),
  );
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const firstInput = useRef<HTMLInputElement>(null);
  const addInput = useRef<HTMLInputElement>(null);
  const nextKey = useRef(0);
  const saving = useRef(false);

  useEffect(() => {
    (firstInput.current ?? addInput.current)?.focus();
  }, []);

  function addRow() {
    const label = draft.trim();
    if (label.length === 0) return;
    nextKey.current += 1;
    setRows((current) => [...current, { id: null, label, key: `new-${nextKey.current}` }]);
    setDraft("");
    setError(null);
  }

  function save() {
    if (saving.current) return;
    // Anything typed in "Add a preference" but not yet added is included.
    const allRows =
      draft.trim().length > 0 ? [...rows, { id: null, label: draft, key: "pending" }] : rows;
    const edit = applyCardEdit(card, allRows);
    if (!edit.ok) {
      setError(
        edit.reason === "empty"
          ? isNew
            ? "Add at least one preference."
            : "Keep at least one preference on the card."
          : `Please keep each preference under ${MAX_EDITED_LABEL_LENGTH} characters.`,
      );
      return;
    }
    saving.current = true;
    const result = cards.commitCards((current) => {
      if (isNew) {
        // A card for this service appeared meanwhile (another tab): never overwrite it.
        if (current.some((item) => item.category === card.category)) return null;
        return [...current, edit.card];
      }
      const index = current.findIndex((item) => item.id === card.id);
      // Changed in another tab since this editor opened: never overwrite it silently.
      if (index === -1 || JSON.stringify(current[index]) !== JSON.stringify(card)) return null;
      const next = [...current];
      next[index] = edit.card;
      return next;
    });
    saving.current = false;
    if (result.status === "saved") {
      onDone(true);
      return;
    }
    setError(
      result.status === "changed"
        ? isNew
          ? "A card for this service was saved in another tab. Cancel to see it."
          : "This card changed in another tab. Cancel and try again."
        : "The browser didn't save your changes. Nothing was changed.",
    );
  }

  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
      noValidate
    >
      {rows.length === 0 ? null : (
        <ul aria-label="Your preferences" className="space-y-3">
          {rows.map((row, index) => (
            <li key={row.key} className="flex items-center gap-2">
              <input
                ref={index === 0 ? firstInput : undefined}
                value={row.label}
                aria-label={`Preference ${index + 1}`}
                maxLength={MAX_EDITED_LABEL_LENGTH}
                onChange={(event) => {
                  const label = event.target.value;
                  setRows((current) =>
                    current.map((item) => (item.key === row.key ? { ...item, label } : item)),
                  );
                  setError(null);
                }}
                className={INPUT_CLASS}
              />
              <button
                type="button"
                aria-label={`Remove ${row.label.trim() || `preference ${index + 1}`}`}
                onClick={() => {
                  setRows((current) => current.filter((item) => item.key !== row.key));
                  setError(null);
                }}
                className={cn(
                  "inline-flex size-12 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-alert-surface hover:text-alert",
                  focusRingClass,
                )}
              >
                <Trash2 aria-hidden="true" className="size-5" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div>
        <label htmlFor={addId} className="block text-base font-medium">
          Add a preference
        </label>
        <div className="mt-2 flex items-center gap-2">
          <input
            ref={addInput}
            id={addId}
            value={draft}
            maxLength={MAX_EDITED_LABEL_LENGTH}
            placeholder="e.g. Avoid hot oil"
            onChange={(event) => {
              setDraft(event.target.value);
              setError(null);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                addRow();
              }
            }}
            className={INPUT_CLASS}
          />
          <button
            type="button"
            onClick={addRow}
            disabled={draft.trim().length === 0}
            className={cn(actionClass.secondary, "shrink-0 px-4")}
          >
            <Plus aria-hidden="true" />
            Add
          </button>
        </div>
      </div>

      {error !== null ? (
        <p id={errorId} role="alert" className="font-medium text-destructive">
          {error}
        </p>
      ) : null}

      <div className="flex flex-col gap-3">
        <button type="submit" className={cn(actionClass.primary, "w-full")}>
          Save changes
        </button>
        <button type="button" onClick={onCancel} className={cn(actionClass.secondary, "w-full")}>
          Cancel
        </button>
      </div>
    </form>
  );
}
