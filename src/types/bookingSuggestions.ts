/**
 * TypeScript interfaces for AI-generated booking suggestions
 */

export interface HotelSuggestion {
  name: string;
  priceRange: string;
  description: string;
}

export interface TravelOption {
  mode: string;
  estimatedCost: string;
  notes: string;
}

export interface RestaurantSuggestion {
  name: string;
  cuisine: string;
  priceRange: string;
}

export interface ExperienceSuggestion {
  name: string;
  description: string;
  estimatedCost: string;
}

export interface BookingSuggestions {
  hotels: HotelSuggestion[];
  travelOptions: TravelOption[];
  restaurants: RestaurantSuggestion[];
  experiences: ExperienceSuggestion[];
}
