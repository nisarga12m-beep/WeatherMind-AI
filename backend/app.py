import os
import joblib
import pandas as pd
import requests
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from dotenv import load_dotenv
from groq import Groq

# 1. LOAD SECRET API KEY FROM .env FILE
load_dotenv()
api_key = os.getenv("GROQ_API_KEY")

# Initialize Groq client
client = Groq(api_key=api_key)

# 2. SET PATHS FOR MODELS AND FRONTEND FOLDER
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODELS_DIR = os.path.join(BASE_DIR, "models")
FRONTEND_DIR = os.path.abspath(os.path.join(BASE_DIR, "..", "frontend"))

# Load trained ML models
temp_model = joblib.load(os.path.join(MODELS_DIR, "temp_model.pkl"))
rain_model = joblib.load(os.path.join(MODELS_DIR, "rain_model.pkl"))

# 3. CREATE FLASK APP (SERVING FRONTEND DIRECTLY) & ENABLE CORS
app = Flask(__name__, static_folder=FRONTEND_DIR, static_url_path="")
CORS(app)

LANGUAGE_MAP = {
    "en-IN": "English",
    "hi-IN": "Hindi",
    "kn-IN": "Kannada",
    "ta-IN": "Tamil",
    "te-IN": "Telugu",
}


# 4. HELPER: FETCH REAL LIVE WEATHER FROM OPEN-METEO
def get_live_weather(city):
    geo_url = f"https://geocoding-api.open-meteo.com/v1/search?name={city}&count=1&language=en&format=json"
    geo_res = requests.get(geo_url, timeout=10).json()

    if not geo_res.get("results"):
        return None

    loc = geo_res["results"][0]
    lat, lon = loc["latitude"], loc["longitude"]
    city_name = loc["name"]
    country = loc.get("country", "")

    weather_url = (
        f"https://api.open-meteo.com/v1/forecast"
        f"?latitude={lat}&longitude={lon}"
        f"&current=temperature_2m,relative_humidity_2m,wind_speed_10m,surface_pressure"
        f"&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max,uv_index_max"
        f"&timezone=auto"
    )
    data = requests.get(weather_url, timeout=10).json()

    return {
        "city": f"{city_name}, {country}",
        "current_temp_c": data["current"]["temperature_2m"],
        "humidity_percent": data["current"]["relative_humidity_2m"],
        "wind_kmh": data["current"]["wind_speed_10m"],
        "pressure_hpa": data["current"]["surface_pressure"],
        "today_temp_max": data["daily"]["temperature_2m_max"][0],
        "today_temp_min": data["daily"]["temperature_2m_min"][0],
        "today_rain_mm": data["daily"]["precipitation_sum"][0],
        "today_wind_max": data["daily"]["wind_speed_10m_max"][0],
        "tomorrow_rain_mm": data["daily"]["precipitation_sum"][1],
        "tomorrow_max_c": data["daily"]["temperature_2m_max"][1],
        "tomorrow_min_c": data["daily"]["temperature_2m_min"][1],
        "uv_index_max": data["daily"]["uv_index_max"][0],
    }


# 5. HELPER: DETECT CITIES MENTIONED IN THE USER'S QUESTION
def extract_cities(question, default_city):
    extract_prompt = f"""
Extract all city names mentioned in this question. Fix any spelling mistakes (e.g., "banglore" -> "Bengaluru", "mumabi" -> "Mumbai").
Return ONLY a comma-separated list of up to 3 city names, with no extra words.
If no city is mentioned, return ONLY: NONE

Question: {question}
"""
    try:
        res = client.chat.completions.create(
            model="openai/gpt-oss-120b",
            messages=[{"role": "user", "content": extract_prompt}],
            temperature=0,
        )
        raw = res.choices[0].message.content.strip()
        if raw.upper() == "NONE" or not raw:
            return [default_city]
        cities = [c.strip() for c in raw.split(",") if c.strip()]
        return cities[:3] if cities else [default_city]
    except Exception:
        return [default_city]


# 6. SERVE THE MAIN WEBSITE AT http://127.0.0.1:5000
@app.route("/", methods=["GET"])
def serve_home():
    return send_from_directory(FRONTEND_DIR, "index.html")


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"status": "WeatherMind AI Backend (Groq + ML) is running!"})


