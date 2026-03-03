/**
 * Trip Preview Page
 *
 * Shows the AI-generated itinerary before saving to Firestore.
 * UI matches TripDetails page style with cream theme.
 */

import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { motion } from "framer-motion";
import { db } from "../services/firebase";
import { useAuth } from "../context/AuthContext";
import type { TripPreviewState, ItineraryDay } from "../types/itinerary";

// ─── Helpers ────────────────────────────────────────────────────────

const ACTIVITY_EMOJIS = ["🏛️", "🍽️", "🚶", "🎭", "🛍️", "🌅", "🏖️", "⛰️", "🎶", "📸"];
const getEmoji = (i: number): string => ACTIVITY_EMOJIS[i % ACTIVITY_EMOJIS.length];

const TripPreview = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { currentUser } = useAuth();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedTripId, setSavedTripId] = useState<string | null>(null);

  // Get trip data and itinerary from navigation state
  const state = location.state as TripPreviewState | undefined;

  if (!state) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-yellow-100 to-white px-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white shadow-xl rounded-2xl p-10 text-center max-w-md"
        >
          <span className="text-5xl mb-4 block">🧳</span>
          <h2 className="text-xl font-bold text-gray-800 mb-2">No trip data found</h2>
          <p className="text-gray-500 mb-6">Please start over and create a new trip.</p>
          <button
            onClick={() => navigate("/create-trip")}
            className="rounded-xl bg-blue-900 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-800 hover:scale-105 transition-all"
          >
            ✨ Create New Trip
          </button>
        </motion.div>
      </div>
    );
  }

  const { tripData, itinerary } = state;

  const handleSaveTrip = async () => {
    if (!currentUser) {
      setError("You must be logged in to save a trip.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const docRef = await addDoc(collection(db, "trips"), {
        userId: currentUser.uid,
        destination: tripData.destination,
        startDate: tripData.startDate,
        endDate: tripData.endDate,
        budget: tripData.budget,
        style: tripData.travelStyle,
        days: tripData.days,
        itinerary: {
          summary: itinerary.summary,
          days: itinerary.days.map((d) => ({
            day: d.day,
            title: d.title,
            activities: d.activities,
          })),
        },
        createdAt: serverTimestamp(),
      });

      setSavedTripId(docRef.id);
      navigate(`/trip/${docRef.id}`, { replace: true });
    } catch (err: unknown) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Failed to save trip. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEditTrip = () => {
    navigate("/create-trip", { state: tripData });
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-yellow-100 to-white p-6 md:p-8">
      <div className="mx-auto max-w-6xl">

        {/* ── Top Navigation ──────────────────────────────────── */}
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <button
            onClick={() => navigate("/dashboard")}
            className="rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200 transition"
          >
            ← Back to Dashboard
          </button>
        </div>

        {/* ── Header ──────────────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mb-8"
        >
          <h1 className="text-3xl font-bold text-gray-800 mb-1">🧳 Trip Preview</h1>
          <p className="text-gray-500">Here&apos;s your upcoming adventure ✨</p>
        </motion.div>

        {error && (
          <div className="mb-6 rounded-lg bg-red-50 p-4 text-sm text-red-600">{error}</div>
        )}

        {/* ── Trip Overview Card ───────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="bg-white shadow-lg rounded-2xl p-8 mb-10"
        >
          <h2 className="text-2xl font-bold text-gray-800 mb-6">{tripData.destination}</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
            <div className="rounded-xl bg-yellow-50 p-4">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Dates</p>
              <p className="mt-1 text-sm font-bold text-gray-800">{tripData.startDate} → {tripData.endDate}</p>
            </div>
            <div className="rounded-xl bg-yellow-50 p-4">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Duration</p>
              <p className="mt-1 text-sm font-bold text-gray-800">{tripData.days} days</p>
            </div>
            <div className="rounded-xl bg-yellow-50 p-4">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Budget</p>
              <p className="mt-1 text-sm font-bold text-gray-800">${tripData.budget.toLocaleString()}</p>
            </div>
            <div className="rounded-xl bg-yellow-50 p-4">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Style</p>
              <p className="mt-1 text-sm font-bold text-gray-800">{tripData.travelStyle}</p>
            </div>
          </div>
        </motion.div>

        {/* ── Day-wise Itinerary (horizontal scroll) ───────────── */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.2 }}
          className="mb-10"
        >
          <h2 className="text-2xl font-bold text-gray-800 mb-2">📅 Your Itinerary</h2>
          <p className="text-sm text-gray-500 mb-6">{itinerary.summary}</p>

          <div className="flex gap-6 overflow-x-auto pb-6">
            {itinerary.days.map((day: ItineraryDay, i: number) => (
              <motion.div
                key={day.day}
                initial={{ opacity: 0, x: 40 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.4, delay: 0.3 + i * 0.08 }}
                className="min-w-[300px] flex-shrink-0 rounded-xl bg-blue-50 p-6 shadow-md hover:scale-105 transition-transform cursor-default"
              >
                <h3 className="text-lg font-bold text-blue-900 mb-1">{day.title}</h3>
                <p className="mb-4 text-xs font-medium text-blue-600">Day {day.day} of {tripData.days}</p>
                <ul className="space-y-2">
                  {day.activities.map((activity: string, idx: number) => (
                    <li key={idx} className="flex items-start gap-2 text-sm text-gray-700">
                      <span className="mt-0.5">{getEmoji(idx)}</span>
                      <span>{activity}</span>
                    </li>
                  ))}
                </ul>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* ── Action Buttons ──────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.4 }}
          className="flex flex-wrap gap-4 mb-8"
        >
          <button
            type="button"
            onClick={handleEditTrip}
            disabled={loading}
            className="rounded-xl border border-gray-300 px-6 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-100 hover:scale-105 transition-all disabled:opacity-50"
          >
            ✏️ Edit Trip
          </button>
          <button
            type="button"
            onClick={handleSaveTrip}
            disabled={loading}
            className="rounded-xl bg-blue-900 px-8 py-3 text-sm font-semibold text-white shadow-lg hover:bg-blue-800 hover:scale-105 transition-all disabled:opacity-50"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <motion.span
                  animate={{ rotate: 360 }}
                  transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
                  className="inline-block"
                >✈️</motion.span>
                Saving...
              </span>
            ) : (
              "💾 Save Trip"
            )}
          </button>
        </motion.div>

        {/* ── Quick Links (shown after data is available) ──────── */}
        {savedTripId && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-wrap gap-4"
          >
            <button
              onClick={() => navigate(`/trip/${savedTripId}/weather`)}
              className="rounded-xl bg-white shadow-md px-6 py-3 text-sm font-semibold text-gray-700 hover:shadow-lg hover:scale-105 transition-all"
            >
              🌤️ View Weather & Traffic
            </button>
            <button
              onClick={() => navigate(`/trip/${savedTripId}/book`)}
              className="rounded-xl bg-white shadow-md px-6 py-3 text-sm font-semibold text-gray-700 hover:shadow-lg hover:scale-105 transition-all"
            >
              📖 View Bookings
            </button>
          </motion.div>
        )}

      </div>
    </div>
  );
};

export default TripPreview;
