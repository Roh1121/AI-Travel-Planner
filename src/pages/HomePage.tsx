/**
 * Home Page (Public Marketing Landing)
 *
 * Uses onAuthStateChanged for real-time auth state.
 * Sections: Hero, Trust Strip, Features, Explore, Reviews, Footer.
 */

import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../services/firebase";
import { motion } from "framer-motion";
import landmarksImage from "../assets/landmarks.png";

// ─── Types ──────────────────────────────────────────────────────────

interface UserProfile {
  name: string;
  email: string;
}

// ─── Data ───────────────────────────────────────────────────────────

const FEATURES = [
  {
    icon: "🤖",
    title: "AI-Powered Itinerary",
    desc: "Get a personalised day-by-day plan generated in seconds by our intelligent travel engine.",
  },
  {
    icon: "🌤️",
    title: "Live Weather & Traffic",
    desc: "Real-time weather forecasts and traffic insights so you're always prepared.",
  },
  {
    icon: "💬",
    title: "AI Travel Assistant",
    desc: "Chat with our Gemini-powered assistant for instant travel tips, destination guides, and recommendations.",
  },
];

const DESTINATIONS = [
  { name: "Paris", img: "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=600&q=80" },
  { name: "Bali", img: "https://images.unsplash.com/photo-1537996194471-e657df975ab4?w=600&q=80" },
  { name: "Dubai", img: "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=600&q=80" },
  { name: "Switzerland", img: "https://images.unsplash.com/photo-1530122037265-a5f1f91d3b99?w=600&q=80" },
  { name: "New York", img: "https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=600&q=80" },
  { name: "Tokyo", img: "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=600&q=80" },
];

const REVIEWS = [
  { name: "Nagendra Krishna Sai", text: "Planned my entire Bali trip in under 5 minutes. The AI nailed every detail!" },
  { name: "Sushanth Kotamarti", text: "Weather insights saved us from a rainy day in Paris — rerouted to museums instead." },
  { name: "Rohan Kolachala", text: "The booking suggestions were spot-on. Best restaurants I've ever tried in Tokyo." },
  { name: "Elon Musk", text: "My wife and I used it for our anniversary trip to Switzerland. Absolutely magical." },
  { name: "Stephen Mame", text: "So much better than planning manually. The itinerary felt like a local made it." },
  { name: "G Gale Bob", text: "Used it for a group trip to Dubai. Everyone was impressed by how smooth it went." },
];

// ─── Animation helpers ──────────────────────────────────────────────

const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
};

const staggerContainer = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.12 } },
};

const staggerItem = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4 } },
};

// ─── Component ──────────────────────────────────────────────────────

