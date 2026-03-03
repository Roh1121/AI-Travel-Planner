/**
 * Booking Page — Smart Booking Suggestions
 *
 * Fetches trip by ID, generates AI-powered booking recommendations
 * (hotels, travel, restaurants, experiences), and allows saving
 * suggestions back to the trip document in Firestore.
 */

import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { motion } from "framer-motion";
import { db } from "../services/firebase";
import { useAuth } from "../context/AuthContext";
import type {
  BookingSuggestions,
  HotelSuggestion,
  TravelOption,
  RestaurantSuggestion,
  ExperienceSuggestion,
} from "../types/bookingSuggestions";
import type { GeneratedItinerary } from "../types/itinerary";

// ─── Trip shape (matches Firestore document) ────────────────────────

interface FirestoreTrip {
  userId: string;
  destination: string;
  startDate: string;
  endDate: string;
  budget: number;
  budgetAmount?: number;
  currency?: string;
  style: string;
  days: number;
  itinerary: GeneratedItinerary;
  createdAt: { toDate: () => Date } | null;
  bookingSuggestions?: BookingSuggestions;
}

interface TripDoc extends FirestoreTrip {
  id: string;
}

// ─── Floating emoji config ──────────────────────────────────────────

const FLOATING_EMOJIS = [
  { emoji: "✈️", top: "8%", left: "5%", delay: 0 },
  { emoji: "🌍", top: "15%", right: "8%", delay: 0.5 },
  { emoji: "🏨", top: "55%", left: "3%", delay: 1 },
  { emoji: "🍽️", top: "65%", right: "4%", delay: 1.5 },
];

// ─── Animation variants ─────────────────────────────────────────────

const containerVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.12 } },
};

const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4 } },
};

// ─── Mock AI generator (replace with real API call) ─────────────────

