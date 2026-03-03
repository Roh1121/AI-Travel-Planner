/**
 * Home Page (Public Marketing Landing)
 *
 * Uses onAuthStateChanged for real-time auth state.
 * Sections: Hero, Trust Strip, Features, Explore, Reviews, Footer.
 */

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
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
    icon: "🍽️",
    title: "Smart Booking Suggestions",
    desc: "Curated hotels, restaurants, and experiences hand-picked for your style and budget.",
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
  { name: "Sarah M.", text: "Planned my entire Bali trip in under 5 minutes. The AI nailed every detail!" },
  { name: "James R.", text: "Weather insights saved us from a rainy day in Paris — rerouted to museums instead." },
  { name: "Priya K.", text: "The booking suggestions were spot-on. Best restaurants I've ever tried in Tokyo." },
  { name: "David L.", text: "My wife and I used it for our anniversary trip to Switzerland. Absolutely magical." },
  { name: "Aisha T.", text: "So much better than planning manually. The itinerary felt like a local made it." },
  { name: "Marco P.", text: "Used it for a group trip to Dubai. Everyone was impressed by how smooth it went." },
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

        <div className="hidden md:block">
          <input
            type="text"
            placeholder="Search destinations..."
            className="w-[400px] rounded-full bg-gray-100 px-6 py-2 text-sm text-gray-700 placeholder-gray-400 outline-none focus:ring-2 focus:ring-blue-200 transition"
          />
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
      <section className="relative flex flex-col items-center overflow-hidden bg-gradient-to-b from-yellow-100 to-white px-6">
        <div className="pointer-events-none absolute inset-0 bg-[url('https://upload.wikimedia.org/wikipedia/commons/thumb/e/ec/World_map_blank_without_borders.svg/1280px-World_map_blank_without_borders.svg.png')] bg-center bg-no-repeat bg-contain opacity-[0.04]" />

        <div className="relative z-10 max-w-3xl flex flex-col items-center text-center pt-24 pb-12">
          {isLoggedIn ? (
            <>
              <h1 className="text-5xl font-bold leading-tight text-gray-800 md:text-6xl">
                Hi {profile?.name || "Explorer"} 👋
              </h1>
              <p className="mt-4 max-w-xl text-lg text-gray-600">
                Where are we going next?
              </p>
            </>
          ) : (
            <>
              <h1 className="text-5xl font-bold leading-tight text-gray-800 md:text-6xl">
                Your Next Journey, Optimized
              </h1>
              <p className="mt-4 max-w-xl text-lg text-gray-600">
                Build a personalized itinerary with AI-powered recommendations for
                flights, hotels, restaurants, and experiences — in seconds.
              </p>
            </>
          )}
          <button
            onClick={() => navigate("/create-trip")}
            className="mt-8 rounded-xl bg-blue-900 px-8 py-3 text-lg font-semibold text-white shadow-lg hover:bg-blue-800 hover:shadow-xl transition-all"
          >
            Plan &amp; Book My Trip with AI
          </button>
        </div>

        <img
          src={landmarksImage}
          alt="World landmarks collage"
          className="relative z-0 w-full max-h-[280px] object-contain object-bottom pointer-events-none select-none"
        />
      </section>

      {/* ── Trust Strip ────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-center gap-12 bg-blue-900 px-6 py-4 text-sm font-medium text-white">
        <span>4.8+ Rated</span>
        <span>All Taxes &amp; Fees Included</span>
        <span>24/7 Support</span>
        <span>Secure Payments</span>
      </div>

      {/* ══════════════════════════════════════════════════════════ */}
      {/* SECTION A — FEATURES                                      */}
      {/* ══════════════════════════════════════════════════════════ */}
      <motion.section
        variants={fadeUp}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.2 }}
        className="mx-auto max-w-6xl px-6 py-16"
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
      <footer className="bg-white border-t mt-20 py-10">
        <div className="mx-auto max-w-6xl px-6 grid gap-10 md:grid-cols-3">
          {/* Column 1 — Brand */}
          <div>
            <h3 className="text-lg font-bold text-blue-900 mb-3">AI Travel Planner</h3>
            <p className="text-sm text-gray-500 leading-relaxed">
              Your intelligent companion for seamless travel planning. Powered by AI, designed for explorers.
            </p>
          </div>

          {/* Column 2 — Quick Links */}
          <div>
            <h4 className="text-sm font-bold text-gray-800 uppercase tracking-wide mb-3">Quick Links</h4>
            <ul className="space-y-2 text-sm text-gray-500">
              <li><button onClick={() => navigate("/")} className="hover:text-blue-900 transition">Home</button></li>
              <li><button onClick={() => navigate("/dashboard")} className="hover:text-blue-900 transition">Dashboard</button></li>
              <li><button onClick={() => navigate("/create-trip")} className="hover:text-blue-900 transition">Create Trip</button></li>
              <li><button onClick={() => navigate("/login")} className="hover:text-blue-900 transition">Login</button></li>
            </ul>
          </div>

          {/* Column 3 — Contact */}
          <div>
            <h4 className="text-sm font-bold text-gray-800 uppercase tracking-wide mb-3">Contact</h4>
            <ul className="space-y-2 text-sm text-gray-500">
              <li>✉️ support@aitravelplanner.com</li>
              <li>📞 +1 (555) 123-4567</li>
              <li>📸 @aitravelplanner</li>
              <li>🐦 @aitravelplan</li>
            </ul>
          </div>
        </div>

        <div className="mt-10 text-center text-xs text-gray-400">
          &copy; 2026 AI Travel Planner. All rights reserved.
        </div>
      </footer>
    </div>
  );
};

export default HomePage;
