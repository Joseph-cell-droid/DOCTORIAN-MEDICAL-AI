export interface BackgroundJob {
  id: string;
  type: 'duplicate_scan' | 'critical_lab_notify' | 'audit_seal' | 'sync_replay';
  payload: Record<string, unknown>;
  createdAt: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  attempts: number;
  error?: string;
}

type JobHandler = (job: BackgroundJob) => Promise<void>;

class AsyncJobProcessor {
  private queue: BackgroundJob[] = [];
  private handlers = new Map<string, JobHandler>();
  private processing = false;
  public processedCount = 0;
  public failedCount = 0;

  register(type: BackgroundJob['type'], handler: JobHandler) {
    this.handlers.set(type, handler);
  }

  enqueue(type: BackgroundJob['type'], payload: Record<string, unknown>): BackgroundJob {
    const job: BackgroundJob = {
      id: `job-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      type,
      payload,
      createdAt: new Date().toISOString(),
      status: 'queued',
      attempts: 0
    };
    this.queue.push(job);
    if (!this.processing) {
      setImmediate(() => void this.drain());
    }
    return job;
  }

  private async drain() {
    if (this.processing) return;
    this.processing = true;
    try {
      while (this.queue.length > 0) {
        const job = this.queue.shift()!;
        const handler = this.handlers.get(job.type);
        if (!handler) {
          this.processedCount += 1;
          continue;
        }
        job.status = 'processing';
        job.attempts += 1;
        try {
          await handler(job);
          job.status = 'completed';
          this.processedCount += 1;
        } catch (err: any) {
          job.status = 'failed';
          job.error = err?.message || 'Unknown worker failure';
          this.failedCount += 1;
        }
      }
    } finally {
      this.processing = false;
    }
  }

  getMetrics() {
    return {
      queued: this.queue.length,
      processing: this.processing,
      processedCount: this.processedCount,
      failedCount: this.failedCount
    };
  }
}

export const ehrJobQueue = new AsyncJobProcessor();
