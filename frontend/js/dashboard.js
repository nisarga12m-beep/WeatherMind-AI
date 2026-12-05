// 1. GRAB ALL HTML ELEMENTS WE WANT TO UPDATE
const cityNameEl = document.getElementById("cityName");
const currentDateEl = document.getElementById("currentDate");
const statusMessageEl = document.getElementById("statusMessage");
const weatherIconEl = document.getElementById("weatherIcon");
const currentTempEl = document.getElementById("currentTemp");
const weatherConditionEl = document.getElementById("weatherCondition");
const sunriseTimeEl = document.getElementById("sunriseTime");
const sunsetTimeEl = document.getElementById("sunsetTime");
const humidityValEl = document.getElementById("humidityVal");
const windValEl = document.getElementById("windVal");
const pressureValEl = document.getElementById("pressureVal");
const uvValEl = document.getElementById("uvVal");
const hourlyContainerEl = document.getElementById("hourlyContainer");
const dailyContainerEl = document.getElementById("dailyContainer");

const dashboardSearchForm = document.getElementById("dashboardSearchForm");
const dashboardCityInput = document.getElementById("dashboardCityInput");
const refreshBtn = document.getElementById("refreshBtn");

// Keep track of the currently loaded city and active Chart.js instances
let currentCity = localStorage.getItem("selectedCity") || "Bengaluru";
let tempChartInstance = null;
let rainChartInstance = null;

// 2. HELPER: CONVERT OPEN-METEO WEATHER CODES INTO TEXT + EMOJI
function getWeatherInfo(code) {
  const weatherMap = {
    0: { text: "Clear Sky", icon: "☀️" },
    1: { text: "Mainly Clear", icon: "🌤️" },
    2: { text: "Partly Cloudy", icon: "⛅" },
    3: { text: "Overcast", icon: "☁️" },
    45: { text: "Foggy", icon: "🌫️" },
    48: { text: "Depositing Rime Fog", icon: "🌫️" },
    51: { text: "Light Drizzle", icon: "🌦️" },
    53: { text: "Moderate Drizzle", icon: "🌦️" },
    55: { text: "Dense Drizzle", icon: "🌧️" },
    61: { text: "Slight Rain", icon: "🌧️" },
    63: { text: "Moderate Rain", icon: "🌧️" },
    65: { text: "Heavy Rain", icon: "🌧️" },
    80: { text: "Rain Showers", icon: "🌦️" },
    81: { text: "Moderate Showers", icon: "🌧️" },
    82: { text: "Violent Showers", icon: "⛈️" },
    95: { text: "Thunderstorm", icon: "⛈️" }
  };

  return weatherMap[code] || { text: "Weather Update", icon: "⛅" };
}

// 3. HELPER: FORMAT TIME (e.g., "2026-11-28T06:24" -> "6:24 AM")
function formatClockTime(isoString) {
  const date = new Date(isoString);
  return date.toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true
  });
}

