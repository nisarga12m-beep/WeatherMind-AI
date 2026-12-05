// 1. GRAB HTML ELEMENTS
const insightsCityTitle = document.getElementById("insightsCityTitle");
const insightsStatus = document.getElementById("insightsStatus");
const insightsSearchForm = document.getElementById("insightsSearchForm");
const insightsCityInput = document.getElementById("insightsCityInput");

const outfitTitle = document.getElementById("outfitTitle");
const outfitDesc = document.getElementById("outfitDesc");
const rainTitle = document.getElementById("rainTitle");
const rainDesc = document.getElementById("rainDesc");
const uvTitle = document.getElementById("uvTitle");
const uvDesc = document.getElementById("uvDesc");
const outdoorTitle = document.getElementById("outdoorTitle");
const outdoorDesc = document.getElementById("outdoorDesc");
const humidityTitle = document.getElementById("humidityTitle");
const humidityDesc = document.getElementById("humidityDesc");
const windTitle = document.getElementById("windTitle");
const windDesc = document.getElementById("windDesc");

// 2. FETCH LIVE WEATHER & GENERATE SMART INSIGHTS
async function loadInsights(city) {
  insightsStatus.textContent = `Analyzing live conditions for ${city}...`;

  try {
    // Step 1: Convert city name to coordinates
    const geoRes = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`
    );
    const geoData = await geoRes.json();

    if (!geoData.results || geoData.results.length === 0) {
      insightsStatus.textContent = `Could not find "${city}". Try another city name.`;
      return;
    }

    const loc = geoData.results[0];
    const displayCity = `${loc.name}${loc.country ? ", " + loc.country : ""}`;

    // Step 2: Fetch current & daily weather
    const weatherRes = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}&current=temperature_2m,relative_humidity_2m,wind_speed_10m&daily=precipitation_sum,uv_index_max&timezone=auto`
    );
    const weather = await weatherRes.json();

    const temp = weather.current.temperature_2m;
    const humidity = weather.current.relative_humidity_2m;
    const wind = weather.current.wind_speed_10m;
    const rain = weather.daily.precipitation_sum[0];
    const uv = weather.daily.uv_index_max[0];

    insightsCityTitle.textContent = `Smart Insights: ${displayCity}`;

    // 1. Outfit Advice
    if (temp >= 32) {
      outfitTitle.textContent = "Light Cotton";
      outfitDesc.textContent = `It's ${temp}°C. Wear breathable, light-colored clothing.`;
    } else if (temp >= 22) {
      outfitTitle.textContent = "Casual & Breezy";
      outfitDesc.textContent = `Comfortable ${temp}°C. A t-shirt or light shirt is ideal.`;
    } else if (temp >= 15) {
      outfitTitle.textContent = "Light Layer";
      outfitDesc.textContent = `Cool at ${temp}°C. Carry a light jacket or hoodie.`;
    } else {
      outfitTitle.textContent = "Warm Layers";
      outfitDesc.textContent = `Chilly ${temp}°C. Wear a sweater or warm coat.`;
    }

    // 2. Umbrella & Rain Advice
    if (rain >= 5) {
      rainTitle.textContent = "Carry Umbrella";
      rainDesc.textContent = `Expected rainfall is ${rain} mm today. Waterproof footwear helps.`;
    } else if (rain > 0.5) {
      rainTitle.textContent = "Light Showers";
      rainDesc.textContent = `Around ${rain} mm of rain expected. Keep a compact umbrella handy.`;
    } else {
      rainTitle.textContent = "No Umbrella Needed";
      rainDesc.textContent = `Dry forecast (${rain} mm). Clear to leave the umbrella at home.`;
    }

    // 3. UV & Sun Protection
    if (uv >= 8) {
      uvTitle.textContent = `Very High (UV ${uv})`;
      uvDesc.textContent = "Apply SPF 50+, wear sunglasses, and avoid midday sun.";
    } else if (uv >= 6) {
      uvTitle.textContent = `High (UV ${uv})`;
      uvDesc.textContent = "Use SPF 30+ sunscreen and seek shade between 12 PM and 3 PM.";
    } else if (uv >= 3) {
      uvTitle.textContent = `Moderate (UV ${uv})`;
      uvDesc.textContent = "Sunscreen recommended if staying outdoors for over 30 minutes.";
    } else {
      uvTitle.textContent = `Low (UV ${uv})`;
      uvDesc.textContent = "Minimal sun protection required today.";
    }

    // 4. Outdoor Exercise
    if (rain >= 5 || temp >= 36 || wind >= 35) {
      outdoorTitle.textContent = "Indoor Workout";
      outdoorDesc.textContent = "Weather is harsh for outdoor runs. Gym or home workout is safer.";
    } else if (temp >= 18 && temp <= 30 && rain <= 1) {
      outdoorTitle.textContent = "Great Conditions";
      outdoorDesc.textContent = "Ideal temperature and dry weather for running, cycling, or walking.";
    } else {
      outdoorTitle.textContent = "Fair — Plan Ahead";
      outdoorDesc.textContent = "Morning or evening hours will be the most comfortable outdoors.";
    }

    // 5. Hydration & Humidity
    if (humidity >= 75) {
      humidityTitle.textContent = `Humid (${humidity}%)`;
      humidityDesc.textContent = "Feels muggy. Stay hydrated and keep rooms ventilated.";
    } else if (humidity <= 30) {
      humidityTitle.textContent = `Dry Air (${humidity}%)`;
      humidityDesc.textContent = "Low humidity. Drink plenty of water and use moisturizer.";
    } else {
      humidityTitle.textContent = `Balanced (${humidity}%)`;
      humidityDesc.textContent = "Comfortable moisture levels in the air today.";
    }

    // 6. Travel & Wind
    if (wind >= 30) {
      windTitle.textContent = `Windy (${wind} km/h)`;
      windDesc.textContent = "Strong gusts—use caution on two-wheelers and open roads.";
    } else if (wind >= 15) {
      windTitle.textContent = `Breezy (${wind} km/h)`;
      windDesc.textContent = "Noticeable breeze, but smooth conditions for commuting.";
    } else {
      windTitle.textContent = `Calm (${wind} km/h)`;
      windDesc.textContent = "Calm winds and smooth travel conditions.";
    }

    localStorage.setItem("selectedCity", city);
    insightsStatus.textContent = "Live insights updated.";
  } catch (error) {
    console.error("Insights fetch error:", error);
    insightsStatus.textContent = "Could not load weather insights. Check your internet connection.";
  }
}

// 3. HANDLE CITY SEARCH
insightsSearchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const city = insightsCityInput.value.trim();
  if (city) {
    loadInsights(city);
    insightsCityInput.value = "";
  }
});

// 4. LOAD DEFAULT CITY ON PAGE OPEN
const savedCity = localStorage.getItem("selectedCity") || "Bengaluru";
loadInsights(savedCity);