import os
from typing import Any, Dict, Optional, List
from datetime import datetime, timezone

import requests
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv
from travel_engine import generate_itinerary, get_city_coordinates

# Load environment variables from .env file
load_dotenv()

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # allow React frontend
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class TripRequest(BaseModel):
    destination: str
    days: int
    budget: int
    travelStyle: str


class ChatMessage(BaseModel):
    message: str
    history: Optional[List[Dict[str, str]]] = None


class ChatResponse(BaseModel):
    response: str


GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent"

# Debug: Print API key status (key value hidden for security)
print(f"Gemini API Key loaded: {'Yes' if GEMINI_API_KEY else 'No'}")
print(f"OpenWeather API Key loaded: {'Yes' if os.getenv('OPENWEATHER_API_KEY') else 'No'}")


def chat_with_gemini(message: str, history: Optional[List[Dict[str, str]]] = None) -> str:
    """Send message to Gemini Flash and return response."""
    if not GEMINI_API_KEY:
        return "I'm sorry, but the chatbot is not configured properly. Please contact support."

    # Simple travel assistant prompt with formatting instructions
    prompt = f"""You are an energetic AI Travel Assistant! Answer travel questions in a friendly, enthusiastic tone.

CRITICAL FORMATTING REQUIREMENTS:
1. First line: ONE catchy intro sentence with an emoji
2. Second line: BLANK LINE (empty)
3. Then each place on its OWN LINE like this:
   • Place Name - Short description emoji
4. After all places: BLANK LINE
5. Last line: 💡 Pro-tip: Your tip here emoji

RULES:
- EVERY item must be on a separate line with real line breaks
- NO long paragraphs - max 1 sentence per bullet
- NO asterisks ** or markdown formatting
- Use simple hyphens (-) not em-dashes
- Short and punchy descriptions only

EXAMPLE:
Get ready for an amazing adventure in Paris! 🗼

• Eiffel Tower - Iconic iron tower with stunning city views 🗼
• Louvre Museum - World's largest art museum with Mona Lisa �
• Notre Dame - Historic Gothic cathedral on the Seine ⛪

💡 Pro-tip: Visit the Eiffel Tower at sunset for magical photos! �

User question: {message}"""

    try:
        # Use gemini-3.1-flash-lite-preview model
        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite-preview:generateContent?key={GEMINI_API_KEY}"
        
        payload = {
            "contents": [{
                "parts": [{"text": prompt}]
            }],
            "generationConfig": {
                "temperature": 0.7,
                "maxOutputTokens": 500,
                "topP": 0.95,
            }
        }

        headers = {"Content-Type": "application/json"}
        resp = requests.post(url, headers=headers, json=payload, timeout=30)
        
        if resp.status_code == 404:
            print(f"ERROR 404: {resp.text}")
            return "API Error: Model not found. Please check your API key has access to Gemini 1.5 Flash."
        
        if resp.status_code == 403:
            print(f"ERROR 403: {resp.text}")
            return "API Error: Permission denied. Your API key may not have access to this model."
        
        if resp.status_code == 400:
            print(f"ERROR 400: {resp.text}")
            return "API Error: Bad request. Please check the API format."
        
        resp.raise_for_status()
        data = resp.json()

        # Extract response text
        if data.get("candidates"):
            candidate = data["candidates"][0]
            if candidate.get("content") and candidate["content"].get("parts"):
                return candidate["content"]["parts"][0].get("text", "No response").strip()

        return "I'm having trouble understanding. Could you try asking in a different way?"

    except requests.exceptions.RequestException as e:
        print(f"Request Error: {str(e)}")
        return f"Connection error: {str(e)[:80]}"
    except Exception as e:
        print(f"Unexpected error: {str(e)}")
        return "I encountered an error. Please try again."


@app.post("/chat", response_model=ChatResponse)
def chat_endpoint(chat_data: ChatMessage):
    """Chat endpoint for travel assistant."""
    response = chat_with_gemini(chat_data.message, chat_data.history)
    return ChatResponse(response=response)


def get_weather(city: str) -> Dict[str, Any]:
    api_key = os.getenv("OPENWEATHER_API_KEY")
    if not api_key:
        return {"available": False, "message": "Weather data currently unavailable"}

    city_q = (city or "").split(",")[0].strip()
    if not city_q:
        return {"available": False, "message": "Weather data currently unavailable"}

    url = "https://api.openweathermap.org/data/2.5/weather"
    params = {"q": city_q, "appid": api_key, "units": "metric"}

    try:
        resp = requests.get(url, params=params, timeout=10)
        if resp.status_code != 200:
            lat, lon = get_city_coordinates(city_q)
            if lat is None or lon is None:
                return {"available": False, "message": "Weather data currently unavailable"}

            resp = requests.get(
                url,
                params={"lat": lat, "lon": lon, "appid": api_key, "units": "metric"},
                timeout=10,
            )
            if resp.status_code != 200:
                return {"available": False, "message": "Weather data currently unavailable"}

        data: Dict[str, Any] = resp.json()
        temperature = (data.get("main") or {}).get("temp")
        humidity = (data.get("main") or {}).get("humidity")
        wind_speed = (data.get("wind") or {}).get("speed")
        weather_arr = data.get("weather") or []
        description: Optional[str] = None
        if weather_arr and isinstance(weather_arr, list):
            description = (weather_arr[0] or {}).get("description")

        if temperature is None or humidity is None or wind_speed is None or not description:
            return {"available": False, "message": "Weather data currently unavailable"}

        return {
            "available": True,
            "temperature": float(temperature),
            "description": str(description),
            "humidity": int(humidity),
            "windSpeed": float(wind_speed),
        }
    except Exception:
        return {"available": False, "message": "Weather data currently unavailable"}


