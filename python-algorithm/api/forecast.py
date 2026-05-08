from datetime import datetime, timedelta, timezone
from typing import List, Dict, Any

try:
    from prophet import Prophet
    HAS_PROPHET = True
except ImportError:
    HAS_PROPHET = False


def forecast_traffic(records: List[Dict[str, Any]], horizon_hours: int = 24) -> Dict[str, Any]:
    if not records or len(records) < 24:
        return {"error": "Insufficient data (need >= 24 records)", "horizon": [], "predictions": []}

    MAX_INPUT = 1000
    if len(records) > MAX_INPUT:
        records = sorted(records, key=lambda r: r.get("recorded_at", ""))[-MAX_INPUT:]

    timestamps = [r["recorded_at"] for r in records]
    flows = [r["flow_rate"] for r in records]

    if HAS_PROPHET:
        try:
            return _forecast_prophet(timestamps, flows, horizon_hours)
        except Exception as e:
            print(f"[Prophet] fit() failed: {e}, falling back to MA")
    return _forecast_ma(timestamps, flows, horizon_hours)


def _forecast_prophet(timestamps: List[str], flows: List[float], horizon: int) -> Dict[str, Any]:
    import pandas as pd

    df = pd.DataFrame({"ds": pd.to_datetime(timestamps).tz_localize(None), "y": flows})

    model = Prophet(
        daily_seasonality=True,
        weekly_seasonality=True,
        changepoint_prior_scale=0.05,
    )
    model.fit(df)

    future = model.make_future_dataframe(periods=horizon, freq="h")
    forecast = model.predict(future)

    predictions = forecast.tail(horizon)[["ds", "yhat", "yhat_lower", "yhat_upper"]].to_dict("records")
    return {
        "method": "prophet",
        "horizon": [
            {"timestamp": p["ds"].isoformat(), "predicted": round(p["yhat"]),
             "lower": round(p["yhat_lower"]), "upper": round(p["yhat_upper"])}
            for p in predictions
        ],
        "predictions": [round(p["yhat"]) for p in predictions],
    }


def _forecast_ma(timestamps: List[str], flows: List[float], horizon: int) -> Dict[str, Any]:
    sorted_pairs = sorted(zip(timestamps, flows), key=lambda x: x[0])
    sorted_ts = [p[0] for p in sorted_pairs]
    sorted_flows = [p[1] for p in sorted_pairs]

    hourly_vals: dict[str, list[float]] = {}
    for ts, flow in sorted_pairs:
        try:
            dt = datetime.fromisoformat(ts.replace("Z", "+00:00"))
            h = dt.strftime("%H")
        except (ValueError, IndexError):
            continue
        hourly_vals.setdefault(h, []).append(flow)

    avg_by_hour = {h: sum(v) / len(v) for h, v in hourly_vals.items()}

    now_ts = datetime.now(timezone.utc)
    cut_72h = now_ts - timedelta(hours=72)
    recent_in_window = [(ts, f) for ts, f in sorted_pairs if ts >= cut_72h.isoformat()]
    if recent_in_window:
        total_weight = 0.0
        weighted_sum = 0.0
        for ts_str, flow in recent_in_window:
            try:
                record_ts = datetime.fromisoformat(ts_str.replace("Z", "+00:00"))
                hours_ago = max(0.5, (now_ts - record_ts).total_seconds() / 3600.0)
                w = max(0.1, 72.0 - hours_ago) / 72.0
                weighted_sum += flow * w
                total_weight += w
            except ValueError:
                continue
        global_avg = weighted_sum / total_weight if total_weight > 0 else 500.0
    else:
        global_avg = 500.0

    predictions = []
    now = datetime.now(timezone.utc)
    for i in range(horizon):
        future_ts = now + timedelta(hours=i + 1)
        h_key = future_ts.strftime("%H")
        pred = avg_by_hour.get(h_key, global_avg)
        predictions.append({
            "timestamp": future_ts.isoformat(),
            "predicted": round(pred),
            "lower": round(pred * 0.8),
            "upper": round(pred * 1.2),
        })

    return {
        "method": "moving_average_fallback",
        "horizon": predictions,
        "predictions": [p["predicted"] for p in predictions],
    }
