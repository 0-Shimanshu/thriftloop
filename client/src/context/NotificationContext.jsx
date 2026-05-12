import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../lib/api';
import supabase from '../lib/supabaseClient';
import {
  applyNotificationSyncMessage,
  createNotificationSync,
  mergeNotification,
  unreadNotificationsCount
} from '../utils/notificationSync';
import { useAuth } from './AuthContext';

const NotificationContext = createContext(null);

export const NotificationProvider = ({ children }) => {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const syncRef = useRef(null);

  const refresh = useCallback(async () => {
    if (!user) {
      setNotifications([]);
      return;
    }
    const { data } = await api.get('/api/notifications').catch(() => ({ data: [] }));
    setNotifications(data || []);
  }, [user?.id]);

  const broadcast = useCallback((message) => {
    syncRef.current?.postMessage(message);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!user) return undefined;

    const sync = createNotificationSync(user.id, (message) => {
      setNotifications((current) => applyNotificationSyncMessage(current, message));
    });
    syncRef.current = sync;

    return () => {
      sync.close();
      if (syncRef.current === sync) syncRef.current = null;
    };
  }, [user?.id]);

  useEffect(() => {
    if (!user) return undefined;
    const channel = supabase
      .channel(`notifications:${user.id}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${user.id}`
      }, (payload) => {
        const message = { type: 'notification_inserted', notification: payload.new };
        setNotifications((current) => applyNotificationSyncMessage(current, message));
        broadcast(message);
        toast(payload.new.title);
      })
      .subscribe();
    return () => supabase.removeChannel(channel);
  }, [broadcast, user?.id]);

  const markAllRead = useCallback(async () => {
    await api.put('/api/notifications/read-all');
    setNotifications((current) => current.map((item) => ({ ...item, read: true })));
    broadcast({ type: 'notifications_read_all' });
  }, [broadcast]);

  const value = useMemo(() => ({
    notifications,
    unread: unreadNotificationsCount(notifications),
    refresh,
    markAllRead
  }), [markAllRead, notifications, refresh]);

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
};

export const useNotifications = () => useContext(NotificationContext);
