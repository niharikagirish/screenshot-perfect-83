import * as RadioGroupPrimitive from "@radix-ui/react-radio-group";

import { SERVICE_CATEGORIES, type ServiceCategory } from "@/data/sample";
import { cn } from "@/lib/utils";

import { CategoryIcon } from "./category-icon";
import { focusRingClass } from "./styles";

/** Accessible service picker: a radio group (arrow keys move, Space selects). */
export function CategoryPicker({
  value,
  onChange,
  labelId,
  invalid,
}: {
  value: ServiceCategory | null;
  onChange: (category: ServiceCategory) => void;
  labelId: string;
  invalid: boolean;
}) {
  return (
    <RadioGroupPrimitive.Root
      aria-labelledby={labelId}
      aria-invalid={invalid || undefined}
      value={value ?? ""}
      onValueChange={(next) => {
        const category = SERVICE_CATEGORIES.find((item) => item === next);
        if (category !== undefined) onChange(category);
      }}
      className="grid grid-cols-2 gap-3"
    >
      {SERVICE_CATEGORIES.map((category) => (
        <RadioGroupPrimitive.Item
          key={category}
          value={category}
          className={cn(
            "flex min-h-20 flex-col items-start gap-2 rounded-2xl border border-border bg-card p-3 text-left text-base leading-snug font-medium shadow-xs transition-colors hover:bg-secondary",
            "data-[state=checked]:border-primary data-[state=checked]:bg-highlight data-[state=checked]:ring-1 data-[state=checked]:ring-primary",
            focusRingClass,
          )}
        >
          <CategoryIcon category={category} className="size-9 rounded-lg" />
          {category}
        </RadioGroupPrimitive.Item>
      ))}
    </RadioGroupPrimitive.Root>
  );
}
