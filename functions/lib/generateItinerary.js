"use strict";
/**
 * Firebase Cloud Function: generateItinerary
 *
 * Generates AI-powered travel itineraries using OpenAI GPT-4o-mini.
 * - Requires authentication (only logged-in users can call)
 * - API key stored securely in environment config
 * - Validates OpenAI response structure before returning
 * - Strict TypeScript with no unsafe patterns
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateItinerary = void 0;
const https_1 = require("firebase-functions/v2/https");
// ─── Validation ──────────────────────────────────────────────────────
function isRecord(value) {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}
function validateItineraryResponse(data) {
    if (!isRecord(data)) {
        throw new Error("Invalid response: not an object");
    }
    if (typeof data.summary !== "string" || data.summary.length === 0) {
        throw new Error("Invalid response: missing or invalid summary");
    }
    if (!Array.isArray(data.days) || data.days.length === 0) {
        throw new Error("Invalid response: days must be a non-empty array");
    }
    const validatedDays = [];
    for (const day of data.days) {
        if (!isRecord(day)) {
            throw new Error("Invalid response: each day must be an object");
        }
        if (typeof day.day !== "number") {
            throw new Error("Invalid response: day.day must be a number");
        }
        if (typeof day.title !== "string") {
            throw new Error("Invalid response: day.title must be a string");
        }
        if (!Array.isArray(day.activities)) {
            throw new Error("Invalid response: day.activities must be an array");
        }
        const validActivities = [];
        for (const activity of day.activities) {
            if (typeof activity !== "string") {
                throw new Error("Invalid response: each activity must be a string");
            }
            validActivities.push(activity);
        }
        validatedDays.push({
            day: day.day,
            title: day.title,
            activities: validActivities,
        });
    }
    return {
        summary: data.summary,
        days: validatedDays,
    };
}
// ─── Input Validation ────────────────────────────────────────────────
function validateInput(data) {
    if (!isRecord(data)) {
        throw new https_1.HttpsError("invalid-argument", "Request data must be an object");
    }
    const { destination, startDate, endDate, budget, travelStyle, days } = data;
    if (typeof destination !== "string" || destination.trim().length === 0) {
        throw new https_1.HttpsError("invalid-argument", "Destination is required");
    }
    if (typeof startDate !== "string" || startDate.length === 0) {
        throw new https_1.HttpsError("invalid-argument", "Start date is required");
    }
    if (typeof endDate !== "string" || endDate.length === 0) {
        throw new https_1.HttpsError("invalid-argument", "End date is required");
    }
    if (typeof budget !== "string" || isNaN(Number(budget)) || Number(budget) <= 0) {
        throw new https_1.HttpsError("invalid-argument", "Valid budget is required");
    }
    if (typeof travelStyle !== "string" || travelStyle.trim().length === 0) {
        throw new https_1.HttpsError("invalid-argument", "Travel style is required");
    }
    if (typeof days !== "number" || days < 1 || days > 30) {
        throw new https_1.HttpsError("invalid-argument", "Days must be between 1 and 30");
    }
    return {
        destination: destination.trim(),
        startDate,
        endDate,
        budget,
        travelStyle: travelStyle.trim(),
        days,
    };
}
// ─── Cloud Function ──────────────────────────────────────────────────
exports.generateItinerary = (0, https_1.onCall)({
    // Function configuration
    region: "us-central1",
    memory: "256MiB",
    timeoutSeconds: 60,
}, async (request) => {
    var _a, _b, _c;
    // 1. Require authentication
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "You must be logged in to generate an itinerary.");
    }
    // 2. Validate input
    const input = validateInput(request.data);
    // 3. Initialize OpenAI (lazy-loaded to avoid emulator timeout)
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
        console.error("OPENAI_API_KEY is not configured");
        throw new https_1.HttpsError("failed-precondition", "AI service is not configured. Contact support.");
    }
    const { default: OpenAI } = await Promise.resolve().then(() => __importStar(require("openai")));
    const openai = new OpenAI({ apiKey });
    // 4. Build the prompt
    const prompt = `Generate a detailed ${input.days}-day travel itinerary.

Destination: ${input.destination}
Travel Style: ${input.travelStyle}
Budget: $${input.budget}
Travel Dates: ${input.startDate} to ${input.endDate}

Return STRICTLY valid JSON in this exact format:

{
  "summary": "string",
  "days": [
    {
      "day": number,
      "title": "string",
      "activities": ["string"]
    }
  ]
}

IMPORTANT:
- JSON only
- No markdown
- No explanation
- No extra text`;
    try {
        // 5. Call OpenAI API
        const completion = await openai.chat.completions.create({
            model: "gpt-4o-mini",
            messages: [
                {
                    role: "system",
                    content: "You are a travel planning expert. Generate detailed travel itineraries in valid JSON format only. Never include markdown formatting, code fences, or explanations.",
                },
                {
                    role: "user",
                    content: prompt,
                },
            ],
            temperature: 0.7,
            max_tokens: 2000,
        });
        // 6. Extract response text
        const responseText = (_c = (_b = (_a = completion.choices[0]) === null || _a === void 0 ? void 0 : _a.message) === null || _b === void 0 ? void 0 : _b.content) === null || _c === void 0 ? void 0 : _c.trim();
        if (!responseText) {
            throw new Error("Empty response from OpenAI");
        }
        // 7. Parse JSON (strip any accidental markdown fences)
        let parsed;
        try {
            const cleanJson = responseText
                .replace(/```json\n?/g, "")
                .replace(/```\n?/g, "")
                .trim();
            parsed = JSON.parse(cleanJson);
        }
        catch (_d) {
            console.error("Failed to parse OpenAI response:", responseText);
            throw new Error("AI returned invalid JSON");
        }
        // 8. Validate structure
        const validated = validateItineraryResponse(parsed);
        return validated;
    }
    catch (error) {
        // Re-throw HttpsErrors as-is
        if (error instanceof https_1.HttpsError) {
            throw error;
        }
        console.error("generateItinerary error:", error);
        throw new https_1.HttpsError("internal", error instanceof Error
            ? `Failed to generate itinerary: ${error.message}`
            : "An unexpected error occurred while generating the itinerary.");
    }
});
//# sourceMappingURL=generateItinerary.js.map