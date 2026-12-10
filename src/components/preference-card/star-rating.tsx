import * as RadioGroupPrimitive from "@radix-ui/react-radio-group";
import { Star } from "lucide-react";

import { cn } from "@/lib/utils";

import { focusRingClass } from "./styles";

const RATINGS = [1, 2, 3, 4, 5] as const;

/** 1–5 stars as a radio group: arrow keys change the rating, each star is named "N out of 5 stars". */
export function StarRating({
  value,
  onChange,
  labelId,
  invalid,
}: {
  value: number | null;
  onChange: (rating: number) => void;
  labelId: string;
  invalid: boolean;
}) {
  return (
    <RadioGroupPrimitive.Root
      aria-labelledby={labelId}
      aria-invalid={invalid || undefined}
      orientation="horizontal"
      value={value === null ? "" : String(value)}
      onValueChange={(next) => {
        const rating = Number(next);
        if (Number.isInteger(rating) && rating >= 1 && rating <= 5) onChange(rating);
      }}
      className="flex flex-wrap gap-1"
    >
      {RATINGS.map((rating) => {
        const filled = value !== null && rating <= value;
        return (
          <RadioGroupPrimitive.Item
            key={rating}
            value={String(rating)}
            aria-label={`${rating} out of 5 stars`}
            className={cn(
              "inline-flex size-14 items-center justify-center rounded-xl hover:bg-secondary",
              focusRingClass,
            )}
          >
            <Star
              aria-hidden="true"
              className={cn(
                "size-10 transition-colors",
                filled ? "fill-primary text-primary" : "fill-transparent text-input",
              )}
            />
          </RadioGroupPrimitive.Item>
        );
      })}
    </RadioGroupPrimitive.Root>
  );
}
