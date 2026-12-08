import type { Screen } from "@/lib/app-navigation";

export interface CardAction {
  label: string;
  to: Screen;
}

/** A card's title, as in the reference: "Your spa preferences". */
export function cardTitle(category: string): string {
  return `Your ${category.toLocaleLowerCase()} preferences`;
}