def get_forecast(city: str) -> Dict[str, Any]:
    api_key = os.getenv("OPENWEATHER_API_KEY")
    if not api_key:
        return {"available": False, "message": "Weather data currently unavailable", "days": []}

    city_q = (city or "").split(",")[0].strip()
    if not city_q:
        return {"available": False, "message": "Weather data currently unavailable", "days": []}

    url = "https://api.openweathermap.org/data/2.5/forecast"
    params = {"q": city_q, "appid": api_key, "units": "metric"}

    try:
        resp = requests.get(url, params=params, timeout=10)
        if resp.status_code != 200:
            lat, lon = get_city_coordinates(city_q)
            if lat is None or lon is None:
                return {"available": False, "message": "Weather data currently unavailable", "days": []}

            resp = requests.get(
                url,
                params={"lat": lat, "lon": lon, "appid": api_key, "units": "metric"},
                timeout=10,
            )
            if resp.status_code != 200:
                return {"available": False, "message": "Weather data currently unavailable", "days": []}

        data: Dict[str, Any] = resp.json()
        items = data.get("list") or []
        if not isinstance(items, list) or not items:
            return {"available": False, "message": "Weather data currently unavailable", "days": []}

        by_day: Dict[str, Dict[str, Any]] = {}

        for it in items:
            dt_txt = it.get("dt_txt")
            dt_unix = it.get("dt")
            day_key: Optional[str] = None
            hour: Optional[int] = None

            if isinstance(dt_txt, str) and len(dt_txt) >= 10:
                day_key = dt_txt[:10]
                try:
                    hour = int(dt_txt[11:13])
                except Exception:
                    hour = None
            elif isinstance(dt_unix, (int, float)):
                d = datetime.fromtimestamp(float(dt_unix), tz=timezone.utc)
                day_key = d.date().isoformat()
                hour = d.hour
            else:
                continue

            main = it.get("main") or {}
            wind = it.get("wind") or {}
            weather_arr = it.get("weather") or []
            weather_main: Optional[str] = None
            if isinstance(weather_arr, list) and weather_arr:
                weather_main = (weather_arr[0] or {}).get("main")

            temp = main.get("temp")
            humidity = main.get("humidity")
            wind_speed = wind.get("speed")

            if day_key not in by_day:
                by_day[day_key] = {
                    "temps": [],
                    "humidities": [],
                    "winds": [],
                    "candidates": [],
                }

            if isinstance(temp, (int, float)):
                by_day[day_key]["temps"].append(float(temp))
            if isinstance(humidity, (int, float)):
                by_day[day_key]["humidities"].append(float(humidity))
            if isinstance(wind_speed, (int, float)):
                by_day[day_key]["winds"].append(float(wind_speed))

            if weather_main:
                by_day[day_key]["candidates"].append({
                    "hour": hour,
                    "condition": str(weather_main),
                })

        day_keys = sorted(by_day.keys())[:5]
        out_days = []
        for idx, k in enumerate(day_keys, start=1):
            bucket = by_day[k]
            temps = bucket.get("temps") or []
            hums = bucket.get("humidities") or []
            winds = bucket.get("winds") or []

            if not temps:
                continue

            avg_temp = sum(temps) / len(temps)
            avg_hum = int(round(sum(hums) / len(hums))) if hums else None
            avg_wind = round(sum(winds) / len(winds), 2) if winds else None

            candidates = bucket.get("candidates") or []
            chosen = None
            for c in candidates:
                if c.get("hour") == 12:
                    chosen = c
                    break
            if not chosen and candidates:
                chosen = candidates[len(candidates) // 2]
            condition = (chosen or {}).get("condition") or "Clouds"

            out_days.append({
                "day": idx,
                "date": k,
                "temp": round(avg_temp, 1),
                "condition": condition,
                "humidity": avg_hum,
                "wind": avg_wind,
            })

        if not out_days:
            return {"available": False, "message": "Weather data currently unavailable", "days": []}

        return {"available": True, "days": out_days}
    except Exception:
        return {"available": False, "message": "Weather data currently unavailable", "days": []}


@app.get("/")
def home():
    return {"message": "AI Travel Backend Running"}


@app.get("/weather")
def weather(city: str):
    return get_weather(city)


@app.get("/forecast")
def forecast(city: str):
    return get_forecast(city)


@app.post("/generate-trip")
def generate_trip(data: TripRequest):

    itinerary = generate_itinerary(
        data.destination,
        data.days,
        data.budget,
        data.travelStyle
    )

    weather_data = get_weather(data.destination)
    return {**itinerary, "weather": weather_data}