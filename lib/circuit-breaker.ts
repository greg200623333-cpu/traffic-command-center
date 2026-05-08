export type CircuitState = "closed" | "open" | "half-open";

export interface CircuitBreakerOptions {
  failureThreshold: number;
  recoveryTimeoutMs: number;
  halfOpenMaxCalls: number;
}

const DEFAULT_OPTIONS: CircuitBreakerOptions = {
  failureThreshold: 5,
  recoveryTimeoutMs: 30000,
  halfOpenMaxCalls: 3,
};

class CircuitBreakerInstance {
  state: CircuitState = "closed";
  failures = 0;
  successCount = 0;
  nextAttempt = 0;
  halfOpenCalls = 0;
  private options: CircuitBreakerOptions;

  constructor(options: Partial<CircuitBreakerOptions> = {}) {
    this.options = { ...DEFAULT_OPTIONS, ...options };
  }

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (this.state === "open") {
      if (Date.now() < this.nextAttempt) {
        throw new CircuitBreakerOpenError("Circuit breaker is OPEN");
      }
      this.state = "half-open";
      this.halfOpenCalls = 0;
      this.successCount = 0;
    }

    if (this.state === "half-open") {
      this.halfOpenCalls++;
      if (this.halfOpenCalls > this.options.halfOpenMaxCalls) {
        throw new CircuitBreakerOpenError("Circuit breaker is HALF-OPEN (max probe calls reached)");
      }
    }

    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (err) {
      this.onFailure();
      throw err;
    }
  }

  private onSuccess() {
    if (this.state === "half-open") {
      this.successCount++;
      if (this.successCount >= this.options.halfOpenMaxCalls) {
        this.reset();
      }
    } else {
      this.failures = Math.max(0, this.failures - 1);
    }
  }

  private onFailure() {
    this.failures++;
    if (this.state === "half-open") {
      this.trip();
      return;
    }
    if (this.failures >= this.options.failureThreshold) {
      this.trip();
    }
  }

  private trip() {
    this.state = "open";
    this.nextAttempt = Date.now() + this.options.recoveryTimeoutMs;
    this.successCount = 0;
  }

  private reset() {
    this.state = "closed";
    this.failures = 0;
    this.successCount = 0;
    this.halfOpenCalls = 0;
  }

  getState(): CircuitState {
    return this.state;
  }
}

export class CircuitBreakerOpenError extends Error {
  constructor(message = "Circuit breaker is OPEN") {
    super(message);
    this.name = "CircuitBreakerOpenError";
  }
}

const breakers: Map<string, CircuitBreakerInstance> = new Map();

export function getCircuitBreaker(
  name: string,
  options?: Partial<CircuitBreakerOptions>
): CircuitBreakerInstance {
  if (!breakers.has(name)) {
    breakers.set(name, new CircuitBreakerInstance(options));
  }
  return breakers.get(name)!;
}

export async function withCircuitBreaker<T>(
  name: string,
  fn: () => Promise<T>,
  options?: Partial<CircuitBreakerOptions>
): Promise<T> {
  const breaker = getCircuitBreaker(name, options);
  return breaker.execute(fn);
}
