/**
 * Create Trip Page
 *
 * Premium interactive trip creation form with destination autocomplete,
 * currency selector, travel style buttons, and loading animations.
 * Generates AI itinerary and navigates to /trip-preview.
 */

import { useState, useRef, useEffect, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "../context/AuthContext";
import type { GeneratedItinerary } from "../types/itinerary";

// ─── Types ───────────────────────────────────────────────────────────

interface FormState {
  startLocation: string;
  destination: string;
  startDate: string;
  endDate: string;
  budgetAmount: string;
  currency: Currency;
  travelStyle: string;
  days: string;
}

interface FormErrors {
  startLocation?: string;
  destination?: string;
  startDate?: string;
  endDate?: string;
  budgetAmount?: string;
  days?: string;
}

type Currency = "INR" | "USD" | "GBP";

interface DestinationOption {
  name: string;
  image: string;
}

interface StyleOption {
  value: string;
  label: string;
  emoji: string;
}

// ─── Constants ───────────────────────────────────────────────────────

const CURRENCIES: { value: Currency; symbol: string; label: string }[] = [
  { value: "INR", symbol: "\u20B9", label: "INR" },
  { value: "USD", symbol: "$", label: "USD" },
  { value: "GBP", symbol: "\u00A3", label: "GBP" },
];

const TRAVEL_STYLES: StyleOption[] = [
  { value: "Luxury", label: "Luxury", emoji: "\u2728" },
  { value: "Budget", label: "Budget", emoji: "\uD83D\uDCB0" },
  { value: "Adventure", label: "Adventure", emoji: "\uD83E\uDDD7" },
  { value: "Family", label: "Family", emoji: "\uD83D\uDC68\u200D\uD83D\uDC69\u200D\uD83D\uDC67" },
];

const MOCK_DESTINATIONS: DestinationOption[] = [
  { name: "Bali, Indonesia", image: "https://images.unsplash.com/photo-1537996194471-e657df975ab4?w=80&h=80&fit=crop" },
  { name: "Paris, France", image: "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=80&h=80&fit=crop" },
  { name: "Tokyo, Japan", image: "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=80&h=80&fit=crop" },
  { name: "New York, USA", image: "https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=80&h=80&fit=crop" },
  { name: "London, UK", image: "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=80&h=80&fit=crop" },
  { name: "Dubai, UAE", image: "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=80&h=80&fit=crop" },
  { name: "Rome, Italy", image: "https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=80&h=80&fit=crop" },
  { name: "Sydney, Australia", image: "https://images.unsplash.com/photo-1506973035872-a4ec16b8e8d9?w=80&h=80&fit=crop" },
  { name: "Bangkok, Thailand", image: "https://images.unsplash.com/photo-1508009603885-50cf7c579365?w=80&h=80&fit=crop" },
  { name: "Barcelona, Spain", image: "https://images.unsplash.com/photo-1583422409516-2895a77efded?w=80&h=80&fit=crop" },
];

const INITIAL_FORM: FormState = {
  startLocation: "",
  destination: "",
  startDate: "",
  endDate: "",
  budgetAmount: "",
  currency: "INR",
  travelStyle: "Luxury",
  days: "",
};

// ─── Component ───────────────────────────────────────────────────────

const CreateTrip = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const [loading, setLoading] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Autocomplete state
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [filteredDestinations, setFilteredDestinations] = useState<DestinationOption[]>([]);
  const suggestionRef = useRef<HTMLDivElement>(null);

  // Close suggestions on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (suggestionRef.current && !suggestionRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const updateField = (key: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const handleDestinationChange = (value: string) => {
    updateField("destination", value);
    if (value.trim().length > 0) {
      const filtered = MOCK_DESTINATIONS.filter((d) =>
        d.name.toLowerCase().includes(value.toLowerCase())
      );
      setFilteredDestinations(filtered);
      setShowSuggestions(filtered.length > 0);
    } else {
      setShowSuggestions(false);
    }
  };

  const selectDestination = (name: string) => {
    updateField("destination", name);
    setShowSuggestions(false);
  };

  const validate = (): boolean => {
    const next: FormErrors = {};

    if (!form.startLocation.trim()) next.startLocation = "Start location is required.";
    if (!form.destination.trim()) next.destination = "Destination is required.";
    if (!form.startDate) next.startDate = "Start date is required.";
    if (!form.endDate) next.endDate = "End date is required.";
    if (form.startDate && form.endDate && form.endDate < form.startDate) {
      next.endDate = "End date must be on or after start date.";
    }

    const budgetNum = Number(form.budgetAmount);
    if (!form.budgetAmount || isNaN(budgetNum) || budgetNum <= 0) {
      next.budgetAmount = "Budget must be a positive number.";
    }

    const daysNum = Number(form.days);
    if (!form.days || isNaN(daysNum) || daysNum < 1 || daysNum > 30) {
      next.days = "Number of days must be between 1 and 30.";
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  /** Generate AI itinerary (mock implementation) */
  // const generateItinerary = async (params: {
  //   destination: string;
  //   days: number;
  //   budget: number;
  //   travelStyle: string;
  // }): Promise<GeneratedItinerary> => {
  //   // Simulate AI delay
  //   await new Promise((resolve) => setTimeout(resolve, 2000));

  //   const activities: Record<string, string[]> = {
  //     Budget: ["Local market visit", "Street food tour", "Free walking tour", "Public transit exploration"],
  //     Luxury: ["Fine dining experience", "Spa treatment", "Private city tour", "Premium shopping"],
  //     Adventure: ["Hiking excursion", "Water sports", "Rock climbing", "Mountain biking"],
  //     Family: ["Theme park visit", "Beach day", "Zoo & aquarium tour", "Family cooking class"],
  //   };

  //   const selectedActivities = activities[params.travelStyle] || activities.Budget;

  //   return {
  //     summary: `A ${params.days}-day ${params.travelStyle.toLowerCase()} trip to ${params.destination} with a budget of ${params.budget}`,
  //     days: Array.from({ length: params.days }, (_, i) => ({
  //       day: i + 1,
  //       title: `Day ${i + 1}: Exploring ${params.destination}`,
  //       activities: selectedActivities.slice(0, 3),
  //     })),
  //   };
  // };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!currentUser) {
      navigate("/login");
      return;
    }

    if (!validate()) return;

    setLoading(true);

    try {
      // const itinerary: GeneratedItinerary = await generateItinerary({
      //   destination: form.destination.trim(),
      //   days: Number(form.days),
      //   budget: Number(form.budgetAmount),
      //   travelStyle: form.travelStyle,
      const response = await fetch("http://127.0.0.1:8000/generate-trip", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          destination: form.destination.trim(),
          days: Number(form.days),
          budget: Number(form.budgetAmount),
          travelStyle: form.travelStyle,
        }),
      });
       const itinerary: GeneratedItinerary = await response.json();
      navigate("/trip-preview", {
        state: {
          tripData: {
            startLocation: form.startLocation.trim(),
            destination: form.destination.trim(),
            startDate: form.startDate,
            endDate: form.endDate,
            budget: Number(form.budgetAmount),
            budgetAmount: Number(form.budgetAmount),
            currency: form.currency,
            travelStyle: form.travelStyle,
            days: Number(form.days),
          },
          itinerary,
        },
      });
    } catch (err: unknown) {
      if (err instanceof Error) {
        setSubmitError(err.message);
      } else {
        setSubmitError("Failed to generate itinerary. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-yellow-100 to-white px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-2xl bg-white shadow-xl rounded-2xl p-10"
      >
        <form onSubmit={handleSubmit}>
          {/* Title */}
          <div className="text-center mb-8">
            <h2 className="text-3xl font-bold text-gray-800">
              Let&apos;s Craft Your Dream Journey!
            </h2>
            <p className="mt-2 text-gray-500">
              Tell us a little about your adventure and we&apos;ll handle the magic
            </p>
          </div>

          {submitError && (
            <div className="mb-6 rounded-lg bg-red-50 p-3 text-sm text-red-600">
              {submitError}
            </div>
          )}

          {/* Start Location */}
          <div className="mb-5">
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              Where are you starting from?
            </label>
            <input
              type="text"
              placeholder="e.g. Mumbai, India"
              value={form.startLocation}
              onChange={(e) => updateField("startLocation", e.target.value)}
              className="w-full rounded-xl border border-gray-300 px-4 py-3 text-sm text-gray-800 placeholder-gray-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition"
            />
            {errors.startLocation && (
              <span className="mt-1 block text-xs text-red-500">{errors.startLocation}</span>
            )}
          </div>

          {/* Destination with Autocomplete */}
          <div className="mb-5 relative" ref={suggestionRef}>
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              Where are we heading?
            </label>
            <input
              type="text"
              placeholder="Search a destination..."
              value={form.destination}
              onChange={(e) => handleDestinationChange(e.target.value)}
              onFocus={() => {
                if (form.destination.trim().length > 0 && filteredDestinations.length > 0) {
                  setShowSuggestions(true);
                }
              }}
              className="w-full rounded-xl border border-gray-300 px-4 py-3 text-sm text-gray-800 placeholder-gray-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition"
            />
            {errors.destination && (
              <span className="mt-1 block text-xs text-red-500">{errors.destination}</span>
            )}

            {/* Autocomplete Dropdown */}
            <AnimatePresence>
              {showSuggestions && (
                <motion.div
                  initial={{ opacity: 0, y: -5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -5 }}
                  className="absolute z-50 mt-1 w-full rounded-xl bg-white shadow-lg border border-gray-100 max-h-60 overflow-y-auto"
                >
                  {filteredDestinations.map((d) => (
                    <button
                      key={d.name}
                      type="button"
                      onClick={() => selectDestination(d.name)}
                      className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-blue-50 transition"
                    >
                      <img
                        src={d.image}
                        alt={d.name}
                        className="h-9 w-9 rounded-full object-cover"
                      />
                      <span className="text-sm font-medium text-gray-700">{d.name}</span>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Dates Row */}
          <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                Start Date
              </label>
              <input
                type="date"
                value={form.startDate}
                onChange={(e) => updateField("startDate", e.target.value)}
                className="w-full rounded-xl border border-gray-300 px-4 py-3 text-sm text-gray-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition"
              />
              {errors.startDate && (
                <span className="mt-1 block text-xs text-red-500">{errors.startDate}</span>
              )}
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                End Date
              </label>
              <input
                type="date"
                value={form.endDate}
                onChange={(e) => updateField("endDate", e.target.value)}
                className="w-full rounded-xl border border-gray-300 px-4 py-3 text-sm text-gray-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition"
              />
              {errors.endDate && (
                <span className="mt-1 block text-xs text-red-500">{errors.endDate}</span>
              )}
            </div>
          </div>

          {/* Number of Days */}
          <div className="mb-5">
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              How long is the adventure?
            </label>
            <input
              type="number"
              placeholder="e.g. 5"
              min={1}
              max={30}
              value={form.days}
              onChange={(e) => updateField("days", e.target.value)}
              className="w-full rounded-xl border border-gray-300 px-4 py-3 text-sm text-gray-800 placeholder-gray-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition"
            />
            {errors.days && (
              <span className="mt-1 block text-xs text-red-500">{errors.days}</span>
            )}
          </div>

          {/* Budget + Currency */}
          <div className="mb-5">
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              What&apos;s your travel vibe budget?
            </label>
            <div className="flex gap-2">
              <select
                value={form.currency}
                onChange={(e) => updateField("currency", e.target.value)}
                className="rounded-xl border border-gray-300 px-3 py-3 text-sm text-gray-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition bg-white"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.symbol} {c.label}
                  </option>
                ))}
              </select>
              <input
                type="number"
                placeholder={`e.g. 3000`}
                min={0}
                value={form.budgetAmount}
                onChange={(e) => updateField("budgetAmount", e.target.value)}
                className="flex-1 rounded-xl border border-gray-300 px-4 py-3 text-sm text-gray-800 placeholder-gray-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition"
              />
            </div>
            {errors.budgetAmount && (
              <span className="mt-1 block text-xs text-red-500">{errors.budgetAmount}</span>
            )}
          </div>

          {/* Travel Style Buttons */}
          <div className="mb-8">
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              What&apos;s your travel style?
            </label>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {TRAVEL_STYLES.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  onClick={() => updateField("travelStyle", s.value)}
                  className={`rounded-xl border-2 px-4 py-3 text-sm font-semibold transition-all ${
                    form.travelStyle === s.value
                      ? "border-blue-900 bg-blue-900 text-white shadow-md"
                      : "border-gray-200 bg-white text-gray-700 hover:border-blue-300 hover:bg-blue-50"
                  }`}
                >
                  <span className="block text-lg">{s.emoji}</span>
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-between">
            <button
              type="button"
              onClick={() => navigate("/")}
              className="rounded-xl border border-gray-300 px-6 py-3 text-sm font-medium text-gray-700 hover:bg-gray-100 transition"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-blue-900 px-8 py-3 text-sm font-semibold text-white shadow-lg hover:bg-blue-800 hover:scale-105 transition-all disabled:opacity-50 disabled:hover:scale-100"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <motion.span
                    animate={{ rotate: 360 }}
                    transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
                    className="inline-block"
                  >
                    &#9992;&#65039;
                  </motion.span>
                  Generating your adventure...
                </span>
              ) : (
                "Generate Trip"
              )}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
};

export default CreateTrip;
