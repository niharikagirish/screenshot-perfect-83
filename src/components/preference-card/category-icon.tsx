import {
  CookingPot,
  Flower2,
  House,
  Scissors,
  ShowerHead,
  Sparkles,
  type LucideIcon,
} from "lucide-react";

import type { ServiceCategory } from "@/data/sample";
import { cn } from "@/lib/utils";

const CATEGORY_ICONS: Record<ServiceCategory, LucideIcon> = {
  "Women's salon": Sparkles,
  Spa: Flower2,
  "Men's grooming": Scissors,
  "Bathroom cleaning": ShowerHead,
  "Kitchen cleaning": CookingPot,
  "Regular home cleaning": House,
};

/** A decorative category icon in a soft teal tile. The category name is always shown as text beside it. */
export function CategoryIcon({
  category,
  className,
}: {
  category: ServiceCategory;
  className?: string;
}) {
  const Icon = CATEGORY_ICONS[category];
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground",
        className,
      )}
    >
      <Icon className="size-5" />
    </span>
  );
}
