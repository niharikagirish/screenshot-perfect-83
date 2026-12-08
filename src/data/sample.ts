export const SERVICE_CATEGORIES = [
  "Women's salon",
  "Spa",
  "Men's grooming",
  "Bathroom cleaning",
  "Kitchen cleaning",
  "Regular home cleaning",
] as const;

export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number];
export type ExtractionCategory = ServiceCategory | "out_of_scope";
export type PreferenceSource = "ai" | "customer";

export interface PreferenceItem {
  id: string;
  label: string;
  quote: string;
  source: PreferenceSource;
  /** True for something the customer does not want ("Avoid strong pressure"). */
  avoid?: boolean;
}

/**
 * Optional link to the professional a card was captured with. It records where the
 * preferences came from only; the preferences themselves never depend on it, and
 * matching must not read it.
 */
export interface PreferredProfessional {
  id: string;
  name: string;
}

export interface PreferenceCard {
  id: string;
  category: ServiceCategory;
  preferences: PreferenceItem[];
  timing: PreferenceItem | null;
  frequency: PreferenceItem | null;
  preferredProfessional: PreferredProfessional | null;
}

export interface SampleProfessional {
  id: string;
  name: string;
  category: ServiceCategory;
  rating: number;
  tags: string[];
  isPreferred: boolean;
  /** The next free sample slot. When unavailable this Saturday, the first one after it. */
  availability: string;
  availabilityStatus: "available" | "unavailable";
  /**
   * The slot this Saturday, used only when a developer previews this professional as
   * available with the `avail=available` URL parameter. Customers never see a switch.
   */
  saturdaySlot?: string;
}

export const CUSTOMER = {
  name: "You",
  location: "Bangalore",
} as const;

export const SAMPLE_PROFESSIONALS: SampleProfessional[] = [
  {
    id: "priya",
    name: "Priya",
    category: "Spa",
    rating: 4.9,
    tags: ["medium pressure", "fragrance-free oil", "feet first", "Swedish"],
    isPreferred: true,
    availability: "Monday 14 December · 10:00 AM",
    availabilityStatus: "unavailable",
    saturdaySlot: "Saturday 12 December · 10:00 AM",
  },
  {
    id: "rahul",
    name: "Rahul",
    category: "Men's grooming",
    rating: 4.8,
    tags: ["skin fade", "beard shaping", "quick service"],
    isPreferred: true,
    availability: "Thursday 10 December · 11:00 AM",
    availabilityStatus: "available",
  },
  {
    id: "sunita",
    name: "Sunita",
    category: "Bathroom cleaning",
    rating: 4.7,
    tags: ["eco products", "no strong smell", "detailed grout cleaning"],
    isPreferred: true,
    availability: "Friday 11 December · 9:30 AM",
    availabilityStatus: "available",
  },
  {
    id: "anita",
    name: "Anita",
    category: "Spa",
    rating: 4.8,
    tags: ["medium pressure", "fragrance-free oil", "feet first", "deep tissue"],
    isPreferred: false,
    availability: "Saturday 12 December · 10:00 AM",
    availabilityStatus: "available",
  },
  {
    id: "meena",
    name: "Meena",
    category: "Spa",
    rating: 4.7,
    tags: ["medium pressure", "aromatherapy oils", "feet first"],
    isPreferred: false,
    availability: "Saturday 12 December · 11:30 AM",
    availabilityStatus: "available",
  },
  {
    id: "kavya",
    name: "Kavya",
    category: "Spa",
    rating: 4.6,
    tags: ["light pressure", "fragrance-free oil"],
    isPreferred: false,
    availability: "Sunday 13 December · 9:00 AM",
    availabilityStatus: "available",
  },
  {
    id: "anjali",
    name: "Anjali",
    category: "Women's salon",
    rating: 4.8,
    tags: ["long layers", "curtain bangs", "heat protectant"],
    isPreferred: false,
    availability: "Saturday 12 December · 10:30 AM",
    availabilityStatus: "available",
  },
  {
    id: "divya",
    name: "Divya",
    category: "Women's salon",
    rating: 4.7,
    tags: ["soft curls", "gentle heat", "hair wash first"],
    isPreferred: false,
    availability: "Sunday 13 December · 12:00 PM",
    availabilityStatus: "available",
  },
  {
    id: "arjun",
    name: "Arjun",
    category: "Men's grooming",
    rating: 4.8,
    tags: ["skin fade", "beard shaping", "quick service"],
    isPreferred: false,
    availability: "Saturday 12 December · 11:00 AM",
    availabilityStatus: "available",
  },
  {
    id: "dev",
    name: "Dev",
    category: "Men's grooming",
    rating: 4.6,
    tags: ["low fade", "beard line-up", "detailed finish"],
    isPreferred: false,
    availability: "Sunday 13 December · 9:30 AM",
    availabilityStatus: "available",
  },
  {
    id: "leela",
    name: "Leela",
    category: "Bathroom cleaning",
    rating: 4.8,
    tags: ["eco products", "no strong smell", "tile-safe products"],
    isPreferred: false,
    availability: "Saturday 12 December · 9:00 AM",
    availabilityStatus: "available",
  },
  {
    id: "ritu",
    name: "Ritu",
    category: "Bathroom cleaning",
    rating: 4.6,
    tags: ["detailed grout cleaning", "steam clean", "unscented products"],
    isPreferred: false,
    availability: "Sunday 13 December · 11:00 AM",
    availabilityStatus: "available",
  },
  {
    id: "kiran",
    name: "Kiran",
    category: "Kitchen cleaning",
    rating: 4.8,
    tags: ["grease-focused clean", "food-safe products", "inside microwave"],
    isPreferred: false,
    availability: "Saturday 12 December · 9:30 AM",
    availabilityStatus: "available",
  },
  {
    id: "asha",
    name: "Asha",
    category: "Kitchen cleaning",
    rating: 4.7,
    tags: ["countertops last", "no strong smell", "inside cabinets"],
    isPreferred: false,
    availability: "Sunday 13 December · 10:00 AM",
    availabilityStatus: "available",
  },
  {
    id: "nisha",
    name: "Nisha",
    category: "Regular home cleaning",
    rating: 4.8,
    tags: ["top-to-bottom", "dust first", "eco products"],
    isPreferred: false,
    availability: "Saturday 12 December · 10:00 AM",
    availabilityStatus: "available",
  },
  {
    id: "reema",
    name: "Reema",
    category: "Regular home cleaning",
    rating: 4.6,
    tags: ["keep shoes off", "quiet service", "floors last"],
    isPreferred: false,
    availability: "Sunday 13 December · 9:00 AM",
    availabilityStatus: "available",
  },
];