const generateBookingSuggestions = async (
  destination: string,
  budget: number,
  style: string,
  days: number
): Promise<BookingSuggestions> => {
  // Simulate AI delay
  await new Promise((resolve) => setTimeout(resolve, 2000));

  const isLuxury = style === "Luxury";
  const isBudget = style === "Budget";
  const isAdventure = style === "Adventure";

  const dailyBudget = Math.round(budget / days);

  return {
    hotels: [
      {
        name: isLuxury ? `The Grand ${destination} Resort & Spa` : `${destination} Central Inn`,
        priceRange: isLuxury ? `$${dailyBudget * 0.4}–$${dailyBudget * 0.6}/night` : `$${dailyBudget * 0.15}–$${dailyBudget * 0.25}/night`,
        description: isLuxury
          ? "5-star luxury resort with spa, pool, and fine dining on premises."
          : "Clean, centrally located hotel with great reviews and free breakfast.",
      },
      {
        name: isBudget ? `${destination} Backpackers Hostel` : `${destination} Boutique Hotel`,
        priceRange: isBudget ? `$${Math.round(dailyBudget * 0.05)}–$${Math.round(dailyBudget * 0.1)}/night` : `$${Math.round(dailyBudget * 0.2)}–$${Math.round(dailyBudget * 0.35)}/night`,
        description: isBudget
          ? "Social hostel with shared facilities, perfect for meeting fellow travelers."
          : "Charming boutique stay with local character and modern amenities.",
      },
      {
        name: `${destination} Airbnb Apartment`,
        priceRange: `$${Math.round(dailyBudget * 0.1)}–$${Math.round(dailyBudget * 0.3)}/night`,
        description: "Fully furnished apartment with kitchen, ideal for longer stays.",
      },
    ],
    travelOptions: [
      {
        mode: "Flight",
        estimatedCost: `$${Math.round(budget * 0.2)}–$${Math.round(budget * 0.35)}`,
        notes: `Direct and connecting flights available to ${destination}. Book 2–3 weeks ahead for best rates.`,
      },
      {
        mode: "Train",
        estimatedCost: `$${Math.round(budget * 0.05)}–$${Math.round(budget * 0.15)}`,
        notes: "Scenic rail option if available. Consider rail passes for multi-city trips.",
      },
      {
        mode: isAdventure ? "Rental Car" : "Bus / Shuttle",
        estimatedCost: isAdventure ? `$${Math.round(dailyBudget * 0.15)}/day` : `$${Math.round(budget * 0.03)}–$${Math.round(budget * 0.08)}`,
        notes: isAdventure
          ? "Freedom to explore off-the-beaten-path destinations at your own pace."
          : "Affordable intercity transport with frequent schedules.",
      },
    ],
    restaurants: [
      {
        name: `${destination} Local Kitchen`,
        cuisine: "Local / Traditional",
        priceRange: `$${Math.round(dailyBudget * 0.05)}–$${Math.round(dailyBudget * 0.1)}/meal`,
      },
      {
        name: isLuxury ? `Le Petit ${destination}` : `Street Food Market`,
        cuisine: isLuxury ? "French Fusion" : "Street Food",
        priceRange: isLuxury ? `$${Math.round(dailyBudget * 0.15)}–$${Math.round(dailyBudget * 0.25)}/meal` : `$${Math.round(dailyBudget * 0.02)}–$${Math.round(dailyBudget * 0.05)}/meal`,
      },
      {
        name: `Café ${destination}`,
        cuisine: "Café / Brunch",
        priceRange: `$${Math.round(dailyBudget * 0.03)}–$${Math.round(dailyBudget * 0.08)}/meal`,
      },
    ],
    experiences: [
      {
        name: isAdventure ? "Guided Hiking Expedition" : `${destination} Walking Tour`,
        description: isAdventure
          ? "Full-day guided trek through stunning natural landscapes."
          : "Explore the city's history, culture, and hidden gems on foot.",
        estimatedCost: isAdventure ? `$${Math.round(dailyBudget * 0.2)}` : `$${Math.round(dailyBudget * 0.05)}–$${Math.round(dailyBudget * 0.1)}`,
      },
      {
        name: "Local Cooking Class",
        description: "Learn to prepare authentic local dishes with a professional chef.",
        estimatedCost: `$${Math.round(dailyBudget * 0.1)}–$${Math.round(dailyBudget * 0.15)}`,
      },
      {
        name: isLuxury ? "Private Sunset Cruise" : "Museum & Cultural Pass",
        description: isLuxury
          ? "Exclusive sunset cruise with champagne and gourmet appetizers."
          : "Access to top museums and cultural sites with a single pass.",
        estimatedCost: isLuxury ? `$${Math.round(dailyBudget * 0.25)}` : `$${Math.round(dailyBudget * 0.05)}–$${Math.round(dailyBudget * 0.08)}`,
      },
    ],
  };
};

// ─── Component ──────────────────────────────────────────────────────

