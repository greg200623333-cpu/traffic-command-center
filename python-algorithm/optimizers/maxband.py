"""MAXBAND green-wave optimization using MILP (PuLP solver).

Formulation based on Little, Kelson & Gartner (1981):
  Maximize b (bandwidth)
  Subject to: offset constraints + green time constraints
  Decision variables: b, offsets_i, phase_time_i
"""

from typing import Dict, Any, List
import pulp


def optimize_maxband(payload: Dict[str, Any]) -> Dict[str, Any]:
    intersections = payload.get("intersections", [])
    target_speed_kmh = float(payload.get("target_speed_kmh", 40))
    direction = payload.get("direction", "bidirectional")

    if len(intersections) < 2:
        return {
            "common_cycle": 60, "optimized_offsets": [0],
            "bandwidth_pct": 0.0, "bandwidth_meters": 0.0,
            "solver_status": "insufficient_intersections"
        }

    n = len(intersections)
    cycles = [int(ix.get("current_cycle", 60)) for ix in intersections]
    C = max(60, min(180, int(sum(cycles) / len(cycles))))

    # Green splits (fraction of cycle)
    green_fractions = []
    for ix in intersections:
        green_sec = float(ix.get("current_green_seconds", C * 0.4))
        green_fractions.append(min(0.7, max(0.2, green_sec / C)))

    # Travel times between successive intersections (cycles)
    speed_ms = target_speed_kmh / 3.6
    travel_times = []
    cumulative_dist = 0.0
    for i in range(n - 1):
        d = float(intersections[i].get("distance_to_next", 500))
        cumulative_dist += d
        travel_times.append(d / speed_ms / C)  # in units of cycle

    # MILP formulation
    prob = pulp.LpProblem("MAXBAND", pulp.LpMaximize)

    # Variables
    b = pulp.LpVariable("bandwidth", 0, 0.5, pulp.LpContinuous)  # bandwidth fraction
    offsets = [pulp.LpVariable(f"offset_{i}", 0, C - 1, pulp.LpContinuous) for i in range(n)]
    # Phase times: time into cycle when green starts for the arterial direction
    u = [pulp.LpVariable(f"u_{i}", 0, C * (1 - green_fractions[i]), pulp.LpContinuous) for i in range(n)]
    v = [pulp.LpVariable(f"v_{i}", 0, C * green_fractions[i], pulp.LpContinuous) for i in range(n)]

    # Objective: maximize bandwidth
    prob += b

    # Constraints: bandwidth must fit within green time
    for i in range(n):
        prob += b <= green_fractions[i] * C / C  # b ≤ g_i/C
        prob += u[i] >= 0
        prob += v[i] >= 0

    # Offset progression constraints
    for i in range(n - 1):
        tau = travel_times[i]
        prob += offsets[i + 1] - offsets[i] + (u[i + 1] - u[i]) == tau * C
        prob += offsets[i + 1] - offsets[i] - (v[i + 1] - v[i]) == tau * C

    # Solve
    try:
        prob.solve(pulp.PULP_CBC_CMD(msg=False, timeLimit=10))
    except Exception:
        return {
            "common_cycle": C, "optimized_offsets": [0] * n,
            "bandwidth_pct": 0.0, "bandwidth_meters": 0.0,
            "solver_status": "solver_unavailable"
        }

    status = pulp.LpStatus[prob.status]
    if status == "Optimal" or status == "Feasible":
        opt_offsets = [int(pulp.value(off) % C) for off in offsets]
        bw_pct = round(pulp.value(b) * 100, 1)
        bw_meters = cumulative_dist * (bw_pct / 100)

        return {
            "common_cycle": C,
            "optimized_offsets": opt_offsets,
            "bandwidth_pct": bw_pct,
            "bandwidth_meters": round(bw_meters, 1),
            "solver_status": "optimal"
        }

    # Fallback to heuristic if solver fails
    offsets = [0]
    for i in range(n - 1):
        d = float(intersections[i].get("distance_to_next", 500))
        tt = d / speed_ms
        offsets.append(int(tt % C))

    return {
        "common_cycle": C,
        "optimized_offsets": offsets,
        "bandwidth_pct": min(45, max(10, 40 - n * 3)),
        "bandwidth_meters": round(cumulative_dist * 0.3, 1),
        "solver_status": "heuristic_fallback"
    }
