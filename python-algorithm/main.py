import os
from fastapi import FastAPI, HTTPException, Depends, Header
from fastapi.middleware.cors import CORSMiddleware

from optimizers.maxband import optimize_maxband
from optimizers.regional import optimize_regional
from bridge.sumo import run_sumo_simulation
from api.forecast import forecast_traffic
from rl.tabular_train import discretize, QUEUE_BINS, evaluate_policy
from rl.q_network import QNetwork
import json
import numpy as np
from pathlib import Path

ALLOWED_ORIGINS = os.getenv("ALLOWED_ORIGINS", "http://localhost:3000").split(",")
ALGO_SECRET = os.getenv("ALGO_SECRET", "shumai-algo-secret-change-in-prod")

app = FastAPI(title="数脉交管算法微服务", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["POST", "GET"],
    allow_headers=["Content-Type", "X-Algo-Secret"],
)

async def verify_algo_secret(x_algo_secret: str = Header(default="")):
    if ALGO_SECRET and x_algo_secret != ALGO_SECRET:
        raise HTTPException(status_code=401, detail="Unauthorized")
    return True

@app.get("/health")
def health_check():
    return {"status": "healthy"}

@app.post("/optimize/maxband", dependencies=[Depends(verify_algo_secret)])
def maxband_endpoint(payload: dict):
    if not isinstance(payload.get("intersections"), list) or len(payload["intersections"]) < 2:
        raise HTTPException(status_code=400, detail="intersections must be a list with at least 2 elements")
    try:
        result = optimize_maxband(payload)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail="MAXBAND optimization failed")

@app.post("/optimize/regional", dependencies=[Depends(verify_algo_secret)])
def regional_endpoint(payload: dict):
    if not isinstance(payload.get("intersection_ids"), list) or len(payload["intersection_ids"]) < 2:
        raise HTTPException(status_code=400, detail="intersection_ids must be a list with at least 2 elements")
    try:
        result = optimize_regional(payload)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail="Regional optimization failed")

@app.post("/simulate/sumo", dependencies=[Depends(verify_algo_secret)])
def sumo_endpoint(payload: dict):
    try:
        result = run_sumo_simulation(payload)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail="SUMO simulation failed")

@app.post("/forecast/traffic", dependencies=[Depends(verify_algo_secret)])
def forecast_endpoint(payload: dict):
    records = payload.get("records", [])
    horizon = payload.get("horizon_hours", 24)
    if not isinstance(records, list):
        raise HTTPException(status_code=400, detail="records must be a list")
    try:
        return forecast_traffic(records, horizon)
    except Exception as e:
        raise HTTPException(status_code=500, detail="Traffic forecast failed")

_Q_TABLE = None
_Q_TABLE_PATH = Path(__file__).parent / "rl" / "models" / "q_table.json"

def _load_q_table():
    global _Q_TABLE
    if _Q_TABLE is None:
        if _Q_TABLE_PATH.exists():
            with open(_Q_TABLE_PATH) as f:
                _Q_TABLE = np.array(json.load(f), dtype=np.float32)
        else:
            _Q_TABLE = np.zeros((5**4, 2), dtype=np.float32)
    return _Q_TABLE

@app.get("/optimize/rl-signal/status")
def rl_signal_status():
    """Return RL model status and baseline comparison results."""
    Q = _load_q_table()
    baseline_path = Path(__file__).parent / "rl" / "models" / "baseline_comparison.json"
    model_exists = _Q_TABLE_PATH.exists()

    comparison = None
    if baseline_path.exists():
        with open(baseline_path) as f:
            comparison = json.load(f)

    return {
        "model_trained": model_exists,
        "state_space": "5^4 = 625 discrete states",
        "algorithm": "Tabular Q-learning",
        "baseline_comparison": comparison,
    }

@app.post("/optimize/rl-signal", dependencies=[Depends(verify_algo_secret)])
def rl_signal_endpoint(payload: dict):
    """Get RL-optimized signal phase for current queue state."""
    queues = payload.get("queues", [0, 0, 0, 0])
    if not isinstance(queues, list) or len(queues) != 4:
        raise HTTPException(status_code=400, detail="queues must be [N, S, E, W]")

    Q = _load_q_table()
    state = discretize(np.array(queues, dtype=np.float32))
    action = int(np.argmax(Q[state]))
    q_values = Q[state].tolist()

    return {
        "action": "NS_GREEN" if action == 0 else "EW_GREEN",
        "action_id": action,
        "q_values": {"ns_green": q_values[0], "ew_green": q_values[1]},
        "state_bucket": state,
        "input_queues": queues,
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