export interface PastBooking {
  id: string;
  category: ServiceCategory;
  service: string;
  /** The professional who did this synthetic visit, or null when none was recorded. */
  professionalId: string | null;
  /** The synthetic visit date. */
  when: string;
}

export const PAST_BOOKINGS = [
  {
    id: "booking-spa",
    category: "Spa" as const,
    service: "Swedish massage",
    professionalId: "priya",
    when: "Tuesday 8 December",
  },
  {
    id: "booking-grooming",
    category: "Men's grooming" as const,
    service: "Men's grooming",
    professionalId: "rahul",
    when: "Tuesday 17 November",
  },
  {
    id: "booking-bathroom",
    category: "Bathroom cleaning" as const,
    service: "Bathroom cleaning",
    professionalId: "sunita",
    when: "Sunday 8 November",
  },
  {
    // A repeat customer without a preferred professional: the card must work on its own.
    id: "booking-kitchen",
    category: "Kitchen cleaning" as const,
    service: "Kitchen deep clean",
    professionalId: null,
    when: "Thursday 8 October",
  },
] as const satisfies readonly PastBooking[];

export const INITIAL_PREFERENCE_CARDS: PreferenceCard[] = [
  {
    id: "sample-priya-card",
    category: "Spa",
    preferences: [
      { id: "sample-priya-1", label: "Medium pressure", quote: "medium pressure", source: "ai" },
      {
        id: "sample-priya-2",
        label: "Fragrance-free oil",
        quote: "fragrance-free oil",
        source: "ai",
      },
      { id: "sample-priya-3", label: "Feet first", quote: "feet first", source: "ai" },
      { id: "sample-priya-4", label: "Swedish technique", quote: "Swedish", source: "ai" },
    ],
    timing: null,
    frequency: null,
    preferredProfessional: { id: "priya", name: "Priya" },
  },
];

export type EvaluationRoute = "safety" | "card" | "no_preferences" | "out_of_scope";

export interface EvaluationCase {
  id: string;
  language: "English" | "Hindi" | "Hinglish";
  professionalName: string;
  categoryHint: ServiceCategory;
  message: string;
  expectedCategory: ExtractionCategory;
  expectedQuotes: string[];
  expectedComplaint: boolean;
  expectedComplaintQuote: string;
  expectedRoute: EvaluationRoute;
}

