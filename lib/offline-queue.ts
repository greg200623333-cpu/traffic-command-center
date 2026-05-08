//

import * as fs from "fs";
import * as path from "path";

const WAL_PATH = process.env.OFFLINE_WAL_PATH || "/data/shumai-offline-wal.json";

interface QueuedWrite {
  table: string;
  payload: Record<string, unknown>;
  timestamp: number;
}

class OfflineWriteQueue {
  private queue: QueuedWrite[] = [];
  private maxSize: number;
  private lastFlushTime = 0;
  private readonly flushCooldownMs = 30_000;

  constructor(maxSize = 1000) {
    this.maxSize = maxSize;
    this.recover();
  }

  private walPath(): string {
    return WAL_PATH;
  }

  private recover(): void {
    try {
      if (fs.existsSync(this.walPath())) {
        const raw = fs.readFileSync(this.walPath(), "utf-8");
        const lines = raw.split("\n").filter(Boolean);
        this.queue = lines.map((l) => JSON.parse(l) as QueuedWrite);
        if (this.queue.length > 0) {
          console.log(`[OfflineQueue] 从 WAL 恢复 ${this.queue.length} 条待写入记录`);
        }
      }
    } catch (err) {
      console.error("[OfflineQueue] WAL 恢复失败:", err);
    }
  }

  private appendWAL(item: QueuedWrite): void {
    try {
      const dir = path.dirname(this.walPath());
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      const line = JSON.stringify(item) + "\n";
      const tmpPath = this.walPath() + ".tmp";
      fs.appendFileSync(this.walPath(), line, "utf-8");
    } catch (writeErr) {
      console.error("[OfflineQueue] WAL append failed:", writeErr instanceof Error ? writeErr.message : String(writeErr));
    }
  }

  private truncateWAL(): void {
    try {
      fs.writeFileSync(this.walPath(), "", "utf-8");
    } catch (err) {
      console.error("[OfflineQueue] WAL 清空失败:", err);
    }
  }

  enqueue(table: string, payload: Record<string, unknown>): void {
    if (this.queue.length >= this.maxSize) {
      this.queue.shift();
    }
    const item: QueuedWrite = { table, payload, timestamp: Date.now() };
    this.queue.push(item);
    this.appendWAL(item);
  }

  size(): number {
    return this.queue.length;
  }

  async flush(
    supabaseWrite: (table: string, payload: Record<string, unknown>) => Promise<void>
  ): Promise<number> {
    if (this.queue.length === 0) return 0;

    const now = Date.now();
    if (now - this.lastFlushTime < this.flushCooldownMs && this.queue.length < 100) {
      return 0;
    }
    this.lastFlushTime = now;

    const batch = [...this.queue];
    this.queue = [];
    let succeeded = 0;
    for (const item of batch) {
      try {
        await supabaseWrite(item.table, item.payload);
        succeeded++;
      } catch (err) {
        console.error("[OfflineQueue] 写入失败，重回队列:", err);
        this.queue.push(item);
      }
    }
    if (this.queue.length === 0) {
      this.truncateWAL();
    } else if (this.queue.length !== batch.length) {
      try {
        fs.writeFileSync(
          this.walPath(),
          this.queue.map((q) => JSON.stringify(q)).join("\n") + "\n",
          "utf-8"
        );
      } catch (err) {
        console.error("[OfflineQueue] WAL 重写失败:", err);
      }
    }
    return succeeded;
  }

  async tryLazyFlush(
    writer: (table: string, payload: Record<string, unknown>) => Promise<void>
  ): Promise<void> {
    if (this.queue.length === 0) return;
    await this.flush(writer);
  }
}

export const offlineQueue = new OfflineWriteQueue(1000);
