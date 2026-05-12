import { supabase } from '../services/supabase.js';
import { recalculateAllTrustScores } from '../utils/trustScore.js';

export const defaultReleaseIntervalMs = 60 * 1000;

export const parseReleaseInterval = (value, fallback = defaultReleaseIntervalMs) => {
  if (value === undefined || value === null || value === '') return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  if (parsed <= 0) return 0;
  return Math.max(parsed, 10 * 1000);
};

export const releaseExpiredReturnWindows = async () => {
  const { data, error } = await supabase.rpc('release_expired_return_windows');
  if (error) throw new Error(error.message);

  const released = Number(data || 0);
  if (released > 0) await recalculateAllTrustScores();
  return released;
};

export const startReturnWindowReleaseJob = ({
  intervalMs = parseReleaseInterval(process.env.RETURN_WINDOW_RELEASE_INTERVAL_MS),
  disabled = process.env.DISABLE_RETURN_WINDOW_RELEASE_JOB === 'true',
  logger = console
} = {}) => {
  if (disabled || intervalMs <= 0) {
    logger.info?.('Return-window release job disabled');
    return null;
  }

  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      const released = await releaseExpiredReturnWindows();
      if (released > 0) logger.info?.(`Released ${released} expired return window(s)`);
    } catch (error) {
      logger.error?.('Return-window release job failed', error);
    } finally {
      running = false;
    }
  };

  const timer = setInterval(run, intervalMs);
  timer.unref?.();
  run();

  logger.info?.(`Return-window release job running every ${intervalMs}ms`);
  return {
    run,
    stop: () => clearInterval(timer)
  };
};
