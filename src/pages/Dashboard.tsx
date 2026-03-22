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

  // Calculate stats
  const totalTrips = trips.length;
  const upcomingTrips = trips.filter(t => {
    const endDate = new Date(t.endDate);
    const today = new Date();
    return endDate >= today;
  }).length;
  const totalSpent = trips.reduce((sum, t) => sum + t.budget, 0);

  const displayName = userName || currentUser?.email?.split("@")[0] || "Traveler";

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-yellow-50">
      {/* Navigation Bar */}
      <nav className="bg-white/80 backdrop-blur-md border-b border-gray-100 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-2">
              <span className="text-2xl">✈️</span>
              <span className="font-bold text-xl text-blue-900">AI Travel Planner</span>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => navigate("/")}
                className="text-sm text-gray-600 hover:text-blue-900 transition px-3 py-2 rounded-lg hover:bg-gray-100"
              >
                Home
              </button>
              <button
                onClick={() => navigate("/create-trip")}
                className="bg-blue-900 text-white text-sm font-medium px-4 py-2 rounded-lg hover:bg-blue-800 transition shadow-md"
              >
                + New Trip
              </button>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Welcome Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="bg-gradient-to-r from-blue-900 to-blue-800 rounded-3xl p-8 text-white shadow-xl">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.1 }}
                >
                  <h1 className="text-3xl md:text-4xl font-bold mb-2">
                    Welcome back, {displayName}! 👋
                  </h1>
                  <p className="text-blue-100 text-lg">
                    Ready to plan your next adventure?
                  </p>
                </motion.div>
              </div>
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => navigate("/create-trip")}
                className="bg-white text-blue-900 px-6 py-3 rounded-xl font-semibold shadow-lg hover:shadow-xl transition flex items-center gap-2"
              >
                <span>✨</span>
                Plan New Trip
              </motion.button>
            </div>
          </div>
        </motion.div>

        {/* Stats Cards */}
        {trips.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8"
          >
            <div className="bg-white rounded-2xl p-6 shadow-md border border-gray-100">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center text-2xl">
                  🌍
                </div>
                <div>
                  <p className="text-gray-500 text-sm">Total Trips</p>
                  <p className="text-2xl font-bold text-gray-800">{totalTrips}</p>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-2xl p-6 shadow-md border border-gray-100">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center text-2xl">
                  📅
                </div>
                <div>
                  <p className="text-gray-500 text-sm">Upcoming</p>
                  <p className="text-2xl font-bold text-gray-800">{upcomingTrips}</p>
                </div>
              </div>
            </div>
          </motion.div>
        )}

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
                  <p>💰 ₹{trip.budget.toLocaleString()}</p>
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
