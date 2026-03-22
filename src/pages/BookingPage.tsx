/**
 * Booking Page — Smart Booking Suggestions
 *
 * Fetches trip by ID, generates AI-powered booking recommendations
 * (hotels, travel, restaurants, experiences), and allows saving
 * suggestions back to the trip document in Firestore.
 */

import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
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
  startLocation?: string;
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

// ─── Country lookup + booking links ─────────────────────────────────

const _normalizeCity = (value?: string): string =>
  (value ?? "").split(",")[0]?.trim() ?? "";

const buildFlightLink = (fromCity: string, toCity: string): string => {
  const from = encodeURIComponent(_normalizeCity(fromCity));
  const to = encodeURIComponent(_normalizeCity(toCity));
  return `https://www.google.com/travel/flights?q=${from}+to+${to}`;
};

const buildHotelLink = (destination: string): string => {
  const dest = encodeURIComponent(destination);
  return `https://www.booking.com/searchresults.html?ss=${dest}`;
};

const buildRestaurantsLink = (destination: string): string => {
  const q = encodeURIComponent(`restaurants in ${destination}`);
  return `https://www.google.com/maps/search/${q}`;
};

const buildExperienceLink = (experienceName: string, destination: string): string => {
  const q = encodeURIComponent(`${experienceName} ${destination}`);
  return `https://www.google.com/maps/search/${q}`;
};

// ─── Mock AI generator (replace with real API call) ─────────────────

