import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import { useTranslation } from 'react-i18next';
import api from '../../services/api';
import toast from 'react-hot-toast';

const TYPE_META = {
  land_title_created: { icon: '📄', color: 'bg-green-100 text-green-700' },
  land_title_updated: { icon: '✏️', color: 'bg-blue-100 text-blue-700' },
  land_title_deleted: { icon: '🗑️', color: 'bg-red-100 text-red-700' },
  land_title_status:  { icon: '⚠️', color: 'bg-yellow-100 text-yellow-700' },
  htr_uploaded:       { icon: '📷', color: 'bg-purple-100 text-purple-700' },
  system:             { icon: '🔔', color: 'bg-gray-100 text-gray-600' },
};

function NotificationItem({ notif, onRead, onDelete }) {
  const navigate = useNavigate();
  const meta = TYPE_META[notif.type] || TYPE_META.system;

  const handleClick = () => {
    if (!notif.read) onRead(notif._id);
    if (notif.link) navigate(notif.link);
  };

  return (
    <div
      className={`flex items-start gap-4 px-5 py-4 border-b border-gray-100 last:border-0 transition-colors ${!notif.read ? 'bg-[#005730]/[0.03]' : 'bg-white'} ${notif.link ? 'cursor-pointer hover:bg-gray-50' : ''}`}
      onClick={notif.link ? handleClick : undefined}
    >
      <div className="flex-shrink-0 mt-1 w-2">
        {!notif.read && <div className="w-2 h-2 rounded-full bg-[#005730]" />}
      </div>

      <div className={`flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center text-base ${meta.color}`}>
        {meta.icon}
      </div>

      <div className="flex-1 min-w-0">
        <p className={`text-sm ${!notif.read ? 'font-semibold text-gray-900' : 'font-medium text-gray-700'}`}>
          {notif.title}
        </p>
        <p className="text-xs text-gray-500 mt-0.5 leading-relaxed">{notif.message}</p>
        <p className="text-xs text-gray-400 mt-1">
          {formatDistanceToNow(new Date(notif.createdAt), { addSuffix: true })}
        </p>
      </div>

      <div className="flex-shrink-0 flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
        {!notif.read && (
          <button
            onClick={() => onRead(notif._id)}
            title="Mark as read"
            className="w-7 h-7 flex items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-[#005730] transition text-xs"
          >
            ✓
          </button>
        )}
        <button
          onClick={() => onDelete(notif._id)}
          title="Delete"
          className="w-7 h-7 flex items-center justify-center rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-500 transition text-xs"
        >
          ✕
        </button>
      </div>
    </div>
  );
}

export default function NotificationsPage() {
  const { t } = useTranslation();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  const fetchNotifications = useCallback(async () => {
    try {
      const { data } = await api.get('/notifications');
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch {
      toast.error(t('notifications.loadError'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { fetchNotifications(); }, [fetchNotifications]);

  const handleRead = async (id) => {
    setNotifications((prev) => prev.map((n) => n._id === id ? { ...n, read: true } : n));
    setUnreadCount((c) => Math.max(0, c - 1));
    await api.put(`/notifications/${id}/read`).catch(() => {});
  };

  const handleDelete = async (id) => {
    const notif = notifications.find((n) => n._id === id);
    setNotifications((prev) => prev.filter((n) => n._id !== id));
    if (notif && !notif.read) setUnreadCount((c) => Math.max(0, c - 1));
    await api.delete(`/notifications/${id}`).catch(() => {});
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
    await api.put('/notifications/read-all').catch(() => {});
  };

  const handleClearAll = async () => {
    setNotifications([]);
    setUnreadCount(0);
    await api.delete('/notifications/clear-all').catch(() => {});
  };

  const visible = filter === 'unread' ? notifications.filter((n) => !n.read) : notifications;

  return (
    <div className="max-w-2xl space-y-4">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-black text-gray-900">{t('notifications.title')}</h2>
        <p className="text-sm text-gray-500 mt-0.5">{t('notifications.subtitle')}</p>
      </div>

      {/* Count summary */}
      <p className="text-sm text-gray-600">
        {t('notifications.youHave')}{' '}
        <span className="font-bold text-[#005730]">{unreadCount}</span>{' '}
        {t('notifications.newNotifications')}
      </p>

      {/* Actions + filter row */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex gap-1 bg-gray-100 p-1 rounded-xl">
          <button
            onClick={() => setFilter('all')}
            className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition ${filter === 'all' ? 'bg-white shadow text-[#005730]' : 'text-gray-500 hover:text-gray-700'}`}
          >
            {t('notifications.all')}
          </button>
          <button
            onClick={() => setFilter('unread')}
            className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition flex items-center gap-1.5 ${filter === 'unread' ? 'bg-white shadow text-[#005730]' : 'text-gray-500 hover:text-gray-700'}`}
          >
            {t('notifications.unread')}
            {unreadCount > 0 && (
              <span className="bg-[#005730] text-white text-xs font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1">
                {unreadCount}
              </span>
            )}
          </button>
        </div>

        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <button onClick={handleMarkAllRead} className="btn-secondary text-xs">
              {t('notifications.markAllRead')}
            </button>
          )}
          {notifications.length > 0 && (
            <button
              onClick={handleClearAll}
              className="text-xs text-red-500 hover:text-red-700 font-medium px-3 py-2 rounded-lg hover:bg-red-50 transition"
            >
              {t('notifications.clearAll')}
            </button>
          )}
        </div>
      </div>

      {/* List */}
      <div className="card p-0 overflow-hidden">
        {loading ? (
          <div className="divide-y divide-gray-100">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-start gap-4 px-5 py-4">
                <div className="w-9 h-9 bg-gray-100 rounded-full animate-pulse flex-shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-gray-100 rounded animate-pulse w-40" />
                  <div className="h-3 bg-gray-100 rounded animate-pulse w-64" />
                  <div className="h-3 bg-gray-100 rounded animate-pulse w-20" />
                </div>
              </div>
            ))}
          </div>
        ) : visible.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <svg className="w-12 h-12 text-gray-300 mb-4" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75l3 3" opacity={0.4} />
            </svg>
            <p className="text-gray-500 font-medium">
              {filter === 'unread' ? t('notifications.noUnread') : t('notifications.noNotifications')}
            </p>
            <p className="text-xs text-gray-400 mt-1">{t('notifications.emptyHint')}</p>
          </div>
        ) : (
          <div>
            {visible.map((notif) => (
              <NotificationItem
                key={notif._id}
                notif={notif}
                onRead={handleRead}
                onDelete={handleDelete}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
} 
