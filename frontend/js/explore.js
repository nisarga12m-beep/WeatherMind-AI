// 1. GRAB HTML ELEMENTS
const citiesGrid = document.getElementById("citiesGrid");
const exploreStatus = document.getElementById("exploreStatus");
const exploreSearchForm = document.getElementById("exploreSearchForm");
const exploreCityInput = document.getElementById("exploreCityInput");

// Featured cities to load automatically
const FEATURED_CITIES = [
  "Bengaluru",
  "Mumbai",
  "New Delhi",
  "Chennai",
  "London",
  "Tokyo",
  "New York",
  "Sydney",
];

// 2. HELPER: FETCH LIVE WEATHER FOR ONE CITY
async function fetchCitySnapshot(cityName) {
  const geoRes = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityName)}&count=1&language=en&format=json`
  );
  const geoData = await geoRes.json();

  if (!geoData.results || geoData.results.length === 0) {
    return null;
  }

  const loc = geoData.results[0];
  const weatherRes = await fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}&current=temperature_2m,relative_humidity_2m,wind_speed_10m&daily=precipitation_sum&timezone=auto`
  );
  const weather = await weatherRes.json();

  return {
    name: loc.name,
    country: loc.country || "",
    temp: weather.current.temperature_2m,
    humidity: weather.current.relative_humidity_2m,
    wind: weather.current.wind_speed_10m,
    rain: weather.daily.precipitation_sum[0],
  };
}

// 3. HELPER: BUILD A CITY CARD ELEMENT
function createCityCard(city) {
  const card = document.createElement("div");
  card.className = "metric-card";

  const icon = city.rain > 1 ? "🌧️" : city.temp >= 30 ? "☀️" : city.temp <= 15 ? "❄️" : "⛅";

  card.innerHTML = `
    <span class="metric-label">${icon} ${city.name}${city.country ? ", " + city.country : ""}</span>
    <h3>${city.temp}°C</h3>
    <p class="muted-text">Humidity: ${city.humidity}% &bull; Wind: ${city.wind} km/h</p>
    <p class="muted-text">Rain Today: ${city.rain} mm</p>
    <div style="display: flex; gap: 8px; margin-top: 12px;">
      <button type="button" class="open-dashboard-btn" style="flex: 1; padding: 8px; border-radius: 8px; border: none; cursor: pointer; background: #38bdf8; color: #0f172a; font-weight: 600;">
        Dashboard
      </button>
      <button type="button" class="open-predict-btn" style="flex: 1; padding: 8px; border-radius: 8px; border: 1px solid rgba(148,163,184,0.3); cursor: pointer; background: transparent; color: #f8fafc; font-weight: 600;">
        ML Predict
      </button>
    </div>
  `;

  // Wire up one-click navigation buttons
  card.querySelector(".open-dashboard-btn").addEventListener("click", () => {
    localStorage.setItem("selectedCity", city.name);
    window.location.href = "dashboard.html";
  });

  card.querySelector(".open-predict-btn").addEventListener("click", () => {
    localStorage.setItem("selectedCity", city.name);
    window.location.href = "predictions.html";
  });

  return card;
}

// 4. LOAD ALL FEATURED CITIES IN PARALLEL
async function loadFeaturedCities() {
  exploreStatus.textContent = "Fetching live weather for 8 cities...";
  citiesGrid.innerHTML = "";

  try {
    const snapshots = await Promise.all(FEATURED_CITIES.map(fetchCitySnapshot));

    snapshots.forEach((city) => {
      if (city) {
        citiesGrid.appendChild(createCityCard(city));
      }
    });

    exploreStatus.textContent = "Live city snapshots updated.";
  } catch (error) {
    console.error("Explore cities error:", error);
    exploreStatus.textContent = "Could not load city data. Check your internet connection.";
  }
}

// 5. ADD A CUSTOM CITY TO THE TOP OF THE GRID
exploreSearchForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const cityName = exploreCityInput.value.trim();
  if (!cityName) return;

  exploreStatus.textContent = `Fetching live weather for ${cityName}...`;

  try {
    const cityData = await fetchCitySnapshot(cityName);
    if (!cityData) {
      exploreStatus.textContent = `Could not find "${cityName}". Try another city.`;
      return;
    }

    const newCard = createCityCard(cityData);
    citiesGrid.prepend(newCard);
    exploreCityInput.value = "";
    exploreStatus.textContent = `Added ${cityData.name} to the grid.`;
  } catch (error) {
    console.error("Add city error:", error);
    exploreStatus.textContent = "Error fetching that city. Please try again.";
  }
});

// 6. INITIAL LOAD
loadFeaturedCities();