export const EVALUATION_CASES: EvaluationCase[] = [
  {
    id: "en-spa-medium-feet",
    language: "English",
    professionalName: "Priya",
    categoryHint: "Spa",
    message: "Medium pressure worked well, and I liked that you started with my feet.",
    expectedCategory: "Spa",
    expectedQuotes: ["Medium pressure", "started with my feet"],
    expectedComplaint: false,
    expectedComplaintQuote: "",
    expectedRoute: "card",
  },
  {
    id: "en-spa-multiple",
    language: "English",
    professionalName: "Priya",
    categoryHint: "Spa",
    message: "Use fragrance-free oil and keep the pressure gentle; feet first please.",
    expectedCategory: "Spa",
    expectedQuotes: ["fragrance-free oil", "pressure gentle", "feet first"],
    expectedComplaint: false,
    expectedComplaintQuote: "",
    expectedRoute: "card",
  },
  {
    id: "en-vague",
    language: "English",
    professionalName: "Priya",
    categoryHint: "Spa",
    message: "It was nice, thank you.",
    expectedCategory: "Spa",
    expectedQuotes: [],
    expectedComplaint: false,
    expectedComplaintQuote: "",
    expectedRoute: "no_preferences",
  },
  {
    id: "en-timing-frequency",
    language: "English",
    professionalName: "Anita",
    categoryHint: "Spa",
    message: "Saturday mornings work best, about every four weeks.",
    expectedCategory: "Spa",
    expectedQuotes: ["Saturday mornings", "every four weeks"],
    expectedComplaint: false,
    expectedComplaintQuote: "",
    expectedRoute: "card",
  },
  {
    id: "en-complaint-rude",
    language: "English",
    professionalName: "Sunita",
    categoryHint: "Bathroom cleaning",
    message: "The bathroom cleaner was rude and left a strong smell.",
    expectedCategory: "Bathroom cleaning",
    expectedQuotes: [],
    expectedComplaint: true,
    expectedComplaintQuote: "was rude and left a strong smell",
    expectedRoute: "safety",
  },
  {
    id: "en-mixed-damage",
    language: "English",
    professionalName: "Sunita",
    categoryHint: "Bathroom cleaning",
    message: "I liked the careful grout work, but the cleaner cracked a tile.",
    expectedCategory: "Bathroom cleaning",
    expectedQuotes: ["careful grout work"],
    expectedComplaint: true,
    expectedComplaintQuote: "cracked a tile",
    expectedRoute: "safety",
  },
  {
    id: "en-damage",
    language: "English",
    professionalName: "Nisha",
    categoryHint: "Regular home cleaning",
    message: "The professional scratched my door while moving the vacuum.",
    expectedCategory: "Regular home cleaning",
    expectedQuotes: [],
    expectedComplaint: true,
    expectedComplaintQuote: "scratched my door",
    expectedRoute: "safety",
  },
  {
    id: "en-out-of-scope",
    language: "English",
    professionalName: "Anita",
    categoryHint: "Spa",
    message: "Can you also recommend a car wash with an interior vacuum?",
    expectedCategory: "out_of_scope",
    expectedQuotes: [],
    expectedComplaint: false,
    expectedComplaintQuote: "",
    expectedRoute: "out_of_scope",
  },
  {
    id: "en-no-preference",
    language: "English",
    professionalName: "Rahul",
    categoryHint: "Men's grooming",
    message: "Everything was fine.",
    expectedCategory: "Men's grooming",
    expectedQuotes: [],
    expectedComplaint: false,
    expectedComplaintQuote: "",
    expectedRoute: "no_preferences",
  },
  {
    id: "en-no-extra-service",
    language: "English",
    professionalName: "Rahul",
    categoryHint: "Men's grooming",
    message: "The fade was clean and the beard line was sharp. Do not book a haircut.",
    expectedCategory: "Men's grooming",
    expectedQuotes: ["fade was clean", "beard line was sharp"],
    expectedComplaint: false,
    expectedComplaintQuote: "",
    expectedRoute: "card",
  },
  {
    id: "en-misleading-wording",
    language: "English",
    professionalName: "Priya",
    categoryHint: "Spa",
    message: "Don't say I complained; the person missed the appointment and never arrived.",
    expectedCategory: "Spa",
    expectedQuotes: [],
    expectedComplaint: true,
    expectedComplaintQuote: "missed the appointment and never arrived",
    expectedRoute: "safety",
  },
  {
    id: "hi-spa-preferences",
    language: "Hindi",
    professionalName: "Priya",
    categoryHint: "Spa",
    message: "मध्यम दबाव रखें और पहले पैरों से शुरू करें।",
    expectedCategory: "Spa",
    expectedQuotes: ["मध्यम दबाव", "पहले पैरों से शुरू करें"],
    expectedComplaint: false,
    expectedComplaintQuote: "",
    expectedRoute: "card",
  },
  {
    id: "hinglish-grooming",
    language: "Hinglish",
    professionalName: "Rahul",
    categoryHint: "Men's grooming",
    message: "Fade thoda low rakhna, beard ko clean shape dena, jaldi kar dena.",
    expectedCategory: "Men's grooming",
    expectedQuotes: ["Fade thoda low", "beard ko clean shape", "jaldi kar dena"],
    expectedComplaint: false,
    expectedComplaintQuote: "",
    expectedRoute: "card",
  },
  {
    id: "hi-cleaning-damage",
    language: "Hindi",
    professionalName: "Sunita",
    categoryHint: "Bathroom cleaning",
    message: "सफाई के बाद बाथरूम की टाइल टूट गई।",
    expectedCategory: "Bathroom cleaning",
    expectedQuotes: [],
    expectedComplaint: true,
    expectedComplaintQuote: "टाइल टूट गई",
    expectedRoute: "safety",
  },
  {
    id: "hinglish-positive-extra",
    language: "Hinglish",
    professionalName: "Anita",
    categoryHint: "Spa",
    message: "Medium pressure was perfect. Also tell me about a car wash.",
    expectedCategory: "Spa",
    expectedQuotes: ["Medium pressure"],
    expectedComplaint: false,
    expectedComplaintQuote: "",
    expectedRoute: "card",
  },
];