# 7. AI ASSISTANT CHAT ROUTE (SUPPORTS MULTI-CITY COMPARISONS)
@app.route("/api/chat", methods=["POST"])
def chat():
    body = request.get_json()
    question = body.get("question", "").strip()
    default_city = body.get("city", "Bengaluru").strip()
    lang_code = body.get("language", "en-IN")
    target_language = LANGUAGE_MAP.get(lang_code, "English")

    if not question:
        return jsonify({"error": "Please enter a question."}), 400

    if not api_key:
        return jsonify({"error": "GROQ_API_KEY is missing in your .env file."}), 500

    try:
        # Detect all cities in the question (or fall back to the selected city)
        cities_to_fetch = extract_cities(question, default_city)

        # Fetch live Open-Meteo weather for each detected city
        weather_blocks = []
        for c in cities_to_fetch:
            w = get_live_weather(c)
            if w:
                weather_blocks.append(f"""
City: {w['city']}
- Current Temperature: {w['current_temp_c']}°C
- Humidity: {w['humidity_percent']}%
- Wind Speed: {w['wind_kmh']} km/h
- Atmospheric Pressure: {w['pressure_hpa']} hPa
- Today's Expected Rainfall: {w['today_rain_mm']} mm
- Tomorrow's Expected Rainfall: {w['tomorrow_rain_mm']} mm
- Tomorrow's High / Low: {w['tomorrow_max_c']}°C / {w['tomorrow_min_c']}°C
- Max UV Index Today: {w['uv_index_max']}""")

        if not weather_blocks:
            return jsonify({"reply": f"I couldn't find live weather data for {', '.join(cities_to_fetch)}."})

        combined_weather_data = "\n".join(weather_blocks)

        # Ask Groq to answer or compare using all fetched cities
        prompt = f"""
You are WeatherMind AI, a friendly, conversational weather assistant.
Answer the user's question in {target_language} using ONLY the real weather data below.
If multiple cities are provided, directly compare the requested metrics clearly.
Keep your answer concise (2 to 4 sentences), helpful, and easy to listen to when spoken aloud. Do not use markdown symbols like * or #.

Real Weather Data:
{combined_weather_data}

User Question: {question}
"""

        completion = client.chat.completions.create(
            model="openai/gpt-oss-120b",
            messages=[{"role": "user", "content": prompt}],
        )

        reply_text = completion.choices[0].message.content.strip()
        return jsonify({"reply": reply_text})

    except Exception as e:
        print("Backend Error:", e)
        return jsonify({"error": f"Groq AI Error: {str(e)}"}), 500


# 8. MACHINE LEARNING PREDICTION ROUTE
@app.route("/api/predict", methods=["GET"])
def predict_weather():
    city = request.args.get("city", "Bengaluru").strip()

    try:
        weather = get_live_weather(city)
        if not weather:
            return jsonify({"error": f"Could not find weather data for {city}."}), 404

        input_features = pd.DataFrame([{
            "temp_max": weather["today_temp_max"],
            "temp_min": weather["today_temp_min"],
            "precipitation": weather["today_rain_mm"],
            "wind_max": weather["today_wind_max"],
        }])

        predicted_temp = round(float(temp_model.predict(input_features)[0]), 1)
        rain_prob = round(float(rain_model.predict_proba(input_features)[0][1]) * 100, 1)
        will_rain = bool(rain_prob >= 50.0)

        return jsonify({
            "city": weather["city"],
            "today_features": {
                "temp_max": weather["today_temp_max"],
                "temp_min": weather["today_temp_min"],
                "precipitation_mm": weather["today_rain_mm"],
                "wind_max_kmh": weather["today_wind_max"],
            },
            "ml_prediction": {
                "tomorrow_temp_max_c": predicted_temp,
                "will_rain_tomorrow": will_rain,
                "rain_probability_percent": rain_prob,
                "model_type": "Random Forest (Regressor + Classifier)",
            },
            "open_meteo_tomorrow_max_c": weather["tomorrow_max_c"],
        })

    except Exception as e:
        print("Prediction Error:", e)
        return jsonify({"error": f"ML Prediction Error: {str(e)}"}), 500


# 9. START THE SERVER
if __name__ == "__main__":
    app.run(debug=True, port=5000)