/**
 * Trip Details Page
 *
 * Fetches a single trip (with embedded itinerary) from Firestore and
 * validates ownership against the current user. Displays trip summary
 * and full day-by-day horizontal-scroll itinerary.
 */

import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../services/firebase";
import { useAuth } from "../context/AuthContext";
import type { ItineraryDay, GeneratedItinerary } from "../types/itinerary";

// ─── Types ───────────────────────────────────────────────────────────

interface FirestoreTrip {
  userId: string;
  destination: string;
  startLocation?: string;
  startDate: string;
  endDate: string;
  budget: number;
  budgetAmount?: number;
  currency?: string;
  style: string;
  days: number;
  itinerary: GeneratedItinerary;
  createdAt: { toDate: () => Date } | null;
}

interface TripDoc extends FirestoreTrip {
  id: string;
}

// ─── Helpers ─────────────────────────────────────────────────────────

const ACTIVITY_EMOJIS = ["🏛️", "🍽️", "🚶", "🎭", "🛍️", "🌅", "🏖️", "⛰️", "🎶", "📸"];

const getEmoji = (index: number): string => ACTIVITY_EMOJIS[index % ACTIVITY_EMOJIS.length];

const getCurrencySymbol = (code?: string): string => {
  switch (code) {
    case "INR": return "₹";
    case "GBP": return "£";
    case "USD":
    default: return "$";
  }
};

// ─── Component ───────────────────────────────────────────────────────

const TripDetails = () => {
  const { tripId } = useParams<{ tripId: string }>();
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  const [trip, setTrip] = useState<TripDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchTrip = async () => {
      if (!tripId) {
        setError("No trip ID provided.");
        setLoading(false);
        return;
      }

      if (!currentUser) {
        setError("You must be logged in to view trip details.");
        setLoading(false);
        return;
      }

      try {
        const docSnap = await getDoc(doc(db, "trips", tripId));

        if (!docSnap.exists()) {
          setError("Trip not found.");
          setLoading(false);
          return;
        }

        const data = docSnap.data() as FirestoreTrip;

        if (data.userId !== currentUser.uid) {
          setError("Unauthorized — you do not have access to this trip.");
          setLoading(false);
          return;
        }

        setTrip({ id: docSnap.id, ...data });
      } catch (err: unknown) {
        if (err instanceof Error) {
          setError(err.message);
        } else {
          setError("Failed to load trip. Please try again.");
        }
      } finally {
        setLoading(false);
      }
    };

    fetchTrip();
  }, [tripId, currentUser]);

  // ── Loading state ──────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-yellow-100 to-white">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-blue-900 border-t-transparent" />
      </div>
    );
  }

  // ── Error / not-found / unauthorized ───────────────────────────────

  if (error || !trip) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-yellow-100 to-white px-4">
        <div className="bg-white shadow-xl rounded-2xl p-10 text-center max-w-md">
          <h2 className="text-xl font-bold text-gray-800 mb-4">{error ?? "Trip not found"}</h2>
          <button
            onClick={() => navigate("/dashboard")}
            className="rounded-xl bg-blue-900 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-800 transition"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  // ── Derived values ─────────────────────────────────────────────────

  const createdAtDisplay = trip.createdAt?.toDate
    ? trip.createdAt.toDate().toLocaleDateString()
    : "—";

  const symbol = getCurrencySymbol(trip.currency);
  const budgetDisplay = (trip.budgetAmount ?? trip.budget).toLocaleString();

  // ── Render ─────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-gradient-to-b from-yellow-100 to-white p-6 md:p-10">
      <div className="mx-auto max-w-6xl">

        {/* ── Top Navigation Buttons ────────────────────────────── */}
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <button
            onClick={() => navigate("/dashboard")}
            className="rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200 transition"
          >
            ← Back to Dashboard
          </button>
          <button
            onClick={() => navigate(`/trip/${trip.id}/weather`)}
            className="rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200 transition"
          >
            🌤 Weather &amp; Traffic
          </button>
        </div>

        {/* ── Trip Summary Card ──────────────────────────────────── */}
        <div className="bg-white shadow-xl rounded-2xl p-8 mb-8">
          <div className="flex flex-col gap-1 mb-6">
            <h1 className="text-3xl font-bold text-gray-800">
              {trip.destination}
            </h1>
            <p className="text-sm text-gray-400">Created {createdAtDisplay}</p>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
            {trip.startLocation && (
              <div className="rounded-xl bg-yellow-50 p-4">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">From</p>
                <p className="mt-1 text-sm font-bold text-gray-800">{trip.startLocation}</p>
              </div>
            )}
            <div className="rounded-xl bg-yellow-50 p-4">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Dates</p>
              <p className="mt-1 text-sm font-bold text-gray-800">{trip.startDate} → {trip.endDate}</p>
            </div>
            <div className="rounded-xl bg-yellow-50 p-4">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Budget</p>
              <p className="mt-1 text-sm font-bold text-gray-800">{symbol}{budgetDisplay}</p>
            </div>
            <div className="rounded-xl bg-yellow-50 p-4">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Style</p>
              <p className="mt-1 text-sm font-bold text-gray-800">{trip.style}</p>
            </div>
            <div className="rounded-xl bg-yellow-50 p-4">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Duration</p>
              <p className="mt-1 text-sm font-bold text-gray-800">{trip.days} days</p>
            </div>
          </div>
        </div>

        {/* ── Horizontal Itinerary ──────────────────────────────── */}
        {trip.itinerary && (
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-gray-800 mb-2">📅 Your Itinerary</h2>
            <p className="text-sm text-gray-500 mb-6">{trip.itinerary.summary}</p>

            <div className="flex gap-6 overflow-x-auto pb-6">
              {trip.itinerary.days.map((day: ItineraryDay) => (
                <div
                  key={day.day}
                  className="min-w-[300px] flex-shrink-0 rounded-xl bg-blue-50 p-6 shadow-md hover:scale-105 transition-transform cursor-default"
                >
                  <h3 className="text-lg font-bold text-blue-900 mb-1">{day.title}</h3>
                  <p className="mb-4 text-xs font-medium text-blue-600">Day {day.day} of {trip.days}</p>
                  <ul className="space-y-2">
                    {day.activities.map((activity: string, idx: number) => (
                      <li key={idx} className="flex items-start gap-2 text-sm text-gray-700">
                        <span className="mt-0.5">{getEmoji(idx)}</span>
                        <span>{activity}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── View Bookings Button ──────────────────────────────── */}
        <button
          onClick={() => navigate(`/trip/${trip.id}/book`)}
          className="w-full rounded-xl bg-blue-900 py-3 text-lg font-semibold text-white shadow-md hover:bg-blue-800 hover:shadow-lg transition"
        >
          🧳 View Booking Recommendations
        </button>

      </div>
    </div>
  );
};

export default TripDetails;
