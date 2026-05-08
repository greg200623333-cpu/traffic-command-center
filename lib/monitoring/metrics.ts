type MetricValue = number;

interface CounterRecord {
  value: number;
  lastUpdated: number;
}

interface HistogramRecord {
  sum: number;
  count: number;
  buckets: Record<string, number>;
}

const counters: Map<string, CounterRecord> = new Map();
const histograms: Map<string, HistogramRecord> = new Map();
const gauges: Map<string, number> = new Map();

export function incrementCounter(name: string, labels: Record<string, string> = {}, value = 1): void {
  const key = formatKey(name, labels);
  const existing = counters.get(key);
  if (existing) {
    existing.value += value;
    existing.lastUpdated = Date.now();
  } else {
    counters.set(key, { value, lastUpdated: Date.now() });
  }
}

export function recordHistogram(name: string, value: number, labels: Record<string, string> = {}, buckets: number[] = [50, 100, 200, 500, 1000, 2000, 5000]): void {
  const key = formatKey(name, labels);
  const existing = histograms.get(key);
  if (existing) {
    existing.sum += value;
    existing.count += 1;
  } else {
    histograms.set(key, { sum: value, count: 1, buckets: {} });
  }
  const record = histograms.get(key)!;
  for (const b of buckets) {
    const bKey = String(b);
    if (value <= b) {
      record.buckets[bKey] = (record.buckets[bKey] || 0) + 1;
    }
  }
}

export function setGauge(name: string, value: number, labels: Record<string, string> = {}): void {
  const key = formatKey(name, labels);
  gauges.set(key, value);
}

function formatKey(name: string, labels: Record<string, string>): string {
  const labelStr = Object.entries(labels)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}="${v}"`)
    .join(",");
  return labelStr ? `${name}{${labelStr}}` : name;
}

export function exposePrometheusFormat(): string {
  const lines: string[] = [];

  lines.push("# HELP http_requests_total Total HTTP requests");
  lines.push("# TYPE http_requests_total counter");
  for (const [key, rec] of counters.entries()) {
    if (key.startsWith("http_requests")) {
      lines.push(`${key} ${rec.value}`);
    }
  }

  lines.push("# HELP http_request_duration_ms HTTP request duration in milliseconds");
  lines.push("# TYPE http_request_duration_ms histogram");
  for (const [key, rec] of histograms.entries()) {
    if (key.startsWith("http_request_duration")) {
      lines.push(`${key}_sum ${rec.sum}`);
      lines.push(`${key}_count ${rec.count}`);
      for (const [b, v] of Object.entries(rec.buckets)) {
        lines.push(`${key}_bucket{le="${b}"} ${v}`);
      }
    }
  }

  lines.push("# HELP active_connections Current active connections");
  lines.push("# TYPE active_connections gauge");
  for (const [key, val] of gauges.entries()) {
    lines.push(`${key} ${val}`);
  }

  lines.push("# HELP signal_timing_plans_total Total signal timing plans generated");
  lines.push("# TYPE signal_timing_plans_total counter");
  for (const [key, rec] of counters.entries()) {
    if (key.startsWith("signal_timing_plans")) {
      lines.push(`${key} ${rec.value}`);
    }
  }

  lines.push("# HELP priority_events_total Total priority events triggered");
  lines.push("# TYPE priority_events_total counter");
  for (const [key, rec] of counters.entries()) {
    if (key.startsWith("priority_events")) {
      lines.push(`${key} ${rec.value}`);
    }
  }

  return lines.join("\n");
}

export function getMetricsSnapshot(): {
  counters: Record<string, number>;
  histograms: Record<string, { sum: number; count: number; buckets: Record<string, number> }>;
  gauges: Record<string, number>;
} {
  const c: Record<string, number> = {};
  const h: Record<string, { sum: number; count: number; buckets: Record<string, number> }> = {};
  const g: Record<string, number> = {};
  for (const [k, v] of counters.entries()) c[k] = v.value;
  for (const [k, v] of histograms.entries()) h[k] = { sum: v.sum, count: v.count, buckets: v.buckets };
  for (const [k, v] of gauges.entries()) g[k] = v;
  return { counters: c, histograms: h, gauges: g };
}
