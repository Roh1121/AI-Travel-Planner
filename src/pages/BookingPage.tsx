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

const _COUNTRY_CACHE = new Map<string, string | null>();

const _normalizeCity = (value?: string): string =>
  (value ?? "").split(",")[0]?.trim() ?? "";

const getCountryForCity = async (city?: string): Promise<string | null> => {
  const key = _normalizeCity(city).toLowerCase();
  if (!key) return null;
  if (_COUNTRY_CACHE.has(key)) return _COUNTRY_CACHE.get(key) ?? null;

  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", key);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("limit", "1");
  url.searchParams.set("addressdetails", "1");

  try {
    const resp = await fetch(url.toString(), {
      headers: {
        "Accept": "application/json",
        "User-Agent": "AI-Travel-Planner/1.0",
      },
    });

    if (!resp.ok) {
      _COUNTRY_CACHE.set(key, null);
      return null;
    }

    const data = (await resp.json()) as Array<{ address?: { country_code?: string } }>;
    const code = (data?.[0]?.address?.country_code ?? "").toUpperCase();
    const resolved = code || null;
    _COUNTRY_CACHE.set(key, resolved);
    return resolved;
  } catch {
    _COUNTRY_CACHE.set(key, null);
    return null;
  }
};

const buildFlightLink = (fromCity: string, toCity: string): string => {
  const from = encodeURIComponent(_normalizeCity(fromCity));
  const to = encodeURIComponent(_normalizeCity(toCity));
  return `https://www.google.com/travel/flights?q=Flights%20from%20${from}%20to%20${to}`;
};

const buildHotelLink = (destination: string): string => {
  const dest = encodeURIComponent(destination);
  return `https://www.booking.com/searchresults.html?ss=${dest}`;
};

const buildRestaurantsLink = (destination: string): string => {
  const q = encodeURIComponent(`restaurants in ${destination}`);
  return `https://www.google.com/maps/search/${q}`;
};

const buildGroundTransportLink = (mode: string, fromCity: string, toCity: string): string => {
  const q = encodeURIComponent(`${mode} from ${fromCity} to ${toCity}`);
  return `https://www.google.com/maps/search/${q}`;
};

// ─── Mock AI generator (replace with real API call) ─────────────────

