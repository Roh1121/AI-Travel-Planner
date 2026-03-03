/**
 * Firestore Document Type Definitions
 *
 * Mirrors the exact Firestore schema for the AI Travel Assistant.
 * These interfaces are used by service functions and UI components
 * to ensure type-safe reads and writes across the application.
 */

import { Timestamp } from "firebase/firestore";

// ─── User ────────────────────────────────────────────────────────────

export interface UserPreferences {
  budgetRange: string;
  travelStyle: string;
}

export interface UserProfile {
  name: string;
  email: string;
  preferences: UserPreferences;
  subscriptionTier: string;
  createdAt: Timestamp;
}

// ─── Trip ────────────────────────────────────────────────────────────

export type TripStatus = "planned" | "completed" | "cancelled";

export interface Trip {
  userId: string;
  destination: string;
  startDate: string;
  endDate: string;
  budget: number;
  travelStyle: string;
  totalEstimatedCost: number;
  status: TripStatus;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/** Trip with its Firestore document ID attached. */
export interface TripWithId extends Trip {
  id: string;
}

// ─── Itinerary (subcollection: trips/{tripId}/itinerary) ─────────────

export interface Activity {
  name: string;
  time: string;
  cost: number;
}

export interface ItineraryDay {
  title: string;
  activities: Activity[];
  estimatedCost: number;
  notes: string;
}

export interface ItineraryDayWithId extends ItineraryDay {
  id: string;
}

// ─── Realtime (subcollection: trips/{tripId}/realtime) ───────────────

export interface WeatherData {
  temperature: number;
  condition: string;
  humidity: number;
  lastUpdated: Timestamp;
}

export interface TrafficData {
  congestionLevel: string;
  travelTimeEstimate: string;
  lastUpdated: Timestamp;
}

export interface CrowdData {
  restaurantId: string;
  crowdLevel: string;
  peakHours: string[];
  lastUpdated: Timestamp;
}

// ─── Bookings (subcollection: trips/{tripId}/bookings) ───────────────

export type BookingType = "flight" | "train" | "hotel";
export type BookingStatus = "suggested" | "confirmed" | "cancelled";

export interface Booking {
  type: BookingType;
  provider: string;
  price: number;
  status: BookingStatus;
  bookingReference: string | null;
  createdAt: Timestamp;
}

export interface BookingWithId extends Booking {
  id: string;
}
