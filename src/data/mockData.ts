/**
 * Mock Data — Phase 3
 *
 * Static data used by UI pages during the frontend-only phase.
 * No Firebase or service layer calls — pages import directly from here.
 */

// ─── Types ───────────────────────────────────────────────────────────

export interface MockTrip {
  id: string;
  destination: string;
  startDate: string;
  endDate: string;
  budget: number;
  status: "planned" | "completed";
}

export interface MockBooking {
  id: string;
  type: "flight" | "train" | "hotel";
  provider: string;
  price: number;
  status: "suggested" | "confirmed";
}

// ─── Mock Trips ──────────────────────────────────────────────────────

export const mockTrips: MockTrip[] = [
  {
    id: "trip-001",
    destination: "Tokyo, Japan",
    startDate: "2026-04-01",
    endDate: "2026-04-07",
    budget: 3000,
    status: "planned",
  },
  {
    id: "trip-002",
    destination: "Paris, France",
    startDate: "2026-06-15",
    endDate: "2026-06-22",
    budget: 4500,
    status: "planned",
  },
  {
    id: "trip-003",
    destination: "Bali, Indonesia",
    startDate: "2025-12-10",
    endDate: "2025-12-17",
    budget: 2000,
    status: "completed",
  },
];

// ─── Mock Itinerary ──────────────────────────────────────────────────

export const mockItinerary: Record<string, string> = {
  day1: "Arrive at destination, check into hotel, explore the local neighbourhood.",
  day2: "Visit iconic landmarks, guided walking tour, street food lunch.",
  day3: "Day trip to nearby attraction, souvenir shopping, farewell dinner.",
};

// ─── Mock Bookings ───────────────────────────────────────────────────

export const mockBookings: MockBooking[] = [
  {
    id: "bk-001",
    type: "flight",
    provider: "ANA Airlines",
    price: 850,
    status: "confirmed",
  },
  {
    id: "bk-002",
    type: "hotel",
    provider: "Hilton Shinjuku",
    price: 1200,
    status: "confirmed",
  },
  {
    id: "bk-003",
    type: "train",
    provider: "Japan Rail Pass",
    price: 280,
    status: "suggested",
  },
];
