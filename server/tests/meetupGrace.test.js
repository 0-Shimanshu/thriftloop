import test from 'node:test';
import assert from 'node:assert/strict';
import {
  defaultMeetupGraceIntervalMs,
  parseMeetupGraceInterval,
  shouldActivateMeetupGrace
} from '../jobs/meetupGrace.js';

test('meetup grace interval uses default, disable, and clamp rules', () => {
  assert.equal(parseMeetupGraceInterval(undefined), defaultMeetupGraceIntervalMs);
  assert.equal(parseMeetupGraceInterval('bad'), defaultMeetupGraceIntervalMs);
  assert.equal(parseMeetupGraceInterval('0'), 0);
  assert.equal(parseMeetupGraceInterval('5000'), 10_000);
  assert.equal(parseMeetupGraceInterval('30000'), 30_000);
});

test('meetup grace activates only scheduled due meetups without an existing timer', () => {
  const now = new Date('2026-05-17T10:00:00.000Z');
  assert.equal(shouldActivateMeetupGrace({
    status: 'scheduled',
    grace_timer_start: null,
    scheduled_time: '2026-05-17T09:59:00.000Z'
  }, now), true);

  assert.equal(shouldActivateMeetupGrace({
    status: 'scheduled',
    grace_timer_start: null,
    scheduled_time: '2026-05-17T10:01:00.000Z'
  }, now), false);

  assert.equal(shouldActivateMeetupGrace({
    status: 'active',
    grace_timer_start: '2026-05-17T09:59:00.000Z',
    scheduled_time: '2026-05-17T09:59:00.000Z'
  }, now), false);
});
