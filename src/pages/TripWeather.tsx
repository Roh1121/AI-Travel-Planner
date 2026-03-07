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

interface CurrentWeather {
  available: boolean;
  message?: string;
  temperature?: number;
  description?: string;
  humidity?: number;
  windSpeed?: number;
}

interface ForecastResponse {
  available: boolean;
  message?: string;
  days: Array<{
    day: number;
    date: string;
    temp: number;
    condition: string;
    humidity?: number | null;
    wind?: number | null;
  }>;
}

type TrafficLevel = "Low" | "Moderate" | "Heavy";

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

const formatForecastDate = (isoDate: string): string => {
  try {
    const d = new Date(`${isoDate}T00:00:00`);
    if (Number.isNaN(d.getTime())) return isoDate;
    return d.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  } catch {
    return isoDate;
  }
};

const normalizeCondition = (raw: string): string => {
  const v = (raw || "").toLowerCase();
  if (v.includes("clear")) return "Sunny";
  if (v.includes("rain") || v.includes("drizzle")) return "Rainy";
  if (v.includes("storm") || v.includes("thunder")) return "Stormy";
  if (v.includes("snow")) return "Snowy";
  if (v.includes("wind")) return "Windy";
  if (v.includes("cloud")) return "Cloudy";
  return "Partly Cloudy";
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

// ─── Helpers ────────────────────────────────────────────────────────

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
  const [currentWeather, setCurrentWeather] = useState<CurrentWeather | null>(null);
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

        setWeatherLoading(true);
        setCurrentWeather(null);
        try {
          const url = new URL("http://127.0.0.1:8000/weather");
          url.searchParams.set("city", data.destination);
          const resp = await fetch(url.toString());
          const payload = (await resp.json()) as CurrentWeather;
          if (payload && payload.available) {
            setCurrentWeather(payload);
          } else {
            setCurrentWeather({
              available: false,
              message: payload?.message || "Weather data currently unavailable",
            });
          }
        } catch {
          setCurrentWeather({ available: false, message: "Weather data currently unavailable" });
        }

        try {
          const url = new URL("http://127.0.0.1:8000/forecast");
          url.searchParams.set("city", data.destination);
          const resp = await fetch(url.toString());
          const payload = (await resp.json()) as ForecastResponse;

          if (payload?.available && Array.isArray(payload.days) && payload.days.length > 0) {
            const mapped: WeatherDay[] = payload.days.map((d) => {
              const condition = normalizeCondition(d.condition);
              return {
                day: d.day,
                date: formatForecastDate(d.date),
                icon: WEATHER_ICONS[condition] || "☀️",
                temp: Math.round(d.temp),
                condition,
                humidity: Math.round((d.humidity ?? 0) as number),
                wind: Math.round((d.wind ?? 0) as number),
              };
            });
            setWeather(mapped);
          } else {
            setWeather([]);
          }
        } catch {
          setWeather([]);
        }

        setWeatherLoading(false);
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

        <motion.section
          variants={sectionVariants}
          initial="hidden"
          animate="visible"
          className="mb-10"
        >
          <h2 className="text-2xl font-bold text-gray-800 mb-4">🌡️ Current Weather</h2>

          {weatherLoading ? (
            <div className="bg-white rounded-2xl shadow-md p-8 text-center animate-pulse">
              <div className="h-4 w-40 bg-gray-200 rounded mx-auto mb-3" />
              <div className="h-3 w-56 bg-gray-200 rounded mx-auto" />
            </div>
          ) : currentWeather?.available ? (
            <div className="bg-white rounded-2xl shadow-md p-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-sm text-gray-500">{destination}</p>
                  <p className="text-3xl font-bold text-gray-800">{Math.round(currentWeather.temperature ?? 0)}°C</p>
                  <p className="text-sm text-gray-600 capitalize">{currentWeather.description}</p>
                </div>
                <div className="text-sm text-gray-600 space-y-1">
                  <p>💧 Humidity: {currentWeather.humidity}%</p>
                  <p>💨 Wind: {currentWeather.windSpeed} m/s</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-2xl shadow-md p-8 text-center">
              <p className="text-gray-500">{currentWeather?.message || "Weather data currently unavailable"}</p>
            </div>
          )}
        </motion.section>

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

      </div>
    </div>
  );
};

export default TripWeather;
