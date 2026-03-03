/**
 * Trip Weather Page — Live Travel Insights
 *
 * Displays day-wise weather forecast, real-time traffic embed,
 * and restaurant crowd levels for the trip destination.
 * Route: /trip/:tripId/weather
 */

import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
import { motion } from "framer-motion";
import { db } from "../services/firebase";
import { useAuth } from "../context/AuthContext";

// ─── Types ──────────────────────────────────────────────────────────

interface FirestoreTrip {
  userId: string;
  destination: string;
  startDate: string;
  endDate: string;
  budget: number;
  style: string;
  days: number;
}

interface WeatherDay {
  day: number;
  date: string;
  icon: string;
  temp: number;
  condition: string;
  humidity: number;
  wind: number;
}

type TrafficLevel = "Low" | "Moderate" | "Heavy";

interface Restaurant {
  name: string;
  cuisine: string;
  crowd: "Low" | "Moderate" | "Busy";
  occupancy: number;
}

// ─── Floating emojis config ─────────────────────────────────────────

const FLOATING_EMOJIS = [
  { emoji: "☀️", top: "6%", left: "4%", delay: 0 },
  { emoji: "✈️", top: "12%", right: "6%", delay: 0.6 },
  { emoji: "🌴", top: "60%", left: "2%", delay: 1.2 },
  { emoji: "🌤️", top: "70%", right: "5%", delay: 1.8 },
];

// ─── Weather icon map ───────────────────────────────────────────────

const WEATHER_ICONS: Record<string, string> = {
  Sunny: "☀️",
  "Partly Cloudy": "⛅",
  Cloudy: "☁️",
  Rainy: "🌧️",
  Stormy: "⛈️",
  Windy: "💨",
  Snowy: "🌨️",
  Clear: "🌙",
};

const CONDITIONS = ["Sunny", "Partly Cloudy", "Cloudy", "Rainy", "Windy", "Clear"];

// ─── Mock weather generator ─────────────────────────────────────────

const generateMockWeather = (
  destination: string,
  startDate: string,
  days: number
): WeatherDay[] => {
  // Use destination length as a seed for deterministic-ish results
  const seed = destination.length;
  const start = new Date(startDate);

  return Array.from({ length: days }, (_, i) => {
    const date = new Date(start);
    date.setDate(date.getDate() + i);
    const conditionIdx = (seed + i * 3) % CONDITIONS.length;
    const condition = CONDITIONS[conditionIdx];

    return {
      day: i + 1,
      date: date.toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
      }),
      icon: WEATHER_ICONS[condition] || "☀️",
      temp: Math.round(20 + ((seed + i * 7) % 18)),
      condition,
      humidity: 40 + ((seed + i * 5) % 45),
      wind: 5 + ((seed + i * 3) % 25),
    };
  });
};

// ─── Mock restaurant data ───────────────────────────────────────────

const generateMockRestaurants = (destination: string): Restaurant[] => {
  const crowds: Restaurant["crowd"][] = ["Low", "Moderate", "Busy"];
  return [
    {
      name: `${destination} Local Kitchen`,
      cuisine: "Traditional",
      crowd: crowds[destination.length % 3],
      occupancy: 25 + (destination.length * 7) % 60,
    },
    {
      name: `Café ${destination}`,
      cuisine: "Café / Brunch",
      crowd: crowds[(destination.length + 1) % 3],
      occupancy: 30 + (destination.length * 11) % 55,
    },
    {
      name: `The ${destination} Grill`,
      cuisine: "BBQ & Grill",
      crowd: crowds[(destination.length + 2) % 3],
      occupancy: 20 + (destination.length * 13) % 65,
    },
    {
      name: `Street Food Market`,
      cuisine: "Street Food",
      crowd: crowds[(destination.length * 2) % 3],
      occupancy: 40 + (destination.length * 9) % 50,
    },
  ];
};

// ─── Animation variants ─────────────────────────────────────────────

const sectionVariants = {
  hidden: { opacity: 0, y: 30 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
};

const cardSlide = {
  hidden: { opacity: 0, x: 40 },
  visible: (i: number) => ({
    opacity: 1,
    x: 0,
    transition: { duration: 0.4, delay: i * 0.1 },
  }),
};

const staggerContainer = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.1 } },
};

const staggerItem = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4 } },
};

// ─── Helpers ────────────────────────────────────────────────────────

const crowdColor = (level: string) => {
  if (level === "Low") return "bg-green-500";
  if (level === "Moderate") return "bg-yellow-500";
  return "bg-red-500";
};

const crowdBadge = (level: string) => {
  if (level === "Low") return { bg: "bg-green-100", text: "text-green-700", dot: "🟢" };
  if (level === "Moderate") return { bg: "bg-yellow-100", text: "text-yellow-700", dot: "🟡" };
  return { bg: "bg-red-100", text: "text-red-600", dot: "🔴" };
};

