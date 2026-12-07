import { ENV } from '../config/env.js';
import {
  expirePendingBookings,
  markOverdueBookings,
} from '../services/booking.service.js';
import { processDueReminders } from '../services/reminder-dispatcher.service.js';

// Assumes a single server instance; multi-instance deployments would require a distributed lock.
let isWorkerTickRunning = false;
let workerInterval: ReturnType<typeof setInterval> | null = null;

export interface LibraryWorkerTickResult {
  skippedOverlap: boolean;
  expiredCount: number;
  overdueCount: number;
  sentCount: number;
  failedCount: number;
  throttledCount: number;
  reminderIds: string[];
}

export async function runLibraryWorkerTick(
  now = new Date()
): Promise<LibraryWorkerTickResult> {
  if (isWorkerTickRunning) {
    return {
      skippedOverlap: true,
      expiredCount: 0,
      overdueCount: 0,
      sentCount: 0,
      failedCount: 0,
      throttledCount: 0,
      reminderIds: [],
    };
  }

  isWorkerTickRunning = true;
  try {
    const expiredCount = await expirePendingBookings(now);
    const overdueCount = await markOverdueBookings(now);
    const reminderResult = await processDueReminders(now);

    const summary: LibraryWorkerTickResult = {
      skippedOverlap: false,
      expiredCount,
      overdueCount,
      sentCount: reminderResult.sent,
      failedCount: reminderResult.failed,
      throttledCount: reminderResult.throttled,
      reminderIds: reminderResult.reminderIds,
    };

    if (
      expiredCount > 0 ||
      overdueCount > 0 ||
      reminderResult.reminderIds.length > 0
    ) {
      console.log('[LibraryWorker] tick complete', summary);
    }

    return summary;
  } finally {
    isWorkerTickRunning = false;
  }
}

export function startLibraryWorker(): void {
  if (ENV.NODE_ENV === 'test' || process.env.VITEST) {
    return;
  }
  if (workerInterval) {
    return;
  }

  const intervalMs = ENV.REMINDER_WORKER_INTERVAL_SECONDS * 1000;
  workerInterval = setInterval(() => {
    void runLibraryWorkerTick().catch((error) => {
      console.error(
        '[LibraryWorker] tick failed:',
        error instanceof Error ? error.message : 'unknown error'
      );
    });
  }, intervalMs);

  workerInterval.unref?.();
}

export function stopLibraryWorker(): void {
  if (workerInterval) {
    clearInterval(workerInterval);
    workerInterval = null;
  }
}