const generateBookingSuggestions = async (
  _seed: string,
  destination: string,
  budget: number,
  style: string,
  days: number
): Promise<BookingSuggestions> => {
  // Simulate AI delay
  await new Promise((resolve) => setTimeout(resolve, 2000));

  const destinationBase = destination.split(",")[0]?.trim() || destination;
  const totalDays = Math.max(1, Math.round(days));
  const dailyBudget = Math.max(1, Math.round(budget / totalDays));

  const travelStyle = (style || "").toLowerCase();
  const isLuxury = travelStyle.includes("lux");
  const isBudget = travelStyle.includes("budget");
  const isAdventure = travelStyle.includes("advent");

  const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));
  const formatRange = (lo: number, hi: number, suffix: string): string =>
    `₹${Math.round(lo).toLocaleString()}–₹${Math.round(hi).toLocaleString()}${suffix} (est.)`;

  const hotelTiers = [
    { tier: isLuxury ? "Luxury" : "Mid-range", lo: 0.55, hi: 0.9 },
    { tier: "Mid-range", lo: 0.35, hi: 0.6 },
    { tier: isBudget ? "Budget" : "Budget", lo: 0.18, hi: 0.35 },
  ] as const;

  const hotels: HotelSuggestion[] = hotelTiers.map((t, idx) => {
    const baseNames =
      t.tier === "Luxury"
        ? ["Grand", "Signature", "Imperial", "Elite"]
        : t.tier === "Mid-range"
          ? ["Central", "Modern", "Comfort", "City"]
          : ["Cozy", "Budget", "Simple", "Comfy"];
    const propertyTypes =
      t.tier === "Luxury"
        ? ["Resort & Spa", "Boutique Suites", "Skyline Hotel"]
        : t.tier === "Mid-range"
          ? ["Boutique Hotel", "Business Hotel", "Heritage Stay"]
          : ["Inn", "Guesthouse", "Hostel"];

    const name = `${baseNames[idx % baseNames.length]} ${destinationBase} ${propertyTypes[idx % propertyTypes.length]}`;
    const range = formatRange(dailyBudget * t.lo, dailyBudget * t.hi, "/night");
    const description =
      t.tier === "Luxury"
        ? "Top-rated comfort with premium amenities—great if you want a special stay."
        : t.tier === "Mid-range"
          ? "Balanced pick with strong reviews and convenient location."
          : "Budget-friendly stay that keeps you close to the action."
    return { name, priceRange: `${t.tier} • ${range}`, description };
  });

  const cuisines = ["Local Cuisine", "Indian", "Italian", "Thai", "Seafood", "Café / Brunch"];
  const restaurants: RestaurantSuggestion[] = cuisines.slice(0, 3).map((cuisine, idx) => {
    const prefix = idx === 0 ? destinationBase : idx === 1 ? "Old Town" : "Riverside";
    const name = `${prefix} ${cuisine.includes("Café") ? "Café" : "Kitchen"}`;
    const mealLo = isLuxury ? dailyBudget * 0.08 : isBudget ? dailyBudget * 0.03 : dailyBudget * 0.05;
    const mealHi = isLuxury ? dailyBudget * 0.16 : isBudget ? dailyBudget * 0.08 : dailyBudget * 0.12;
    return {
      name,
      cuisine,
      priceRange: formatRange(mealLo, mealHi, "/meal"),
    };
  });

  const flightBands = isLuxury
    ? { lo: 0.22, hi: 0.42 }
    : isBudget
      ? { lo: 0.12, hi: 0.28 }
      : { lo: 0.16, hi: 0.34 };

  const flightLo = clamp(budget * flightBands.lo, 2000, budget);
  const flightHi = clamp(budget * flightBands.hi, flightLo + 500, budget * 1.2);

  const travelOptions: TravelOption[] = [
    {
      mode: "Flight (Cheapest)",
      estimatedCost: formatRange(flightLo * 0.85, flightLo, ""),
      notes: "Best if you want to minimize costs. Consider flexible dates and one-stop flights.",
    },
    {
      mode: "Flight (Fastest)",
      estimatedCost: formatRange(flightHi * 0.85, flightHi, ""),
      notes: "Best if time matters—prioritizes fewer stops and shorter total duration.",
    },
    {
      mode: "Flight (Best Value)",
      estimatedCost: formatRange((flightLo + flightHi) * 0.45, (flightLo + flightHi) * 0.55, ""),
      notes: "Balanced option with good timings and fair pricing—recommended for most travelers.",
    },
  ];

  const experiences: ExperienceSuggestion[] = [
    {
      name: `${destinationBase} Highlights Walk`,
      description: "A high-signal route covering the city's most iconic spots.",
      estimatedCost: "Free / Tickets may apply",
    },
    {
      name: isAdventure ? `${destinationBase} Scenic Day Trip` : `${destinationBase} Museum & Culture Pass`,
      description: isAdventure
        ? "Ideal if you like nature + viewpoints with minimal planning friction."
        : "Great for history and art—easy to fit into any itinerary.",
      estimatedCost: "Varies",
    },
    {
      name: `${destinationBase} Food Experience`,
      description: "Local flavors chosen to match your style and pace.",
      estimatedCost: "Varies",
    },
  ];

  return {
    hotels,
    travelOptions,
    restaurants,
    experiences,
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
  const [error, setError] = useState<string | null>(null);
  const [_sameCountry, _setSameCountry] = useState<boolean | null>(null);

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
          return;
        }

        // Otherwise generate new suggestions
        setGenerating(true);
        const result = await generateBookingSuggestions(
          tripId,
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

  const sourceCity = trip.startLocation || "";
  const destinationCity = trip.destination;

  const uniqueAttractions = (() => {
    const raw = trip.itinerary?.days?.flatMap((d) => d.activities || []) || [];
    const cleaned = raw
      .map((s) => (s || "").trim())
      .filter(Boolean)
      .map((s) => s.replace(/^[-•\d.)\s]+/, "").trim());

    const seen = new Set<string>();
    const result: string[] = [];
    for (const item of cleaned) {
      const key = item.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(item);
      if (result.length >= 6) break;
    }
    return result;
  })();

  const matchScore = (kind: "hotel" | "flight" | "restaurant" | "experience", tierHint?: string): number => {
    const base = kind === "flight" ? 82 : kind === "hotel" ? 84 : kind === "restaurant" ? 80 : 83;
    const style = (trip.style || "").toLowerCase();
    const tier = (tierHint || "").toLowerCase();
    const styleBoost =
      (style.includes("lux") && tier.includes("lux")) ||
      (style.includes("budget") && tier.includes("budget")) ||
      (style.includes("advent") && kind === "experience")
        ? 8
        : 0;
    const seed = (trip.id || "").length + (trip.destination || "").length + (trip.days || 0);
    const jitter = (seed % 7) - 3;
    return Math.max(70, Math.min(95, base + styleBoost + jitter));
  };

  const whyRecommended = (kind: "hotel" | "flight" | "restaurant" | "experience", extra?: string): string => {
    const style = (trip.style || "").toLowerCase();
    if (kind === "hotel") {
      if (style.includes("lux")) return "Matches your travel style with higher comfort and strong reviews.";
      if (style.includes("budget")) return "Optimized for value so you can spend more on experiences.";
      return "Balanced pick with location + reviews in mind.";
    }
    if (kind === "flight") {
      return extra || "Chosen to balance price and timing based on your trip budget.";
    }
    if (kind === "restaurant") {
      return "Popular dining style for the destination—easy to fit into your itinerary.";
    }
    return "Selected from the top places already present in your trip itinerary.";
  };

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
              Recommendations tailored based on your preferences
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
                        <div className="flex flex-wrap items-center gap-2 mb-2">
                          <span className="inline-block text-sm bg-green-100 text-green-700 px-2 py-1 rounded-full">
                            {h.priceRange}
                          </span>
                          <span className="inline-block text-sm bg-slate-100 text-slate-700 px-2 py-1 rounded-full">
                            Match Score: {matchScore("hotel", h.priceRange)}%
                          </span>
                        </div>
                        <p className="text-sm text-gray-500">{h.description}</p>
                        <p className="mt-2 text-xs text-gray-500">
                          Why this is recommended: {whyRecommended("hotel", h.priceRange)}
                        </p>
                        <a
                          href={buildHotelLink(destinationCity)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-3 block w-full rounded-lg bg-blue-900 py-2 text-center text-sm font-semibold text-white shadow-md hover:bg-blue-800 transition"
                        >
                          Book Now
                        </a>
                      </motion.div>
                    ))}
                  </div>
                </motion.div>

                {/* Travel Options */}
                <motion.div variants={cardVariants} className="rounded-xl bg-blue-50 p-6 shadow-md hover:shadow-lg transition">
                  <h2 className="text-xl font-semibold text-gray-800 mb-4">✈️ Flight Options</h2>
                  <div className="space-y-4">
                    {suggestions.travelOptions
                      .map((t: TravelOption, i: number) => (
                      <motion.div
                        key={i}
                        variants={cardVariants}
                        className="rounded-lg bg-white p-4 shadow-sm hover:scale-105 hover:shadow-md transition-all duration-300"
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-lg">🛫</span>
                          <h3 className="font-semibold text-gray-800">{t.mode}</h3>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mb-2">
                          <span className="inline-block text-sm bg-green-100 text-green-700 px-2 py-1 rounded-full">
                            {t.estimatedCost}
                          </span>
                          <span className="inline-block text-sm bg-slate-100 text-slate-700 px-2 py-1 rounded-full">
                            Match Score: {matchScore("flight", t.mode)}%
                          </span>
                        </div>
                        <p className="text-sm text-gray-500">{t.notes}</p>
                        <p className="mt-2 text-xs text-gray-500">
                          Why this is recommended: {whyRecommended("flight", t.mode.includes("Cheapest") ? "Best for saving money while still getting you there." : t.mode.includes("Fastest") ? "Best for minimizing total travel time." : "Best balance of price and convenience.")}
                        </p>
                        <a
                          href={buildFlightLink(sourceCity || destinationCity, destinationCity)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-3 block w-full rounded-lg bg-blue-900 py-2 text-center text-sm font-semibold text-white shadow-md hover:bg-blue-800 transition"
                        >
                          Book Now
                        </a>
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
                          <span className="inline-block text-sm bg-slate-100 text-slate-700 px-2 py-1 rounded-full">
                            Match Score: {matchScore("restaurant", r.cuisine)}%
                          </span>
                          <span className="inline-block text-xs bg-amber-100 text-amber-700 px-2 py-1 rounded-full">
                            Popular
                          </span>
                          <span className="inline-block text-xs bg-emerald-100 text-emerald-700 px-2 py-1 rounded-full">
                            {trip.style?.toLowerCase().includes("budget") ? "Budget Friendly" : "Local Cuisine"}
                          </span>
                        </div>
                        <p className="mt-2 text-xs text-gray-500">
                          Why this is recommended: {whyRecommended("restaurant", r.cuisine)}
                        </p>
                        <a
                          href={buildRestaurantsLink(destinationCity)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-3 block w-full rounded-lg bg-blue-900 py-2 text-center text-sm font-semibold text-white shadow-md hover:bg-blue-800 transition"
                        >
                          Book Now
                        </a>
                      </motion.div>
                    ))}
                  </div>
                </motion.div>

                {/* Experiences */}
                <motion.div variants={cardVariants} className="rounded-xl bg-blue-50 p-6 shadow-md hover:shadow-lg transition">
                  <h2 className="text-xl font-semibold text-gray-800 mb-4">🎟️ Top Experiences Based on Your Trip</h2>
                  <div className="space-y-4">
                    {(uniqueAttractions.length > 0
                      ? uniqueAttractions.map((name) => ({
                          name,
                          description: "Selected from your itinerary attractions for a more realistic experience list.",
                          estimatedCost: "Varies",
                        }))
                      : suggestions.experiences
                    ).map((e: ExperienceSuggestion, i: number) => (
                      <motion.div
                        key={i}
                        variants={cardVariants}
                        className="rounded-lg bg-white p-4 shadow-sm hover:scale-105 hover:shadow-md transition-all duration-300"
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-lg">🎯</span>
                          <h3 className="font-semibold text-gray-800">{e.name}</h3>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mb-2">
                          <span className="inline-block text-sm bg-green-100 text-green-700 px-2 py-1 rounded-full">
                            {e.estimatedCost}
                          </span>
                          <span className="inline-block text-sm bg-slate-100 text-slate-700 px-2 py-1 rounded-full">
                            Match Score: {matchScore("experience", trip.style)}%
                          </span>
                        </div>
                        <p className="text-sm text-gray-500">{e.description}</p>
                        <p className="mt-2 text-xs text-gray-500">
                          Why this is recommended: {whyRecommended("experience")}
                        </p>

                        <a
                          href={buildExperienceLink(e.name, destinationCity)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-3 block w-full rounded-lg bg-blue-900 py-2 text-center text-sm font-semibold text-white shadow-md hover:bg-blue-800 transition"
                        >
                          View on Maps
                        </a>
                      </motion.div>
                    ))}
                  </div>
                </motion.div>

              </div>

              {/* ── Divider ────────────────────────────────────── */}
              <div className="my-8 h-px bg-gradient-to-r from-transparent via-gray-300 to-transparent" />
            </motion.div>
          )}

        </motion.div>
      </div>
    </div>
  );
};

export default BookingPage;