// 4. MAIN FUNCTION: FETCH LIVE WEATHER FOR ANY CITY
async function loadWeather(city) {
  statusMessageEl.textContent = `Fetching live weather for ${city}...`;

  try {
    // STEP A: Convert city name to latitude & longitude
    const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;
    const geoResponse = await fetch(geoUrl);
    const geoData = await geoResponse.json();

    if (!geoData.results || geoData.results.length === 0) {
      statusMessageEl.textContent = `City "${city}" not found. Please check the spelling and try again.`;
      return;
    }

    const location = geoData.results[0];
    const { name, country, latitude, longitude } = location;

    // STEP B: Fetch live weather, hourly forecast, and 7-day forecast
    const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,weather_code,surface_pressure,wind_speed_10m&hourly=temperature_2m,weather_code,precipitation&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_sum&timezone=auto`;

    const weatherResponse = await fetch(weatherUrl);
    const data = await weatherResponse.json();

    // Save working city
    currentCity = name;
    localStorage.setItem("selectedCity", name);

    // Update Header & Date
    cityNameEl.textContent = `${name}, ${country}`;
    currentDateEl.textContent = new Date().toLocaleDateString("en-IN", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric"
    });

    // Update Current Weather Hero Card
    const currentInfo = getWeatherInfo(data.current.weather_code);
    weatherIconEl.textContent = currentInfo.icon;
    currentTempEl.textContent = `${Math.round(data.current.temperature_2m)}°C`;
    weatherConditionEl.textContent = currentInfo.text;

    // Update Sunrise & Sunset
    sunriseTimeEl.textContent = formatClockTime(data.daily.sunrise[0]);
    sunsetTimeEl.textContent = formatClockTime(data.daily.sunset[0]);

    // Update 4 Key Metric Cards
    humidityValEl.textContent = `${data.current.relative_humidity_2m}%`;
    windValEl.textContent = `${Math.round(data.current.wind_speed_10m)} km/h`;
    pressureValEl.textContent = `${Math.round(data.current.surface_pressure)} hPa`;
    uvValEl.textContent = `${data.daily.uv_index_max[0]}`;

    // Update Next 12 Hours Forecast & Temperature Chart
    renderHourlyForecast(data.hourly);

    // Update 7-Day Forecast & Rainfall Chart
    renderDailyForecast(data.daily);

    statusMessageEl.textContent = "";
  } catch (error) {
    console.error("Weather fetch error:", error);
    statusMessageEl.textContent = "Unable to load weather right now. Please check your internet connection.";
  }
}

// 5. DISPLAY NEXT 12 HOURS + DRAW TEMPERATURE CHART
function renderHourlyForecast(hourly) {
  hourlyContainerEl.innerHTML = "";

  const now = new Date();
  let startIndex = hourly.time.findIndex((timeStr) => new Date(timeStr) >= now);
  if (startIndex === -1) startIndex = 0;

  const hourLabels = [];
  const hourTemps = [];

  for (let i = startIndex; i < startIndex + 12 && i < hourly.time.length; i++) {
    const info = getWeatherInfo(hourly.weather_code[i]);
    const hourLabel = new Date(hourly.time[i]).toLocaleTimeString("en-IN", {
      hour: "numeric",
      hour12: true
    });
    const temp = Math.round(hourly.temperature_2m[i]);

    hourLabels.push(hourLabel);
    hourTemps.push(temp);

    const card = document.createElement("div");
    card.className = "hourly-card";
    card.innerHTML = `
      <span class="hour-time">${hourLabel}</span>
      <span class="hour-icon">${info.icon}</span>
      <span class="hour-temp">${temp}°C</span>
    `;
    hourlyContainerEl.appendChild(card);
  }

  drawTempChart(hourLabels, hourTemps);
}

// 6. DISPLAY 7-DAY FORECAST + DRAW RAINFALL CHART
function renderDailyForecast(daily) {
  dailyContainerEl.innerHTML = "";

  const dayLabels = [];
  const rainAmounts = [];

  for (let i = 0; i < daily.time.length; i++) {
    const info = getWeatherInfo(daily.weather_code[i]);
    const shortDay = i === 0
      ? "Today"
      : new Date(daily.time[i]).toLocaleDateString("en-IN", { weekday: "short" });

    const fullDayLabel = i === 0
      ? "Today"
      : new Date(daily.time[i]).toLocaleDateString("en-IN", {
          weekday: "short",
          day: "numeric",
          month: "short"
        });

    dayLabels.push(shortDay);
    rainAmounts.push(daily.precipitation_sum[i]);

    const row = document.createElement("div");
    row.className = "daily-row";
    row.innerHTML = `
      <span class="day-name">${fullDayLabel}</span>
      <span>${info.icon}</span>
      <span class="day-cond muted-text">${info.text}</span>
      <span class="day-temps">${Math.round(daily.temperature_2m_max[i])}° / ${Math.round(daily.temperature_2m_min[i])}°C</span>
    `;
    dailyContainerEl.appendChild(row);
  }

  drawRainChart(dayLabels, rainAmounts);
}

// 7. DRAW TEMPERATURE LINE CHART (CHART.JS)
function drawTempChart(labels, temps) {
  const ctx = document.getElementById("tempChart").getContext("2d");

  // Clear previous chart before drawing a new one
  if (tempChartInstance) {
    tempChartInstance.destroy();
  }

  tempChartInstance = new Chart(ctx, {
    type: "line",
    data: {
      labels: labels,
      datasets: [{
        label: "Temperature (°C)",
        data: temps,
        borderColor: "#38bdf8",
        backgroundColor: "rgba(56, 189, 248, 0.18)",
        borderWidth: 3,
        tension: 0.4,
        fill: true,
        pointBackgroundColor: "#a855f7",
        pointRadius: 4
      }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { labels: { color: "#f1f5f9" } }
      },
      scales: {
        x: { ticks: { color: "#94a3b8" }, grid: { color: "rgba(255,255,255,0.06)" } },
        y: { ticks: { color: "#94a3b8" }, grid: { color: "rgba(255,255,255,0.06)" } }
      }
    }
  });
}

// 8. DRAW RAINFALL BAR CHART (CHART.JS)
function drawRainChart(labels, rainData) {
  const ctx = document.getElementById("rainChart").getContext("2d");

  if (rainChartInstance) {
    rainChartInstance.destroy();
  }

  rainChartInstance = new Chart(ctx, {
    type: "bar",
    data: {
      labels: labels,
      datasets: [{
        label: "Rainfall (mm)",
        data: rainData,
        backgroundColor: "rgba(168, 85, 247, 0.65)",
        borderColor: "#a855f7",
        borderWidth: 1,
        borderRadius: 6
      }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { labels: { color: "#f1f5f9" } }
      },
      scales: {
        x: { ticks: { color: "#94a3b8" }, grid: { color: "rgba(255,255,255,0.06)" } },
        y: { beginAtZero: true, ticks: { color: "#94a3b8" }, grid: { color: "rgba(255,255,255,0.06)" } }
      }
    }
  });
}

// 9. SEARCH FORM & REFRESH BUTTON EVENTS
if (dashboardSearchForm) {
  dashboardSearchForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const city = dashboardCityInput.value.trim();
    if (city !== "") {
      loadWeather(city);
      dashboardCityInput.value = "";
    }
  });
}

if (refreshBtn) {
  refreshBtn.addEventListener("click", () => {
    loadWeather(currentCity);
  });
}

// 10. LOAD WEATHER AUTOMATICALLY WHEN PAGE OPENS
loadWeather(currentCity);