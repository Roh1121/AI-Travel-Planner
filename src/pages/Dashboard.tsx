/**
 * Dashboard Page
 *
 * Fetches user name from Firestore for personalized greeting,
 * displays trips in styled cards with empty state.
 * Logout navigates to "/" (not /login).
 */

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
import { motion } from "framer-motion";
import { db } from "../services/firebase";
import { useAuth } from "../context/AuthContext";
import { getUserTrips } from "../services/tripService";
import type { TripWithId } from "../types/firestore";

const Dashboard = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  const [userName, setUserName] = useState<string>("");
  const [trips, setTrips] = useState<TripWithId[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch user name + trips
  useEffect(() => {
    const loadData = async () => {
      if (!currentUser) return;

      try {
        // Fetch user profile for name
        const userSnap = await getDoc(doc(db, "users", currentUser.uid));
        if (userSnap.exists()) {
          const data = userSnap.data();
          setUserName((data.name as string) || "");
        }

        // Fetch trips
        const data = await getUserTrips(currentUser.uid);
        setTrips(data);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Failed to load trips.");
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [currentUser]);

  const displayName = userName || currentUser?.email?.split("@")[0] || "Traveler";

  return (
    <div className="min-h-screen bg-gradient-to-b from-yellow-100 to-white p-6 md:p-10">
      <div className="mx-auto max-w-6xl">

        {/* ── Back to Home ─────────────────────────────────────── */}
        <button
          onClick={() => navigate("/")}
          className="mb-6 text-sm text-gray-600 hover:text-black transition"
        >
          ← Back to Home
        </button>

        {/* ── Header ────────────────────────────────────────────── */}
        <div className="flex flex-wrap items-start justify-between gap-4 mb-10">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5 }}
          >
            <h1 className="text-3xl font-bold text-gray-800">
              Hi {displayName}{" "}
              <motion.span
                className="inline-block"
                animate={{ rotate: [0, 20, -10, 20, 0] }}
                transition={{ duration: 1.5, repeat: Infinity, repeatDelay: 3 }}
              >
                👋
              </motion.span>
            </h1>
            <p className="mt-1 text-gray-500">Ready to plan your next adventure?</p>
          </motion.div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate("/create-trip")}
              className="rounded-xl bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white shadow-md hover:bg-blue-800 hover:scale-105 transition-all"
            >
              + New Trip
            </button>
          </div>
        </div>

        {/* ── Content ───────────────────────────────────────────── */}
        {loading ? (
          <div className="flex items-center justify-center py-32">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-blue-900 border-t-transparent" />
          </div>
        ) : error ? (
          <div className="bg-white shadow-xl rounded-2xl p-10 text-center">
            <h2 className="text-xl font-bold text-gray-800 mb-2">Something went wrong</h2>
            <p className="text-gray-500">{error}</p>
          </div>
        ) : trips.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="bg-white shadow-xl rounded-2xl p-16 text-center"
          >
            <span className="text-6xl mb-4 block">🌍</span>
            <h2 className="text-2xl font-bold text-gray-800 mb-2">No adventures yet!</h2>
            <p className="text-gray-500 mb-6">Start planning your dream trip today.</p>
            <button
              onClick={() => navigate("/create-trip")}
              className="rounded-xl bg-blue-900 px-8 py-3 text-sm font-semibold text-white shadow-lg hover:bg-blue-800 hover:scale-105 transition-all"
            >
              ✨ Create Your First Trip
            </button>
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4 }}
            className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
          >
            {trips.map((trip, i) => (
              <motion.div
                key={trip.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: i * 0.08 }}
                onClick={() => navigate(`/trip/${trip.id}`)}
                className="cursor-pointer bg-white rounded-2xl shadow-md p-6 hover:shadow-xl hover:scale-105 transition-all duration-300"
              >
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-lg font-bold text-gray-800">{trip.destination}</h3>
                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                    trip.status === "completed"
                      ? "bg-green-100 text-green-700"
                      : trip.status === "cancelled"
                        ? "bg-red-100 text-red-600"
                        : "bg-blue-100 text-blue-700"
                  }`}>
                    {trip.status}
                  </span>
                </div>
                <div className="space-y-1 text-sm text-gray-500">
                  <p>📅 {trip.startDate} → {trip.endDate}</p>
                  <p>💰 ${trip.budget.toLocaleString()}</p>
                </div>
                <button
                  className="mt-4 w-full rounded-lg bg-blue-50 py-2 text-sm font-semibold text-blue-900 hover:bg-blue-100 transition"
                >
                  View Details →
                </button>
              </motion.div>
            ))}
          </motion.div>
        )}

      </div>
    </div>
  );
};

export default Dashboard;
