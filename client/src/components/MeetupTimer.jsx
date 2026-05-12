import { useEffect, useState } from 'react';

const MeetupTimer = ({ startTime, durationMinutes = 15, onExpire }) => {
  const [remaining, setRemaining] = useState(0);

  useEffect(() => {
    const tick = () => {
      const end = new Date(startTime).getTime() + durationMinutes * 60 * 1000;
      const left = Math.max(0, end - Date.now());
      setRemaining(left);
      if (left === 0) onExpire?.();
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [startTime, durationMinutes, onExpire]);

  const minutes = Math.floor(remaining / 60000);
  const seconds = Math.floor((remaining % 60000) / 1000);
  const expired = remaining === 0;

  return (
    <div className={`timer-box ${expired ? 'expired' : ''}`}>
      <span>{expired ? 'Grace period expired' : 'Grace period active'}</span>
      {!expired && <strong>{String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}</strong>}
    </div>
  );
};

export default MeetupTimer;
