const CHANNEL_PREFIX = 'thriftloop-notifications';

export const notificationChannelName = (userId) => `${CHANNEL_PREFIX}:${userId}`;

export const mergeNotification = (items = [], notification) => {
  if (!notification?.id) return items;
  const existingIndex = items.findIndex((item) => item.id === notification.id);
  if (existingIndex === -1) return [notification, ...items];

  const next = [...items];
  next[existingIndex] = { ...next[existingIndex], ...notification };
  return next;
};

export const unreadNotificationsCount = (items = []) => (
  items.filter((item) => !item.read).length
);

export const isNotificationSyncMessage = (message) => {
  if (!message || typeof message !== 'object') return false;
  if (message.type === 'notifications_read_all') return true;
  return message.type === 'notification_inserted' && Boolean(message.notification?.id);
};

export const applyNotificationSyncMessage = (items = [], message) => {
  if (!isNotificationSyncMessage(message)) return items;
  if (message.type === 'notifications_read_all') {
    return items.map((item) => ({ ...item, read: true }));
  }
  return mergeNotification(items, message.notification);
};

export const createNotificationSync = (userId, onMessage) => {
  if (!userId || typeof window === 'undefined') {
    return { postMessage: () => {}, close: () => {} };
  }

  const channelName = notificationChannelName(userId);
  const storageKey = `${channelName}:event`;
  let channel = null;

  const handleMessage = (message) => {
    if (isNotificationSyncMessage(message)) onMessage(message);
  };

  if (typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel(channelName);
    channel.onmessage = ({ data }) => handleMessage(data);
  }

  const handleStorage = (event) => {
    if (event.key !== storageKey || !event.newValue) return;
    try {
      handleMessage(JSON.parse(event.newValue).message);
    } catch {
      // Ignore malformed messages from stale or external storage writes.
    }
  };

  window.addEventListener?.('storage', handleStorage);

  return {
    postMessage: (message) => {
      if (!isNotificationSyncMessage(message)) return;
      channel?.postMessage(message);
      try {
        window.localStorage?.setItem(storageKey, JSON.stringify({
          message,
          nonce: `${Date.now()}:${Math.random()}`
        }));
      } catch {
        // Storage can be blocked in private modes; BroadcastChannel is still enough.
      }
    },
    close: () => {
      channel?.close();
      window.removeEventListener?.('storage', handleStorage);
    }
  };
};
