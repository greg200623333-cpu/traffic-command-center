"""Traffic signal control environment for RL training.

Models a single 4-way intersection with time-varying vehicle arrivals.
State: [queue_N, queue_S, queue_E, queue_W] normalized by max_queue
Action: 0 = NS green / 1 = EW green
Reward: -total_queue - switching_penalty
"""

import numpy as np
from typing import Tuple

SATURATION_FLOW = 120          # max vehicles departing per 10-min step (green)
MAX_QUEUE = 120                 # queue truncation for state normalization
SWITCHING_PENALTY = 0.0        # penalty for changing signal phase
YELLOW_STEPS = 1               # inter-green safety interval
MIN_GREEN = 3                  # minimum green duration in steps

# Hourly arrival rate multipliers (0 = midnight, 12 = noon, etc.)
# Based on real Tongzhou arterial data from mock-engine
HOURLY_DEMAND = np.array([
    0.05, 0.03, 0.02, 0.02, 0.03, 0.10,   # 0-5
    0.40, 0.85, 1.00, 0.80, 0.55, 0.50,   # 6-11
    0.50, 0.55, 0.60, 0.65, 0.70, 0.95,   # 12-17
    1.00, 0.80, 0.50, 0.30, 0.15, 0.08,   # 18-23
], dtype=np.float32)

class TrafficIntersection:
    """Single intersection with N/S/E/W approaches and signal control."""

    def __init__(self, base_arrival: float = 50.0, seed: int = 42):
        self.rng = np.random.default_rng(seed)
        self.base_arrival = base_arrival    # vehicles per step at demand=1.0
        self.queues = np.zeros(4, dtype=np.float32)  # N, S, E, W
        self.current_phase = 0              # 0=NS, 1=EW
        self.steps_in_phase = 0
        self.step_count = 0
        self.total_served = 0
        self.total_arrived = 0
        self.phase_switches = 0

    def _arrival_rate(self, step: int) -> float:
        hour = (step % 144) // 6            # 144 steps/day, 6 steps/hour
        return HOURLY_DEMAND[hour] * self.base_arrival

    def _departures(self, phase: int) -> np.ndarray:
        """Vehicles that can depart in each direction under given phase."""
        if phase == 0:  # NS green
            pattern = np.array([1, 1, 0, 0], dtype=np.float32)
        else:           # EW green
            pattern = np.array([0, 0, 1, 1], dtype=np.float32)
        max_depart = pattern * SATURATION_FLOW
        return np.minimum(self.queues, max_depart)

    def step(self, action: int) -> Tuple[np.ndarray, float, bool, dict]:
        """Execute one 10-minute step. Returns (state, reward, done, info)."""
        # Phase change logic with minimum green
        force_hold = self.steps_in_phase < MIN_GREEN
        will_switch = (not force_hold and action != self.current_phase and self.steps_in_phase >= MIN_GREEN)
        switching_cost = SWITCHING_PENALTY if will_switch else 0.0

        if will_switch:
            self.current_phase = action
            self.steps_in_phase = 0
            self.phase_switches += 1

        # Vehicle arrivals
        rate = self._arrival_rate(self.step_count)
        arrivals = self.rng.poisson(rate, size=4).astype(np.float32)
        hour_of_day = (self.step_count % 144) // 6
        if 7 <= hour_of_day <= 9:
            arrivals = arrivals * np.array([0.7, 1.3, 0.7, 1.3], dtype=np.float32)
        elif 17 <= hour_of_day <= 19:
            arrivals = arrivals * np.array([1.3, 0.7, 1.3, 0.7], dtype=np.float32)

        self.queues += arrivals
        self.total_arrived += arrivals.sum()

        # Vehicle departures
        departures = self._departures(self.current_phase)
        self.queues -= departures
        self.queues = np.maximum(self.queues, 0.0)
        self.total_served += departures.sum()

        # Reward: throughput minus queue pressure minus switching cost
        total_queue = self.queues.sum()
        throughput_bonus = departures.sum() * 0.5
        queue_penalty = total_queue * 1.0
        reward = throughput_bonus - queue_penalty - switching_cost

        # State: normalized queues
        state = self.queues / MAX_QUEUE

        self.step_count += 1
        self.steps_in_phase += 1
        done = self.step_count >= 144  # one day

        info = {
            "queues": self.queues.copy(),
            "phase": self.current_phase,
            "arrivals": arrivals.sum(),
            "departures": departures.sum(),
            "switches": self.phase_switches,
            "total_served": self.total_served,
        }
        return state.astype(np.float32), float(reward), done, info

    def reset(self) -> np.ndarray:
        self.queues = np.zeros(4, dtype=np.float32)
        self.current_phase = 0
        self.steps_in_phase = 0
        self.step_count = 0
        self.total_served = 0
        self.total_arrived = 0
        self.phase_switches = 0
        return self.queues / MAX_QUEUE

    def fixed_time_baseline(self, ns_green_sec: int = 60, ew_green_sec: int = 30) -> dict:
        """Run full day with fixed-time control. Returns summary stats."""
        self.reset()
        cycle = ns_green_sec // 10 + ew_green_sec // 10
        total_reward = 0.0
        total_queue_sum = 0.0
        max_queues = np.zeros(4)

        for step in range(144):
            phase_in_cycle = step % cycle
            action = 0 if phase_in_cycle < (ns_green_sec // 10) else 1
            _, reward, _, info = self.step(action)
            total_reward += reward
            total_queue_sum += info["queues"].sum()
            max_queues = np.maximum(max_queues, info["queues"])

        return {
            "total_reward": total_reward,
            "avg_queue": total_queue_sum / 144,
            "max_queue": max_queues.max(),
            "total_served": self.total_served,
            "switches": self.phase_switches,
            "policy": "fixed_time",
        }

    def webster_baseline(self, ns_flow: float = 800, ew_flow: float = 500) -> dict:
        """Webster's optimal cycle + split formula.

        C_opt = (1.5*L + 5) / (1 - sum(y_i))
        where L = lost time per phase, y_i = flow / saturation_flow
        """
        L = 4 * 2  # 4 phases × 2s lost time
        y_ns = ns_flow / (SATURATION_FLOW * 6)  # per-hour
        y_ew = ew_flow / (SATURATION_FLOW * 6)
        Y = y_ns + y_ew
        if Y >= 1.0:
            Y = 0.9
        c_opt = int((1.5 * L + 5) / (1 - Y))
        c_opt = max(40, min(180, c_opt))  # bound [40s, 180s]

        g_ns = int((c_opt - L) * y_ns / Y) if Y > 0 else c_opt // 2
        g_ew = c_opt - L - g_ns
        g_ns = max(15, g_ns)
        g_ew = max(15, g_ew)

        return self.fixed_time_baseline(ns_green_sec=g_ns, ew_green_sec=g_ew)
