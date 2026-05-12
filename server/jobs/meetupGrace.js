import { supabase } from '../services/supabase.js';

export const defaultMeetupGraceIntervalMs = 60 * 1000;

export const parseMeetupGraceInterval = (value, fallback = defaultMeetupGraceIntervalMs) => {
  if (value === undefined || value === null || value === '') return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  if (parsed <= 0) return 0;
  return Math.max(parsed, 10 * 1000);
};

export const shouldActivateMeetupGrace = (meetup, now = new Date()) => (
  meetup?.status === 'scheduled'
  && !meetup.grace_timer_start
  && new Date(meetup.scheduled_time).getTime() <= now.getTime()
);

const notifyGraceStarted = async (meetup, transaction) => {
  if (!transaction?.buyer_id || !transaction?.seller_id) return;
  await supabase.from('notifications').insert([
    {
      user_id: transaction.buyer_id,
      type: 'meetup_grace_start',
      title: 'Meetup grace timer started',
      content: 'The 15-minute meetup confirmation window has started.',
      metadata: { transaction_id: transaction.id, meetup_id: meetup.id }
    },
    {
      user_id: transaction.seller_id,
      type: 'meetup_grace_start',
      title: 'Meetup grace timer started',
      content: 'The 15-minute meetup confirmation window has started.',
      metadata: { transaction_id: transaction.id, meetup_id: meetup.id }
    }
  ]);
};

export const activateMeetupGrace = async (meetup, transaction = meetup?.transaction, now = new Date()) => {
  if (!shouldActivateMeetupGrace(meetup, now)) return meetup;

  const graceStart = now.toISOString();
  const { data, error } = await supabase
    .from('meetups')
    .update({ status: 'active', grace_timer_start: graceStart })
    .eq('id', meetup.id)
    .eq('status', 'scheduled')
    .is('grace_timer_start', null)
    .select()
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return meetup;

  await notifyGraceStarted(data, transaction);
  return data;
};

export const activateDueMeetupGraceTimers = async (now = new Date()) => {
  const { data, error } = await supabase
    .from('meetups')
    .select('*, transaction:transactions(id, buyer_id, seller_id, listing_id)')
    .eq('status', 'scheduled')
    .is('grace_timer_start', null)
    .lte('scheduled_time', now.toISOString());

  if (error) throw new Error(error.message);
  const activated = await Promise.all((data || []).map((meetup) => activateMeetupGrace(meetup, meetup.transaction, now)));
  return activated.filter((meetup) => meetup?.status === 'active').length;
};

export const startMeetupGraceJob = ({
  intervalMs = parseMeetupGraceInterval(process.env.MEETUP_GRACE_INTERVAL_MS),
  disabled = process.env.DISABLE_MEETUP_GRACE_JOB === 'true',
  logger = console
} = {}) => {
  if (disabled || intervalMs <= 0) {
    logger.info?.('Meetup grace job disabled');
    return null;
  }

  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      const activated = await activateDueMeetupGraceTimers();
      if (activated > 0) logger.info?.(`Activated ${activated} meetup grace timer(s)`);
    } catch (error) {
      logger.error?.('Meetup grace job failed', error);
    } finally {
      running = false;
    }
  };

  const timer = setInterval(run, intervalMs);
  timer.unref?.();
  run();

  logger.info?.(`Meetup grace job running every ${intervalMs}ms`);
  return {
    run,
    stop: () => clearInterval(timer)
  };
};
