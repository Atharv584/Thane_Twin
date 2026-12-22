import json
import os
import sys
from datetime import datetime, timedelta
import joblib
import pandas as pd

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELS_DIR = os.path.join(BASE_DIR, "thane_ml_models")
DB_PATH = os.path.join(BASE_DIR, "data", "telemetry.json")


def main():
    days = 1
    if len(sys.argv) > 1:
        try:
            days = max(1, min(365, int(sys.argv[1])))
        except ValueError:
            days = 1

    with open(DB_PATH, "r", encoding="utf-8") as f:
        db = json.load(f)

    rows = db.get("rows", [])
    if not rows:
        raise RuntimeError("No telemetry rows found in data/telemetry.json")

    latest = rows[0]
    current_date = datetime.strptime(latest["date"], "%Y-%m-%d")

    with open(os.path.join(MODELS_DIR, "feature_columns.json"), "r", encoding="utf-8") as f:
        feature_cols = json.load(f)

    m_aqi = joblib.load(os.path.join(MODELS_DIR, "model_aqi.joblib"))
    m_temp = joblib.load(os.path.join(MODELS_DIR, "model_temp.joblib"))
    m_rain = joblib.load(os.path.join(MODELS_DIR, "model_rain.joblib"))
    m_risk = joblib.load(os.path.join(MODELS_DIR, "model_rain_risk.joblib"))

    lag_state = {
        "tempMin_lag1": latest.get("tempMin") or 22.0,
        "tempMax_lag1": latest.get("tempMax") or 32.0,
        "rainMm_lag1": latest.get("rainMm") or 0.0,
        "humidityPct_lag1": latest.get("humidityPct") or 65.0,
        "pressureHpa_lag1": latest.get("pressureHpa") or 1012.0,
        "windMaxKmh_lag1": latest.get("windMaxKmh") or 10.0,
        "aqi_lag1": latest.get("aqi") or 50.0,
    }

    forecasts = []
    for step in range(1, days + 1):
        target_date = current_date + timedelta(days=step)
        features = {
            "month": target_date.month,
            "day_of_week": target_date.weekday(),
            "is_weekend_or_holiday": 1 if target_date.weekday() >= 5 else 0,
            **lag_state,
        }

        X = pd.DataFrame([[features[c] for c in feature_cols]], columns=feature_cols)

        pred_aqi = max(0, round(float(m_aqi.predict(X)[0]), 1))
        pred_temp = round(float(m_temp.predict(X)[0]), 1)
        pred_rain = max(0.0, round(float(m_rain.predict(X)[0]), 2))
        pred_risk = int(m_risk.predict(X)[0])

        forecasts.append(
            {
                "predictedDate": target_date.strftime("%Y-%m-%d"),
                "aqi": pred_aqi,
                "tempMax": pred_temp,
                "rainMm": pred_rain,
                "heavyRainRisk": bool(pred_risk),
            }
        )

        # Feed predictions into next day's lag1
        lag_state["aqi_lag1"] = pred_aqi
        lag_state["tempMax_lag1"] = pred_temp
        lag_state["rainMm_lag1"] = pred_rain

    print(
        json.dumps(
            {
                "basedOnDate": latest["date"],
                "days": days,
                "forecasts": forecasts,
            }
        )
    )


if __name__ == "__main__":
    main()
