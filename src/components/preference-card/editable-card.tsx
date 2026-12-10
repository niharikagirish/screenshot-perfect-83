import { Link } from "@tanstack/react-router";
import { Plus, Trash2 } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { PAST_BOOKINGS, type PreferenceCard } from "@/data/sample";
import { searchForScreen, type BookingId, type ProfessionalId } from "@/lib/app-navigation";
import { applyCardEdit, editRowsFor, MAX_EDITED_LABEL_LENGTH, type EditRow } from "@/lib/card-edit";
import { cn } from "@/lib/utils";

import { useApp } from "./app-context";
import { findBooking } from "./booking-data";
import { DeleteCardDialog } from "./delete-card-dialog";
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
 * A saved card with "Book again" (the professional's booking; "Find similar" when the card
 * has no booking), "Edit card", and a small trash icon to delete it. Editing happens
 * inline: change, remove or add preferences, then save explicitly; the editor can also
 * delete the card. Deleting asks first and removes only this card.
 */
export function EditableCard({
  card,
  bookingId,
  professionalId,
  note,
  justSaved = false,
  embedded = false,
  onDeleted,
}: {
  card: PreferenceCard;
  bookingId: BookingId | null;
  professionalId: ProfessionalId | null;
  /** A short line above the heading, such as the professional's name. */
  note?: ReactNode;
  /** The card was just created: say it was saved. */
  justSaved?: boolean;
  /**
   * Part of a professional's booking screen ("Your professionals"): the title is a
   * section heading and there is no Book again button, since booking is already above.
   */
  embedded?: boolean;
  /** After a confirmed delete; the screen decides where to go. */
  onDeleted: () => void;
}) {
  const headingId = useId();
  const [editing, setEditing] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(justSaved ? "Card saved" : null);
  const [problem, setProblem] = useState<string | null>(null);
  const booking =
    findBooking(bookingId) ??
    PAST_BOOKINGS.find((item) => item.professionalId === card.preferredProfessional?.id) ??
    null;
  const ownerName = card.preferredProfessional?.name ?? card.category;

  return (
    <div className="space-y-5">
      {note}
      <div className="flex items-start justify-between gap-3">
        {embedded ? (
          <h2 id={headingId} className="text-xl font-semibold tracking-tight">
            {cardTitle(card.category)}
          </h2>
        ) : (
          <ScreenHeading id={headingId}>{cardTitle(card.category)}</ScreenHeading>
        )}
        {!editing ? (
          <DeleteCardDialog
            card={card}
            professionalName={ownerName}
            variant="icon"
            onDeleted={onDeleted}
            onFailed={setProblem}
          />
        ) : null}
      </div>
      {problem !== null ? (
        <p role="alert" className="font-medium text-destructive">
          {problem}
        </p>
      ) : null}
      {editing ? (
        <CardEditor
          card={card}
          onDone={(saved) => {
            setEditing(false);
            setSavedNotice(saved ? "Changes saved" : null);
          }}
          onCancel={() => setEditing(false)}
          deleteAction={
            <DeleteCardDialog
              card={card}
              professionalName={ownerName}
              variant="button"
              onDeleted={onDeleted}
              onFailed={setProblem}
            />
          }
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
            {embedded ? null : (
              <Link
                to="/"
                search={searchForScreen(
                  booking !== null
                    ? { view: "book-again", bookingId: booking.id }
                    : { view: "matches", cardId: card.id, bookingId: null, professionalId },
                )}
                className={cn(actionClass.primary, "w-full")}
              >
                {booking !== null ? "Book again" : "Find similar"}
              </Link>
            )}
            <button
              type="button"
              onClick={() => {
                setSavedNotice(null);
                setProblem(null);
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

type Row = EditRow & { key: string };

function CardEditor({
  card,
  onDone,
  onCancel,
  deleteAction,
}: {
  card: PreferenceCard;
  onDone: (saved: boolean) => void;
  onCancel: () => void;
  /** The editor's "Delete card" action. */
  deleteAction: ReactNode;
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
          ? "Keep at least one preference on the card."
          : `Please keep each preference under ${MAX_EDITED_LABEL_LENGTH} characters.`,
      );
      return;
    }
    saving.current = true;
    const result = cards.commitCards((current) => {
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
        ? "This card changed in another tab. Cancel and try again."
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
        {deleteAction}
      </div>
    </form>
  );
}
