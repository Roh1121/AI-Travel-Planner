/**
 * Itinerary types for AI-generated trip plans
 */

export interface ItineraryDay {
  day: number;
  title: string;
  activities: string[];
}

export interface GeneratedItinerary {
  summary: string;
  days: ItineraryDay[];
}

export interface TripPreviewState {
  tripData: {
    destination: string;
    startDate: string;
    endDate: string;
    budget: number;
    travelStyle: string;
    days: number;
  };
  itinerary: GeneratedItinerary;
}