const HomePage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);

      if (currentUser) {
        try {
          const docSnap = await getDoc(doc(db, "users", currentUser.uid));
          if (docSnap.exists()) {
            const data = docSnap.data();
            setProfile({
              name: (data.name as string) || "",
              email: (data.email as string) || currentUser.email || "",
            });
          }
        } catch {
          setProfile(null);
        }
      } else {
        setProfile(null);
      }
    });

    return () => unsubscribe();
  }, []);

  const isLoggedIn = !!user;

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await signOut(auth);
      navigate("/");
    } catch {
      setLoggingOut(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-b from-yellow-50 to-white">

      {/* ══════════════════════════════════════════════════════════ */}
      {/* NAVBAR                                                    */}
      {/* ══════════════════════════════════════════════════════════ */}
      <nav className="flex items-center justify-between px-10 py-4 bg-white shadow-sm">
        <div
          className="text-xl font-bold text-blue-900 cursor-pointer select-none"
          onClick={() => navigate("/")}
        >
          AI Travel Planner
        </div>

        <div className="flex items-center gap-3">
          {isLoggedIn ? (
            <>
              <button
                onClick={() => navigate("/dashboard")}
                className="rounded-lg px-5 py-2 text-sm font-medium text-blue-900 hover:bg-gray-100 transition"
              >
                Dashboard
              </button>
              <button
                onClick={() => navigate("/create-trip")}
                className="rounded-lg bg-blue-900 px-5 py-2 text-sm font-medium text-white hover:bg-blue-800 transition"
              >
                Create Trip
              </button>
              <button
                onClick={handleLogout}
                disabled={loggingOut}
                className="rounded-lg border border-red-200 px-5 py-2 text-sm font-medium text-red-600 hover:bg-red-50 transition disabled:opacity-50"
              >
                {loggingOut ? "..." : "Logout"}
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => navigate("/login")}
                className="rounded-lg px-5 py-2 text-sm font-medium text-blue-900 hover:bg-gray-100 transition"
              >
                Login
              </button>
              <button
                onClick={() => navigate("/signup")}
                className="rounded-lg bg-blue-900 px-5 py-2 text-sm font-medium text-white hover:bg-blue-800 transition"
              >
                Sign Up
              </button>
            </>
          )}
        </div>
      </nav>

      {/* ══════════════════════════════════════════════════════════ */}
      {/* HERO                                                      */}
      {/* ══════════════════════════════════════════════════════════ */}
      <section className="relative flex flex-col items-center justify-center min-h-screen overflow-hidden">
        {/* Background Image */}
        <div 
          className="absolute inset-0 bg-cover bg-center bg-no-repeat"
          style={{ 
            backgroundImage: "url('https://images.unsplash.com/photo-1540541338287-41700207dee6?w=1920&q=80')",
          }}
        />
        {/* Overlay */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/30 to-black/60" />

        <div className="relative z-10 max-w-4xl flex flex-col items-center text-center px-6 py-20">
          {isLoggedIn ? (
            <>
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8 }}
              >
                <h1 className="text-5xl md:text-7xl font-bold leading-tight text-white mb-4">
                  Welcome back, {profile?.name || "Explorer"}! 👋
                </h1>
                <p className="mt-4 max-w-xl text-xl text-white/90 mx-auto">
                  Where are we going next?
                </p>
              </motion.div>
            </>
          ) : (
            <>
              <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8 }}
              >
                <h1 className="text-5xl md:text-7xl font-bold leading-tight text-white mb-4">
                  Discover Your Next
                  <span className="block text-yellow-300">Adventure</span>
                </h1>
                <p className="mt-4 max-w-2xl text-xl text-white/90 mx-auto">
                  Build personalized itineraries with AI-powered recommendations in seconds
                </p>
              </motion.div>
            </>
          )}
          
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => navigate("/create-trip")}
            className="mt-10 rounded-full bg-yellow-400 text-blue-900 px-10 py-4 text-lg font-bold shadow-xl hover:bg-yellow-300 hover:shadow-2xl transition-all"
          >
            Plan Your Journey 🚀
          </motion.button>

          {/* Stats */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5, duration: 0.8 }}
            className="flex gap-12 mt-16 text-white"
          >
            <div className="text-center">
              <p className="text-3xl font-bold">150+</p>
              <p className="text-sm text-white/80">Destinations</p>
            </div>
            <div className="text-center">
              <p className="text-3xl font-bold">50K+</p>
              <p className="text-sm text-white/80">Happy Travelers</p>
            </div>
            <div className="text-center">
              <p className="text-3xl font-bold">4.8★</p>
              <p className="text-sm text-white/80">Rating</p>
            </div>
          </motion.div>
        </div>

        {/* Scroll indicator */}
        <motion.div 
          animate={{ y: [0, 10, 0] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="absolute bottom-8 text-white/80 text-sm flex flex-col items-center gap-2"
        >
          <span>Scroll to explore</span>
          <span className="text-2xl">↓</span>
        </motion.div>
      </section>

      {/* ── Trust Strip ────────────────────────────────────────── */}
      {/* Blue strip removed */}

      {/* ══════════════════════════════════════════════════════════ */}
      {/* SECTION A — FEATURES                                      */}
      {/* ══════════════════════════════════════════════════════════ */}
      <motion.section
        variants={fadeUp}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.2 }}
        className="mx-auto max-w-6xl px-6 py-24"
      >
        <h2 className="text-3xl font-bold text-center text-gray-800 mb-12">
          ✨ Why Choose Our AI Travel Planner?
        </h2>
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          className="grid gap-8 md:grid-cols-3"
        >
          {FEATURES.map((f) => (
            <motion.div
              key={f.title}
              variants={staggerItem}
              className="bg-white rounded-2xl shadow-md p-8 text-center hover:shadow-xl hover:scale-105 transition-all duration-300"
            >
              <span className="text-5xl mb-4 block">{f.icon}</span>
              <h3 className="text-lg font-bold text-gray-800 mb-2">{f.title}</h3>
              <p className="text-sm text-gray-500 leading-relaxed">{f.desc}</p>
            </motion.div>
          ))}
        </motion.div>
      </motion.section>

      {/* ══════════════════════════════════════════════════════════ */}
      {/* SECTION B — EXPLORE DESTINATIONS                          */}
      {/* ══════════════════════════════════════════════════════════ */}
      <motion.section
        variants={fadeUp}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.2 }}
        className="mx-auto max-w-6xl px-6 pb-16"
      >
        <h2 className="text-3xl font-bold text-center text-gray-800 mb-12">
          🌍 Explore Popular Destinations
        </h2>
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          className="grid gap-8 grid-cols-1 md:grid-cols-3"
        >
          {DESTINATIONS.map((d) => (
            <motion.div
              key={d.name}
              variants={staggerItem}
              className="relative rounded-2xl overflow-hidden shadow-lg hover:scale-105 transition-all duration-300 cursor-pointer group"
              onClick={() => navigate("/create-trip")}
            >
              <img
                src={d.img}
                alt={d.name}
                className="h-64 w-full object-cover group-hover:scale-110 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
              <p className="absolute bottom-4 left-5 text-xl font-bold text-white">{d.name}</p>
            </motion.div>
          ))}
        </motion.div>
      </motion.section>

      {/* ══════════════════════════════════════════════════════════ */}
      {/* SECTION C — REVIEWS                                       */}
      {/* ══════════════════════════════════════════════════════════ */}
      <motion.section
        variants={fadeUp}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.2 }}
        className="mx-auto max-w-6xl px-6 pb-16"
      >
        <h2 className="text-3xl font-bold text-center text-gray-800 mb-12">
          💬 What Travelers Say
        </h2>
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          className="grid gap-6 md:grid-cols-3"
        >
          {REVIEWS.map((r) => (
            <motion.div
              key={r.name}
              variants={staggerItem}
              className="bg-white rounded-xl shadow-md p-6 hover:shadow-lg transition"
            >
              <p className="text-yellow-500 text-sm mb-2">⭐ ⭐ ⭐ ⭐ ⭐</p>
              <p className="text-sm text-gray-600 italic mb-3">"{r.text}"</p>
              <p className="text-sm font-bold text-gray-800">— {r.name}</p>
            </motion.div>
          ))}
        </motion.div>
      </motion.section>

      {/* ══════════════════════════════════════════════════════════ */}
      {/* SECTION D — FOOTER                                        */}
      {/* ══════════════════════════════════════════════════════════ */}
      <footer className="bg-slate-900 text-white">
        {/* Main Footer */}
        <div className="mx-auto max-w-7xl px-6 py-16">
          <div className="grid gap-12 md:grid-cols-4">
            {/* Column 1 — Brand */}
            <div className="md:col-span-1">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-10 h-10 bg-blue-500 rounded-lg flex items-center justify-center">
                  <span className="text-xl">✈️</span>
                </div>
                <div>
                  <h3 className="text-lg font-bold">AI Travel Planner</h3>
                </div>
              </div>
              <p className="text-sm text-slate-400 leading-relaxed mb-6">
                Your intelligent companion for seamless travel planning. Crafting extraordinary journeys with AI-powered personalization.
              </p>
            </div>

            {/* Column 2 — Quick Links */}
            <div>
              <h4 className="text-sm font-bold uppercase tracking-wider mb-4">Quick Links</h4>
              <ul className="space-y-3 text-sm text-slate-400">
                <li><button onClick={() => navigate("/")} className="hover:text-white transition">Home</button></li>
                <li><button onClick={() => navigate("/dashboard")} className="hover:text-white transition">Dashboard</button></li>
                <li><button onClick={() => navigate("/create-trip")} className="hover:text-white transition">Create Trip</button></li>
                <li><button onClick={() => navigate("/trip-preview")} className="hover:text-white transition">Trip Preview</button></li>
              </ul>
            </div>

            {/* Column 3 — Support */}
            <div>
              <h4 className="text-sm font-bold uppercase tracking-wider mb-4">Support</h4>
              <ul className="space-y-3 text-sm text-slate-400">
                <li><a href="#" className="hover:text-white transition">Help Center</a></li>
                <li><a href="#" className="hover:text-white transition">Travel Guide</a></li>
                <li><a href="#" className="hover:text-white transition">Privacy Policy</a></li>
                <li><a href="#" className="hover:text-white transition">Terms of Service</a></li>
              </ul>
            </div>

            {/* Column 4 — Contact */}
            <div>
              <h4 className="text-sm font-bold uppercase tracking-wider mb-4">Contact Us</h4>
              <ul className="space-y-3 text-sm text-slate-400">
                <li className="flex items-start gap-2">
                  <span className="text-blue-400">📍</span>
                  <span>123 Travel Street<br/>Mumbai, India 400001</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="text-blue-400">📞</span>
                  <span>+91 9963899355</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="text-blue-400">✉️</span>
                  <span>support@aitravelplanner.com</span>
                </li>
              </ul>
              {/* 24/7 Badge */}
              <div className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 bg-green-500/20 text-green-400 rounded-full text-xs font-medium">
                <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
                24/7 Available
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="border-t border-slate-800">
          <div className="mx-auto max-w-7xl px-6 py-6 flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-sm text-slate-400">
              © 2026 AI Travel Planner. All rights reserved.
            </p>
            <div className="flex gap-6 text-sm text-slate-400">
              <a href="#" className="hover:text-white transition">Privacy</a>
              <a href="#" className="hover:text-white transition">Terms</a>
              <a href="#" className="hover:text-white transition">Cookies</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default HomePage;
