import { Trash2 } from "lucide-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import type { PreferenceCard } from "@/data/sample";
import { cn } from "@/lib/utils";

import { useApp } from "./app-context";
import { actionClass, focusRingClass } from "./styles";

/**
 * Deletes one professional's card, only after confirmation. Only that card is removed
 * (by id); every other card stays exactly as it was. `variant` is a small trash icon
 * beside the card, or a full-width button inside the editor.
 */
export function DeleteCardDialog({
  card,
  professionalName,
  variant,
  onDeleted,
  onFailed,
}: {
  card: PreferenceCard;
  professionalName: string;
  variant: "icon" | "button";
  onDeleted: () => void;
  onFailed: (message: string) => void;
}) {
  const { cards } = useApp();
  return (
    <AlertDialog>
      <AlertDialogTrigger
        aria-label={variant === "icon" ? `Delete ${professionalName}'s card` : undefined}
        className={
          variant === "icon"
            ? cn(
                "inline-flex size-12 shrink-0 items-center justify-center rounded-xl text-destructive hover:bg-alert-surface",
                focusRingClass,
              )
            : cn(
                actionClass.quiet,
                "w-full text-destructive hover:bg-alert-surface hover:text-destructive",
              )
        }
      >
        <Trash2 aria-hidden="true" className="size-5" />
        {variant === "button" ? "Delete card" : null}
      </AlertDialogTrigger>
      <AlertDialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-2xl">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {professionalName}'s card?</AlertDialogTitle>
          <AlertDialogDescription>
            The {card.preferences.length === 1 ? "preference" : "preferences"} on {professionalName}
            's card will be removed from this browser. Other cards aren't affected.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="gap-2">
          <AlertDialogCancel className={cn(actionClass.secondary, "mt-0")}>
            Keep card
          </AlertDialogCancel>
          <AlertDialogAction
            className={actionClass.destructive}
            onClick={() => {
              const result = cards.deleteCard(card.id);
              if (result.status === "saved") onDeleted();
              else if (result.status === "changed")
                onFailed("That card had already changed or been deleted. Nothing was removed.");
              else onFailed("The card couldn't be deleted. Nothing was changed.");
            }}
          >
            Delete card
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
