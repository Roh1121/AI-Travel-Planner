/**
 * Trip Service Layer
 *
 * All Firestore operations for trips and their subcollections
 * (itinerary, realtime, bookings) are encapsulated here. Components
 * never call Firestore directly — they go through these functions.
 *
 * Firestore paths used:
 *   trips/{tripId}
 *   trips/{tripId}/itinerary/{dayId}
 *   trips/{tripId}/realtime/{docId}     (weather | traffic | crowd)
 *   trips/{tripId}/bookings/{bookingId}
 */

import {
  collection,
  doc,
  setDoc,
  addDoc,
  getDoc,
  getDocs,
  updateDoc,
  query,
  where,
  orderBy,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "./firebase";
import type {
  Trip,
  TripWithId,
  TripStatus,
  ItineraryDay,
  ItineraryDayWithId,
  Booking,
  BookingWithId,
  BookingType,
  BookingStatus,
  Activity,
} from "../types/firestore";

// ─── Helper: typed collection/doc references ─────────────────────────

const tripsCol = () => collection(db, "trips");
const tripDoc = (tripId: string) => doc(db, "trips", tripId);
const itineraryCol = (tripId: string) =>
  collection(db, "trips", tripId, "itinerary");
const realtimeDoc = (tripId: string, docId: string) =>
  doc(db, "trips", tripId, "realtime", docId);
const bookingsCol = (tripId: string) =>
  collection(db, "trips", tripId, "bookings");

// ═══════════════════════════════════════════════════════════════════════
// TRIPS
// ═══════════════════════════════════════════════════════════════════════

/**
 * Create a new trip document. Returns the auto-generated trip ID.
 */
export const createTrip = async (data: {
  userId: string;
  destination: string;
  startDate: string;
  endDate: string;
  budget: number;
  travelStyle: string;
  totalEstimatedCost?: number;
  status?: TripStatus;
}): Promise<string> => {
  const tripData = {
    userId: data.userId,
    destination: data.destination,
    startDate: data.startDate,
    endDate: data.endDate,
    budget: data.budget,
    travelStyle: data.travelStyle,
    totalEstimatedCost: data.totalEstimatedCost ?? 0,
    status: data.status ?? "planned",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const docRef = await addDoc(tripsCol(), tripData);
  return docRef.id;
};

/**
 * Get all trips belonging to a specific user, ordered by creation date.
 */
export const getUserTrips = async (userId: string): Promise<TripWithId[]> => {
  const q = query(
    tripsCol(),
    where("userId", "==", userId),
    orderBy("createdAt", "desc")
  );

  const snapshot = await getDocs(q);

  return snapshot.docs.map((docSnap) => ({
    id: docSnap.id,
    ...(docSnap.data() as Trip),
  }));
};

/**
 * Get a single trip by its document ID.
 * Returns null if the document does not exist.
 */
export const getTripById = async (
  tripId: string
): Promise<TripWithId | null> => {
  const docSnap = await getDoc(tripDoc(tripId));

  if (!docSnap.exists()) {
    return null;
  }

  return { id: docSnap.id, ...(docSnap.data() as Trip) };
};

// ═══════════════════════════════════════════════════════════════════════
// ITINERARY  (subcollection: trips/{tripId}/itinerary)
// ═══════════════════════════════════════════════════════════════════════

/**
 * Add a day to a trip's itinerary. Returns the auto-generated day ID.
 */
export const addItineraryDay = async (
  tripId: string,
  data: {
    title: string;
    activities: Activity[];
    estimatedCost: number;
    notes: string;
  }
): Promise<string> => {
  const docRef = await addDoc(itineraryCol(tripId), {
    title: data.title,
    activities: data.activities,
    estimatedCost: data.estimatedCost,
    notes: data.notes,
  });

  // Touch the parent trip's updatedAt timestamp
  await updateDoc(tripDoc(tripId), { updatedAt: serverTimestamp() });

  return docRef.id;
};

/**
 * Get the full itinerary for a trip (all day documents).
 */
export const getItinerary = async (
  tripId: string
): Promise<ItineraryDayWithId[]> => {
  const snapshot = await getDocs(itineraryCol(tripId));

  return snapshot.docs.map((docSnap) => ({
    id: docSnap.id,
    ...(docSnap.data() as ItineraryDay),
  }));
};

// ═══════════════════════════════════════════════════════════════════════
// REALTIME  (subcollection: trips/{tripId}/realtime)
// ═══════════════════════════════════════════════════════════════════════

/**
 * Create or update the weather document for a trip.
 * Uses setDoc with merge so it can be called repeatedly.
 */
export const updateRealtimeWeather = async (
  tripId: string,
  data: {
    temperature: number;
    condition: string;
    humidity: number;
  }
): Promise<void> => {
  await setDoc(
    realtimeDoc(tripId, "weather"),
    {
      temperature: data.temperature,
      condition: data.condition,
      humidity: data.humidity,
      lastUpdated: serverTimestamp(),
    },
    { merge: true }
  );
};

/**
 * Create or update the traffic document for a trip.
 */
export const updateRealtimeTraffic = async (
  tripId: string,
  data: {
    congestionLevel: string;
    travelTimeEstimate: string;
  }
): Promise<void> => {
  await setDoc(
    realtimeDoc(tripId, "traffic"),
    {
      congestionLevel: data.congestionLevel,
      travelTimeEstimate: data.travelTimeEstimate,
      lastUpdated: serverTimestamp(),
    },
    { merge: true }
  );
};

/**
 * Create or update the crowd document for a trip.
 */
export const updateRealtimeCrowd = async (
  tripId: string,
  data: {
    restaurantId: string;
    crowdLevel: string;
    peakHours: string[];
  }
): Promise<void> => {
  await setDoc(
    realtimeDoc(tripId, "crowd"),
    {
      restaurantId: data.restaurantId,
      crowdLevel: data.crowdLevel,
      peakHours: data.peakHours,
      lastUpdated: serverTimestamp(),
    },
    { merge: true }
  );
};

// ═══════════════════════════════════════════════════════════════════════
// BOOKINGS  (subcollection: trips/{tripId}/bookings)
// ═══════════════════════════════════════════════════════════════════════

/**
 * Add a booking to a trip. Returns the auto-generated booking ID.
 */
export const addBooking = async (
  tripId: string,
  data: {
    type: BookingType;
    provider: string;
    price: number;
    status?: BookingStatus;
    bookingReference?: string | null;
  }
): Promise<string> => {
  const bookingData = {
    type: data.type,
    provider: data.provider,
    price: data.price,
    status: data.status ?? "suggested",
    bookingReference: data.bookingReference ?? null,
    createdAt: serverTimestamp(),
  };

  const docRef = await addDoc(bookingsCol(tripId), bookingData);

  // Touch the parent trip's updatedAt timestamp
  await updateDoc(tripDoc(tripId), { updatedAt: serverTimestamp() });

  return docRef.id;
};

/**
 * Get all bookings for a trip.
 */
export const getBookings = async (
  tripId: string
): Promise<BookingWithId[]> => {
  const snapshot = await getDocs(bookingsCol(tripId));

  return snapshot.docs.map((docSnap) => ({
    id: docSnap.id,
    ...(docSnap.data() as Booking),
  }));
};