const trafficInfo = (level: TrafficLevel) => {
  if (level === "Low") return { dot: "🟢", color: "text-green-600", pulse: "bg-green-500" };
  if (level === "Moderate") return { dot: "🟡", color: "text-yellow-600", pulse: "bg-yellow-500" };
  return { dot: "🔴", color: "text-red-600", pulse: "bg-red-500" };
};

// ─── Component ──────────────────────────────────────────────────────

const TripWeather = () => {
  const { tripId } = useParams<{ tripId: string }>();
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  const [destination, setDestination] = useState("");
  const [weather, setWeather] = useState<WeatherDay[]>([]);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [trafficLevel, setTrafficLevel] = useState<TrafficLevel>("Low");
  const [loading, setLoading] = useState(true);
  const [weatherLoading, setWeatherLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch trip data
  useEffect(() => {
    const loadTrip = async () => {
      if (!tripId || !currentUser) {
        setError(!tripId ? "No trip ID." : "You must be logged in.");
        setLoading(false);
        return;
      }

      try {
        const snap = await getDoc(doc(db, "trips", tripId));
        if (!snap.exists()) {
          setError("Trip not found 🧳");
          setLoading(false);
          return;
        }

        const data = snap.data() as FirestoreTrip;
        if (data.userId !== currentUser.uid) {
          setError("Unauthorized.");
          setLoading(false);
          return;
        }

        setDestination(data.destination);
        setLoading(false);

        // Simulate weather fetch delay
        setWeatherLoading(true);
        await new Promise((r) => setTimeout(r, 1500));
        const weatherData = generateMockWeather(
          data.destination,
          data.startDate,
          data.days
        );
        setWeather(weatherData);
        setWeatherLoading(false);

        // Generate restaurant data
        setRestaurants(generateMockRestaurants(data.destination));
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Failed to load trip.");
        setLoading(false);
        setWeatherLoading(false);
      }
    };

    loadTrip();
  }, [tripId, currentUser]);

  // Simulate traffic updates every 30s
  const cycleTraffic = useCallback(() => {
    const levels: TrafficLevel[] = ["Low", "Moderate", "Heavy"];
    setTrafficLevel((prev) => {
      const idx = levels.indexOf(prev);
      return levels[(idx + 1) % levels.length];
    });
  }, []);

  useEffect(() => {
    const interval = setInterval(cycleTraffic, 30000);
    return () => clearInterval(interval);
  }, [cycleTraffic]);

  // ── Loading ─────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-yellow-100 to-white">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-blue-900 border-t-transparent" />
      </div>
    );
  }

  // ── Error ───────────────────────────────────────────────────────

  if (error) {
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

  const tInfo = trafficInfo(trafficLevel);
  const mapQuery = encodeURIComponent(destination);

  // ── Render ──────────────────────────────────────────────────────

  return (
    <div className="relative min-h-screen bg-gradient-to-b from-yellow-100 to-white p-6 md:p-8 overflow-hidden">

      {/* ── Floating Background Emojis ─────────────────────────── */}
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

      {/* Rotating sun in top-right corner */}
      <motion.span
        className="pointer-events-none absolute top-8 right-10 text-6xl opacity-[0.08] select-none"
        animate={{ rotate: 360 }}
        transition={{ repeat: Infinity, duration: 20, ease: "linear" }}
      >
        ☀️
      </motion.span>

      <div className="relative z-10 mx-auto max-w-6xl">

        {/* ── Back Button ──────────────────────────────────────── */}
        <button
          onClick={() => navigate(`/trip/${tripId}`)}
          className="mb-6 rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200 transition"
        >
          ← Back to Trip
        </button>

        {/* ── Header ───────────────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mb-10"
        >
          <h1 className="text-4xl font-bold text-gray-800 mb-2">
            🌤️ Live Travel Insights
          </h1>
          <p className="text-gray-500">
            Weather, traffic &amp; crowd vibes for <span className="font-semibold text-gray-700">{destination}</span> ✨
          </p>
        </motion.div>

        {/* ══════════════════════════════════════════════════════ */}
        {/* SECTION 1 — WEATHER FORECAST                         */}
        {/* ══════════════════════════════════════════════════════ */}
        <motion.section
          variants={sectionVariants}
          initial="hidden"
          animate="visible"
          className="mb-10"
        >
          <h2 className="text-2xl font-bold text-gray-800 mb-1">📅 Day-wise Forecast</h2>
          <p className="text-sm text-gray-500 mb-6">Scroll → to see all days</p>

          {weatherLoading ? (
            <div className="flex gap-6 overflow-x-auto pb-4">
              {[1, 2, 3, 4, 5].map((n) => (
                <div
                  key={n}
                  className="min-w-[220px] flex-shrink-0 rounded-2xl bg-white p-6 shadow-md animate-pulse"
                >
                  <div className="h-4 w-16 bg-gray-200 rounded mb-3" />
                  <div className="h-3 w-24 bg-gray-200 rounded mb-4" />
                  <div className="h-12 w-12 bg-gray-200 rounded-full mx-auto mb-4" />
                  <div className="space-y-2">
                    <div className="h-3 w-full bg-gray-200 rounded" />
                    <div className="h-3 w-3/4 bg-gray-200 rounded" />
                    <div className="h-3 w-1/2 bg-gray-200 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : weather.length === 0 ? (
            <div className="bg-white rounded-2xl shadow-md p-8 text-center">
              <p className="text-gray-500">Weather unavailable right now 🌧️</p>
            </div>
          ) : (
            <div className="flex gap-6 overflow-x-auto pb-4">
              {weather.map((w, i) => (
                <motion.div
                  key={w.day}
                  custom={i}
                  variants={cardSlide}
                  initial="hidden"
                  animate="visible"
                  className="min-w-[220px] flex-shrink-0 rounded-2xl bg-white p-6 shadow-md hover:scale-105 hover:shadow-lg transition-all duration-300 cursor-default"
                >
                  <p className="text-sm font-bold text-blue-900 mb-0.5">Day {w.day}</p>
                  <p className="text-xs text-gray-400 mb-3">{w.date}</p>
                  <div className="text-center mb-3">
                    <span className="text-5xl">{w.icon}</span>
                  </div>
                  <p className="text-2xl font-bold text-gray-800 text-center mb-1">{w.temp}°C</p>
                  <p className="text-sm text-gray-600 text-center mb-3">{w.condition}</p>
                  <div className="space-y-1 text-xs text-gray-500">
                    <p>💧 Humidity: {w.humidity}%</p>
                    <p>💨 Wind: {w.wind} km/h</p>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </motion.section>

        {/* ══════════════════════════════════════════════════════ */}
        {/* SECTION 2 — REAL-TIME TRAFFIC                        */}
        {/* ══════════════════════════════════════════════════════ */}
        <motion.section
          variants={sectionVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          className="bg-white rounded-2xl shadow-lg p-8 mb-10"
        >
          <div className="flex items-center gap-3 mb-6">
            <h2 className="text-2xl font-bold text-gray-800">🚦 Live Traffic</h2>
            <span className="relative flex h-3 w-3">
              <span className={`absolute inline-flex h-full w-full animate-ping rounded-full ${tInfo.pulse} opacity-75`} />
              <span className={`relative inline-flex h-3 w-3 rounded-full ${tInfo.pulse}`} />
            </span>
          </div>

          {/* Embedded map */}
          <div className="w-full h-[350px] rounded-xl overflow-hidden mb-6 bg-gray-100">
            <iframe
              title="Traffic Map"
              width="100%"
              height="100%"
              style={{ border: 0 }}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              src={`https://www.google.com/maps/embed/v1/place?key=AIzaSyBFw0Qbyq9zTFTd-tUY6dZWTgaQzuU17R8&q=${mapQuery}&zoom=12`}
              allowFullScreen
            />
          </div>

          {/* Traffic status */}
          <motion.div
            key={trafficLevel}
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 300, damping: 20 }}
            className="flex items-center justify-center gap-3"
          >
            <span className="text-2xl">{tInfo.dot}</span>
            <p className={`text-lg font-semibold ${tInfo.color}`}>
              Traffic: {trafficLevel}
            </p>
            <span className="text-xs text-gray-400">(updates every 30s)</span>
          </motion.div>
        </motion.section>

        {/* ══════════════════════════════════════════════════════ */}
        {/* SECTION 3 — RESTAURANT CROWD LEVEL                   */}
        {/* ══════════════════════════════════════════════════════ */}
        <motion.section
          variants={sectionVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          className="bg-white rounded-2xl shadow-lg p-8 mb-10"
        >
          <h2 className="text-2xl font-bold text-gray-800 mb-6">🍽️ Restaurant Crowd Level</h2>

          <motion.div
            variants={staggerContainer}
            initial="hidden"
            animate="visible"
            className="grid gap-4 sm:grid-cols-2"
          >
            {restaurants.map((r) => {
              const badge = crowdBadge(r.crowd);
              return (
                <motion.div
                  key={r.name}
                  variants={staggerItem}
                  className="rounded-xl border border-gray-100 bg-gray-50 p-5 hover:shadow-md hover:-translate-y-1 transition-all duration-300"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xl">🍴</span>
                      <h3 className="font-semibold text-gray-800">{r.name}</h3>
                    </div>
                    <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${badge.bg} ${badge.text}`}>
                      {badge.dot} {r.crowd}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mb-3">{r.cuisine}</p>

                  {/* Occupancy bar */}
                  <div className="h-2 w-full rounded-full bg-gray-200 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${r.occupancy}%` }}
                      transition={{ duration: 1, ease: "easeOut" }}
                      className={`h-full rounded-full ${crowdColor(r.crowd)}`}
                    />
                  </div>
                  <p className="text-xs text-gray-400 mt-1 text-right">{r.occupancy}% occupancy</p>
                </motion.div>
              );
            })}
          </motion.div>
        </motion.section>

      </div>
    </div>
  );
};

export default TripWeather;
