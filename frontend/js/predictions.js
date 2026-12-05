// 1. GRAB HTML ELEMENTS
const predCityTitle = document.getElementById("predCityTitle");
const predModelSubtitle = document.getElementById("predModelSubtitle");
const predStatus = document.getElementById("predStatus");
const predSearchForm = document.getElementById("predSearchForm");
const predCityInput = document.getElementById("predCityInput");

const predIcon = document.getElementById("predIcon");
const mlTempVal = document.getElementById("mlTempVal");
const mlRainVerdict = document.getElementById("mlRainVerdict");
const mlRainProb = document.getElementById("mlRainProb");
const officialTempVal = document.getElementById("officialTempVal");

const featTempMax = document.getElementById("featTempMax");
const featTempMin = document.getElementById("featTempMin");
const featRain = document.getElementById("featRain");
const featWind = document.getElementById("featWind");

const PREDICT_API_URL = "/api/predict";

// 2. FETCH ML PREDICTION FROM FLASK BACKEND
async function loadPrediction(city) {
  predStatus.textContent = `Running Random Forest models for ${city}...`;

  try {
    const response = await fetch(`${PREDICT_API_URL}?city=${encodeURIComponent(city)}`);
    const data = await response.json();

    if (!response.ok) {
      predStatus.textContent = data.error || "Could not generate prediction.";
      return;
    }

    // Update header & primary ML forecast card
    predCityTitle.textContent = `ML Forecast: ${data.city}`;
    predModelSubtitle.textContent = `Model: ${data.ml_prediction.model_type}`;

    mlTempVal.textContent = `${data.ml_prediction.tomorrow_temp_max_c}°C`;
    mlRainProb.textContent = `${data.ml_prediction.rain_probability_percent}%`;
    officialTempVal.textContent = `${data.open_meteo_tomorrow_max_c}°C`;

    if (data.ml_prediction.will_rain_tomorrow) {
      predIcon.textContent = "🌧️";
      mlRainVerdict.textContent = "Rain likely tomorrow — carry an umbrella";
    } else {
      predIcon.textContent = "⛅";
      mlRainVerdict.textContent = "Low rain risk tomorrow — mostly dry";
    }

    // Update Today's Input Features cards
    featTempMax.textContent = `${data.today_features.temp_max}°C`;
    featTempMin.textContent = `${data.today_features.temp_min}°C`;
    featRain.textContent = `${data.today_features.precipitation_mm} mm`;
    featWind.textContent = `${data.today_features.wind_max_kmh} km/h`;

    // Save city so other pages stay in sync
    localStorage.setItem("selectedCity", city);
    predStatus.textContent = "Live ML prediction complete.";
  } catch (error) {
    console.error("Prediction fetch error:", error);
    predStatus.textContent = "Could not connect to Flask backend. Make sure python backend/app.py is running.";
  }
}

// 3. HANDLE CITY SEARCH
predSearchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const city = predCityInput.value.trim();
  if (city) {
    loadPrediction(city);
    predCityInput.value = "";
  }
});

// 4. LOAD DEFAULT CITY ON PAGE OPEN
const savedCity = localStorage.getItem("selectedCity") || "Bengaluru";
loadPrediction(savedCity);