const BookingPage = () => {
  const { tripId } = useParams<{ tripId: string }>();
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  const [trip, setTrip] = useState<TripDoc | null>(null);
  const [suggestions, setSuggestions] = useState<BookingSuggestions | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ── Fetch trip & generate suggestions ─────────────────────────────

  useEffect(() => {
    const loadTrip = async () => {
      if (!tripId || !currentUser) {
        setError(!tripId ? "No trip ID provided." : "You must be logged in.");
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

        const tripDoc: TripDoc = { id: docSnap.id, ...data };
        setTrip(tripDoc);
        setLoading(false);

        // If suggestions were previously saved, use them
        if (data.bookingSuggestions) {
          setSuggestions(data.bookingSuggestions);
          setSaved(true);
          return;
        }

        // Otherwise generate new suggestions
        setGenerating(true);
        const result = await generateBookingSuggestions(
          data.destination,
          data.budget,
          data.style,
          data.days
        );
        setSuggestions(result);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Failed to load trip.");
      } finally {
        setLoading(false);
        setGenerating(false);
      }
    };

    loadTrip();
  }, [tripId, currentUser]);

  // ── Save suggestions to Firestore ─────────────────────────────────

  const handleSaveSuggestions = async () => {
    if (!tripId || !suggestions) return;

    setSaving(true);
    setError(null);

    try {
      await updateDoc(doc(db, "trips", tripId), {
        bookingSuggestions: suggestions,
      });
      setSaved(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save recommendations.");
    } finally {
      setSaving(false);
    }
  };

  // ── Loading state ─────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-yellow-100 to-white">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-blue-900 border-t-transparent" />
      </div>
    );
  }

  // ── Error / not-found / unauthorized ──────────────────────────────

  if (error && !trip) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-yellow-100 to-white px-4">
        <div className="bg-white shadow-xl rounded-2xl p-10 text-center max-w-md">
          <h2 className="text-xl font-bold text-gray-800 mb-4">{error}</h2>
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

  if (!trip) return null;

  // ── Render ────────────────────────────────────────────────────────

  return (
    <div className="relative min-h-screen bg-gradient-to-b from-yellow-100 to-white p-6 md:p-10 overflow-hidden">

      {/* ── Floating Background Emojis ──────────────────────────── */}
      {FLOATING_EMOJIS.map((f, i) => (
        <motion.span
          key={i}
          className="pointer-events-none absolute text-5xl opacity-[0.07] select-none"
          style={{ top: f.top, left: f.left, right: f.right }}
          animate={{ y: [0, -18, 0] }}
          transition={{ repeat: Infinity, duration: 4, delay: f.delay, ease: "easeInOut" }}
        >
          {f.emoji}
        </motion.span>
      ))}

      <div className="relative z-10 mx-auto max-w-6xl">

        {/* ── Back Button ──────────────────────────────────────── */}
        <button
          onClick={() => navigate(`/trip/${trip.id}`)}
          className="mb-6 rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200 transition"
        >
          ← Back to Trip
        </button>

        {/* ── Main Card ────────────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="bg-white shadow-xl rounded-2xl p-8"
        >

          {/* Header */}
          <div className="text-center mb-10">
            <h1 className="text-4xl font-bold text-gray-800 mb-2">
              Time to Book Your Adventure!
            </h1>
            <p className="text-gray-500">
              Handpicked recommendations tailored just for you
            </p>
          </div>

          {error && (
            <div className="mb-6 rounded-lg bg-red-50 p-3 text-sm text-red-600 text-center">
              {error}
            </div>
          )}

          {/* ── Generating State ──────────────────────────────── */}
          {generating && (
            <div className="flex flex-col items-center justify-center py-20">
              <motion.span
                className="text-6xl mb-4"
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
              >
                🌍
              </motion.span>
              <p className="text-lg text-gray-500 animate-pulse">
                Finding the best spots for you...
              </p>
            </div>
          )}

          {/* ── Suggestions Grid ──────────────────────────────── */}
          {suggestions && !generating && (
            <motion.div
              variants={containerVariants}
              initial="hidden"
              animate="visible"
            >
              <div className="grid gap-8 md:grid-cols-2">

                {/* Hotels */}
                <motion.div variants={cardVariants} className="rounded-xl bg-blue-50 p-6 shadow-md hover:shadow-lg transition">
                  <h2 className="text-xl font-semibold text-gray-800 mb-4">🏨 Recommended Hotels</h2>
                  <div className="space-y-4">
                    {suggestions.hotels.map((h: HotelSuggestion, i: number) => (
                      <motion.div
                        key={i}
                        variants={cardVariants}
                        className="rounded-lg bg-white p-4 shadow-sm hover:scale-105 hover:shadow-md transition-all duration-300"
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-lg">🏠</span>
                          <h3 className="font-semibold text-gray-800">{h.name}</h3>
                        </div>
                        <span className="inline-block text-sm bg-green-100 text-green-700 px-2 py-1 rounded-full mb-2">
                          {h.priceRange}
                        </span>
                        <p className="text-sm text-gray-500">{h.description}</p>
                      </motion.div>
                    ))}
                  </div>
                </motion.div>

                {/* Travel Options */}
                <motion.div variants={cardVariants} className="rounded-xl bg-blue-50 p-6 shadow-md hover:shadow-lg transition">
                  <h2 className="text-xl font-semibold text-gray-800 mb-4">✈️ Travel Options</h2>
                  <div className="space-y-4">
                    {suggestions.travelOptions.map((t: TravelOption, i: number) => (
                      <motion.div
                        key={i}
                        variants={cardVariants}
                        className="rounded-lg bg-white p-4 shadow-sm hover:scale-105 hover:shadow-md transition-all duration-300"
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-lg">{t.mode === "Flight" ? "🛫" : t.mode === "Train" ? "🚆" : "🚗"}</span>
                          <h3 className="font-semibold text-gray-800">{t.mode}</h3>
                        </div>
                        <span className="inline-block text-sm bg-green-100 text-green-700 px-2 py-1 rounded-full mb-2">
                          {t.estimatedCost}
                        </span>
                        <p className="text-sm text-gray-500">{t.notes}</p>
                      </motion.div>
                    ))}
                  </div>
                </motion.div>

                {/* Restaurants */}
                <motion.div variants={cardVariants} className="rounded-xl bg-blue-50 p-6 shadow-md hover:shadow-lg transition">
                  <h2 className="text-xl font-semibold text-gray-800 mb-4">🍽️ Restaurants You&apos;ll Love</h2>
                  <div className="space-y-4">
                    {suggestions.restaurants.map((r: RestaurantSuggestion, i: number) => (
                      <motion.div
                        key={i}
                        variants={cardVariants}
                        className="rounded-lg bg-white p-4 shadow-sm hover:scale-105 hover:shadow-md transition-all duration-300"
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-lg">🍴</span>
                          <h3 className="font-semibold text-gray-800">{r.name}</h3>
                        </div>
                        <div className="flex flex-wrap gap-2 mb-1">
                          <span className="inline-block text-sm bg-blue-100 text-blue-700 px-2 py-1 rounded-full">
                            {r.cuisine}
                          </span>
                          <span className="inline-block text-sm bg-green-100 text-green-700 px-2 py-1 rounded-full">
                            {r.priceRange}
                          </span>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </motion.div>

                {/* Experiences */}
                <motion.div variants={cardVariants} className="rounded-xl bg-blue-50 p-6 shadow-md hover:shadow-lg transition">
                  <h2 className="text-xl font-semibold text-gray-800 mb-4">🎟️ Must-Try Experiences</h2>
                  <div className="space-y-4">
                    {suggestions.experiences.map((e: ExperienceSuggestion, i: number) => (
                      <motion.div
                        key={i}
                        variants={cardVariants}
                        className="rounded-lg bg-white p-4 shadow-sm hover:scale-105 hover:shadow-md transition-all duration-300"
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-lg">🎯</span>
                          <h3 className="font-semibold text-gray-800">{e.name}</h3>
                        </div>
                        <span className="inline-block text-sm bg-green-100 text-green-700 px-2 py-1 rounded-full mb-2">
                          {e.estimatedCost}
                        </span>
                        <p className="text-sm text-gray-500">{e.description}</p>
                      </motion.div>
                    ))}
                  </div>
                </motion.div>

              </div>

              {/* ── Divider ────────────────────────────────────── */}
              <div className="my-8 h-px bg-gradient-to-r from-transparent via-gray-300 to-transparent" />

              {/* ── Save Button ─────────────────────────────────── */}
              <div className="text-center">
                {saved ? (
                  <motion.p
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="text-lg font-semibold text-green-600"
                  >
                    ✅ Recommendations saved to your trip!
                  </motion.p>
                ) : (
                  <button
                    type="button"
                    onClick={handleSaveSuggestions}
                    disabled={saving}
                    className="w-full rounded-xl bg-blue-900 py-3 text-lg font-semibold text-white shadow-md hover:bg-blue-800 hover:scale-105 hover:shadow-lg transition-all disabled:opacity-50 disabled:hover:scale-100"
                  >
                    {saving ? (
                      <span className="flex items-center justify-center gap-2">
                        <motion.span
                          animate={{ rotate: 360 }}
                          transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
                          className="inline-block"
                        >
                          💾
                        </motion.span>
                        Saving...
                      </span>
                    ) : (
                      "💾 Save These Recommendations"
                    )}
                  </button>
                )}
              </div>
            </motion.div>
          )}

        </motion.div>
      </div>
    </div>
  );
};

export default BookingPage;
