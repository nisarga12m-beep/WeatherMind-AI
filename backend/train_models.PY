import os
import requests
import pandas as pd
import joblib
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestRegressor, RandomForestClassifier
from sklearn.metrics import mean_absolute_error, accuracy_score

# 1. FETCH 1 YEAR OF REAL HISTORICAL WEATHER DATA (BENGALURU) FROM OPEN-METEO
print("Fetching 1 year of historical weather data from Open-Meteo...")

url = (
    "https://archive-api.open-meteo.com/v1/archive"
    "?latitude=12.9716&longitude=77.5946"
    "&start_date=2025-11-01&end_date=2026-11-01"
    "&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max"
    "&timezone=auto"
)

response = requests.get(url, timeout=15)
data = response.json()

# Convert JSON into a Pandas DataFrame (like an Excel table)
df = pd.DataFrame({
    "date": data["daily"]["time"],
    "temp_max": data["daily"]["temperature_2m_max"],
    "temp_min": data["daily"]["temperature_2m_min"],
    "precipitation": data["daily"]["precipitation_sum"],
    "wind_max": data["daily"]["wind_speed_10m_max"],
})

# Drop any missing rows
df = df.dropna().reset_index(drop=True)

# 2. CREATE TARGET COLUMNS (WHAT WE WANT TO PREDICT FOR TOMORROW)
# Shift(-1) pulls tomorrow's values onto today's row
df["next_day_temp_max"] = df["temp_max"].shift(-1)
df["will_rain_tomorrow"] = (df["precipitation"].shift(-1) > 0.5).astype(int)

# Remove the last row since it has no "tomorrow"
df = df.dropna().reset_index(drop=True)

# Features (Today's weather)
features = ["temp_max", "temp_min", "precipitation", "wind_max"]
X = df[features]

# Targets (Tomorrow's weather)
y_temp = df["next_day_temp_max"]
y_rain = df["will_rain_tomorrow"]

# 3. SPLIT DATA INTO TRAINING (80%) AND TESTING (20%)
X_train, X_test, y_temp_train, y_temp_test = train_test_split(
    X, y_temp, test_size=0.2, random_state=42
)
_, _, y_rain_train, y_rain_test = train_test_split(
    X, y_rain, test_size=0.2, random_state=42
)

# 4. TRAIN MODEL 1: TEMPERATURE PREDICTION (REGRESSION)
print("Training Temperature Prediction model (Random Forest Regressor)...")
temp_model = RandomForestRegressor(n_estimators=100, random_state=42)
temp_model.fit(X_train, y_temp_train)

temp_preds = temp_model.predict(X_test)
mae = mean_absolute_error(y_temp_test, temp_preds)
print(f"Temperature Model Mean Absolute Error (MAE): {mae:.2f}°C")

# 5. TRAIN MODEL 2: RAINFALL PREDICTION (CLASSIFICATION)
print("Training Rainfall Prediction model (Random Forest Classifier)...")
rain_model = RandomForestClassifier(n_estimators=100, random_state=42)
rain_model.fit(X_train, y_rain_train)

rain_preds = rain_model.predict(X_test)
accuracy = accuracy_score(y_rain_test, rain_preds) * 100
print(f"Rainfall Model Accuracy: {accuracy:.1f}%")

# 6. SAVE BOTH MODELS TO backend/models/
models_dir = os.path.join("backend", "models")
os.makedirs(models_dir, exist_ok=True)

joblib.dump(temp_model, os.path.join(models_dir, "temp_model.pkl"))
joblib.dump(rain_model, os.path.join(models_dir, "rain_model.pkl"))

print("Success! Models saved to backend/models/temp_model.pkl and rain_model.pkl")