const generateBookingSuggestions = async (
  seed: string,
  destination: string,
  budget: number,
  style: string,
  days: number
): Promise<BookingSuggestions> => {
  // Simulate AI delay
  await new Promise((resolve) => setTimeout(resolve, 2000));

  const hashString = (s: string): number => {
    let h = 2166136261;
    for (let i = 0; i < s.length; i += 1) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };

  const mulberry32 = (a: number) => {
    return () => {
      let t = (a += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  const seedStr = `${seed}|${destination}|${style}|${budget}|${days}`;
  const rng = mulberry32(hashString(seedStr));
  const rInt = (min: number, max: number): number =>
    Math.floor(rng() * (max - min + 1)) + min;
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];

  const destinationBase = destination.split(",")[0]?.trim() || destination;
  const dailyBudget = Math.max(1, Math.round(budget / Math.max(days, 1)));

  const isLuxury = style === "Luxury";
  const isBudget = style === "Budget";
  const isAdventure = style === "Adventure";

  const hotelAdjectives = isLuxury
    ? ["Grand", "Regal", "Imperial", "Signature", "Elite"]
    : isBudget
      ? ["Cozy", "Simple", "Budget", "City", "Comfy"]
      : ["Modern", "Central", "Classic", "Urban", "Riverside"];

  const hotelTypes = isLuxury
    ? ["Resort & Spa", "Skyline Hotel", "Palace Hotel", "Boutique Suites"]
    : isBudget
      ? ["Hostel", "Inn", "Guesthouse", "Budget Hotel"]
      : ["Boutique Hotel", "Business Hotel", "Apartments", "Heritage Stay"];

  const cuisines = [
    "Local / Traditional",
    "Street Food",
    "Seafood",
    "BBQ & Grill",
    "Sushi",
    "Italian",
    "Indian",
    "Thai",
    "Mexican",
    "Mediterranean",
    "Café / Brunch",
    "Vegan / Healthy",
  ];

  const restaurantFormats = [
    (city: string) => `${city} Local Kitchen`,
    (city: string) => `Café ${city}`,
    (city: string) => `The ${city} Grill`,
    (_city: string) => `${pick(["Old Town", "Riverside", "Garden", "Harbor", "Uptown", "Downtown"])} Bites`,
    (city: string) => `${pick(["Spice", "Umami", "Basil", "Saffron", "Olive", "Lemon"])} House ${city}`,
  ];

  const expAdventure = [
    "Guided Hiking Day",
    "Cycling Trail Tour",
    "Kayaking Experience",
    "Scenic Day Trip",
    "Sunrise Viewpoint Trek",
  ];
  const expLuxury = [
    "Private City Tour",
    "Fine Dining Tasting",
    "Sunset Cruise",
    "Rooftop Experience",
    "Spa & Wellness Day",
  ];
  const expDefault = [
    "Walking Tour",
    "Museum Pass",
    "Local Cooking Class",
    "Neighborhood Food Walk",
    "Cultural Show",
  ];

  const expBase = isAdventure ? expAdventure : isLuxury ? expLuxury : expDefault;

  const mkPriceRange = (low: number, high: number, suffix: string): string => {
    const a = Math.max(1, Math.round(low));
    const b = Math.max(a + 1, Math.round(high));
    return `$${a.toLocaleString()}–$${b.toLocaleString()}${suffix}`;
  };

  const hotelBands = isLuxury
    ? { lo: 0.35, hi: 0.7 }
    : isBudget
      ? { lo: 0.06, hi: 0.18 }
      : { lo: 0.18, hi: 0.4 };

  const mealBands = isLuxury
    ? { lo: 0.12, hi: 0.28 }
    : isBudget
      ? { lo: 0.02, hi: 0.07 }
      : { lo: 0.05, hi: 0.12 };

  const stay1 = pick(["Central", "Downtown", "Riverside", "Parkside", "Old Town", "Harbor"]);
  const stay2 = pick(["Heights", "Plaza", "Gardens", "Suites", "Residences", "Court"]);

  const hotels: HotelSuggestion[] = [
    {
      name: `${pick(hotelAdjectives)} ${destinationBase} ${pick(hotelTypes)}`,
      priceRange: mkPriceRange(
        dailyBudget * hotelBands.lo * (1 + rng() * 0.2),
        dailyBudget * hotelBands.hi * (1 + rng() * 0.25),
        "/night"
      ),
      description: isLuxury
        ? "Premium stay with top amenities and a great location."
        : isBudget
          ? "Good value stay with convenient access to the city."
          : "Comfortable stay with solid reviews and easy transit access.",
    },
    {
      name: `${destinationBase} ${stay1} ${stay2}`,
      priceRange: mkPriceRange(
        dailyBudget * (hotelBands.lo * 0.8) * (1 + rng() * 0.2),
        dailyBudget * (hotelBands.hi * 0.85) * (1 + rng() * 0.25),
        "/night"
      ),
      description: isLuxury
        ? "Designer rooms, excellent service, and curated experiences."
        : isBudget
          ? "Simple, clean rooms—ideal if you're out exploring all day."
          : "Modern rooms with practical amenities and a central vibe.",
    },
    {
      name: pick([
        `${destinationBase} Serviced Apartments`,
        `${destinationBase} Loft Stay`,
        `${destinationBase} Guesthouse`,
        `${destinationBase} City Apartments`,
      ]),
      priceRange: mkPriceRange(
        dailyBudget * (hotelBands.lo * 0.7) * (1 + rng() * 0.2),
        dailyBudget * (hotelBands.hi * 0.75) * (1 + rng() * 0.25),
        "/night"
      ),
      description: "Flexible stay option with extra space—great for multi-day trips.",
    },
  ];

  const restaurants: RestaurantSuggestion[] = Array.from({ length: 3 }, () => {
    const cuisine = pick(cuisines);
    const name = pick(restaurantFormats)(destinationBase);
    return {
      name,
      cuisine,
      priceRange: mkPriceRange(
        dailyBudget * mealBands.lo * (1 + rng() * 0.25),
        dailyBudget * mealBands.hi * (1 + rng() * 0.35),
        "/meal"
      ),
    };
  });

  const experiences: ExperienceSuggestion[] = Array.from({ length: 3 }, () => {
    const base = pick(expBase);
    const name = base.includes(destinationBase) ? base : `${destinationBase} ${base}`;
    const lo = isLuxury ? 0.12 : isAdventure ? 0.09 : 0.05;
    const hi = isLuxury ? 0.28 : isAdventure ? 0.2 : 0.12;
    const est = mkPriceRange(
      dailyBudget * lo * (1 + rng() * 0.25),
      dailyBudget * hi * (1 + rng() * 0.35),
      ""
    );
    const description = isAdventure
      ? "Active experience with local guides and scenic routes."
      : isLuxury
        ? "A curated premium experience—ideal for a special day."
        : "A popular local pick to help you experience the city like a local.";
    return { name, description, estimatedCost: est };
  });

  const travelOptions: TravelOption[] = [
    {
      mode: "Flight",
      estimatedCost: mkPriceRange(budget * 0.18 * (1 + rng() * 0.15), budget * 0.38 * (1 + rng() * 0.2), ""),
      notes: `Compare direct vs connecting flights to ${destinationBase}. Flexible dates can reduce costs.`,
    },
    {
      mode: "Train",
      estimatedCost: mkPriceRange(budget * 0.04 * (1 + rng() * 0.2), budget * 0.16 * (1 + rng() * 0.2), ""),
      notes: "Great for same-country routes. Consider booking peak slots early.",
    },
    {
      mode: isAdventure ? "Rental Car" : "Bus / Shuttle",
      estimatedCost: isAdventure
        ? `$${rInt(Math.round(dailyBudget * 0.08), Math.round(dailyBudget * 0.18)).toLocaleString()}/day`
        : mkPriceRange(budget * 0.03 * (1 + rng() * 0.2), budget * 0.1 * (1 + rng() * 0.2), ""),
      notes: isAdventure
        ? "Best if you want flexibility and day trips outside the city."
        : "Budget-friendly option—check operators and departure terminals.",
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
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sameCountry, setSameCountry] = useState<boolean | null>(null);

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

        const src = tripDoc.startLocation;
        const dest = tripDoc.destination;
        if (src && dest) {
          const [srcCountry, destCountry] = await Promise.all([
            getCountryForCity(src),
            getCountryForCity(dest),
          ]);
          if (srcCountry && destCountry) {
            setSameCountry(srcCountry === destCountry);
          } else {
            setSameCountry(null);
          }
        } else {
          setSameCountry(null);
        }

        // If suggestions were previously saved, use them
        if (data.bookingSuggestions) {
          setSuggestions(data.bookingSuggestions);
          setSaved(true);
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

  const sourceCity = trip.startLocation || "";
  const destinationCity = trip.destination;

  const allowedTravelModes = (() => {
    if (sameCountry === true) return new Set(["Flight", "Train", "Bus", "Bus / Shuttle"]);
    return new Set(["Flight"]);
  })();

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
                          Est. {h.priceRange}
                        </span>
                        <p className="text-sm text-gray-500">{h.description}</p>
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
                  <h2 className="text-xl font-semibold text-gray-800 mb-4">✈️ Travel Options</h2>
                  <div className="space-y-4">
                    {suggestions.travelOptions
                      .filter((t) => allowedTravelModes.has(t.mode))
                      .map((t: TravelOption, i: number) => (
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
                          Est. {t.estimatedCost}
                        </span>
                        <p className="text-sm text-gray-500">{t.notes}</p>
                        <a
                          href={
                            t.mode === "Flight"
                              ? buildFlightLink(sourceCity || destinationCity, destinationCity)
                              : buildGroundTransportLink(t.mode, sourceCity || destinationCity, destinationCity)
                          }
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
                            Est. {r.priceRange}
                          </span>
                        </div>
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
                          Est. {e.estimatedCost}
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
