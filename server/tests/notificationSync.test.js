import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyNotificationSyncMessage,
  isNotificationSyncMessage,
  mergeNotification,
  notificationChannelName,
  unreadNotificationsCount
} from '../../client/src/utils/notificationSync.js';

const existing = [
  { id: 'n1', title: 'Old', read: false },
  { id: 'n2', title: 'Read', read: true }
];

test('notification sync merges inserts without duplicating existing rows', () => {
  const inserted = mergeNotification(existing, { id: 'n3', title: 'New', read: false });
  assert.deepEqual(inserted.map((item) => item.id), ['n3', 'n1', 'n2']);

  const updated = mergeNotification(existing, { id: 'n1', title: 'Updated', read: true });
  assert.equal(updated.length, 2);
  assert.deepEqual(updated[0], { id: 'n1', title: 'Updated', read: true });
});

test('notification sync messages apply insert and read-all events', () => {
  const withInsert = applyNotificationSyncMessage(existing, {
    type: 'notification_inserted',
    notification: { id: 'n3', title: 'New', read: false }
  });
  assert.equal(withInsert[0].id, 'n3');

  const readAll = applyNotificationSyncMessage(withInsert, { type: 'notifications_read_all' });
  assert.equal(unreadNotificationsCount(readAll), 0);
});

test('notification sync rejects malformed cross-tab messages', () => {
  assert.equal(isNotificationSyncMessage({ type: 'notification_inserted' }), false);
  assert.equal(isNotificationSyncMessage({ type: 'notifications_read_all' }), true);
  assert.equal(isNotificationSyncMessage({ type: 'notification_inserted', notification: { id: 'n1' } }), true);
  assert.deepEqual(applyNotificationSyncMessage(existing, { type: 'unknown' }), existing);
});

test('notification sync channel is scoped per authenticated user', () => {
  assert.equal(notificationChannelName('user-1'), 'thriftloop-notifications:user-1');
});
