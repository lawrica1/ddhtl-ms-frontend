import { useState, useEffect, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { format } from 'date-fns';
import api from '../../services/api';
import SkeletonLoader from '../../components/common/SkeletonLoader';
import toast from 'react-hot-toast';

const ACTION_COLORS = {
  CREATE: 'badge-green',
  UPDATE: 'badge-blue',
  DELETE: 'badge-red',
  LOGIN: 'badge-gray',
  LOGOUT: 'badge-gray',
  FAILED_LOGIN: 'badge-yellow',
  TRANSFER: 'badge-blue',
  EXPORT: 'badge-gray',
  UPLOAD: 'badge-green',
  VALIDATE: 'badge-blue',
  FEEDBACK: 'badge-gray',
  SEARCH: 'badge-gray',
  VIEW: 'badge-gray',
};

export default function AuditLogPage() {
  const { t } = useTranslation();
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ action: '', dateFrom: '', dateTo: '' });
  const [search, setSearch] = useState('');
  const [exporting, setExporting] = useState(false);
  const [expandedRow, setExpandedRow] = useState(null);

  const fetchLogs = useCallback(async (p = 1) => {
    setLoading(true);
    try {
      const params = { page: p, limit: 50, ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)) };
      const { data } = await api.get('/audit-logs', { params });
      setLogs(data.data);
      setTotal(data.total);
      setPages(data.pages);
      setPage(p);
    } catch {
      setLogs([]);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => { fetchLogs(1); }, []);

  const handleExport = async () => {
    setExporting(true);
    try {
      const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
      const response = await api.get('/audit-logs/export', { params, responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `audit_log_${filters.dateFrom || 'all'}_to_${filters.dateTo || 'all'}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch {
      toast.error(t('common.serverError'));
    } finally {
      setExporting(false);
    }
  };

  const handleReset = () => {
    setFilters({ action: '', dateFrom: '', dateTo: '' });
    setSearch('');
    setTimeout(() => fetchLogs(1), 0);
  };

  // Client-side search across visible rows
  const filteredLogs = useMemo(() => {
    if (!search.trim()) return logs;
    const q = search.toLowerCase();
    return logs.filter((log) => {
      const username = (log.userId?.username || '').toLowerCase();
      const role = (log.userId?.role || '').toLowerCase();
      const action = (log.action || '').toLowerCase();
      const docType = (log.documentType || '').toLowerCase();
      const docId = (log.documentId || '').toLowerCase();
      const ip = (log.ipAddress || '').toLowerCase();
      const desc = (log.description || '').toLowerCase();
      return username.includes(q) || role.includes(q) || action.includes(q) || docType.includes(q) || docId.includes(q) || ip.includes(q) || desc.includes(q);
    });
  }, [logs, search]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900">{t('audit.title')}</h2>
        <button onClick={handleExport} disabled={exporting} className="btn-secondary text-sm">
          {exporting ? '...' : `⬇ ${t('audit.export')}`}
        </button>
      </div>

      {/* Filters */}
      <div className="card">
        <div className="flex flex-wrap gap-3 items-end">
          {/* Full-text search */}
          <div className="flex-1 min-w-[220px]">
            <label className="text-xs text-gray-500 block mb-1">Search</label>
            <input
              type="text"
              placeholder="Search user, action, document, IP…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input-field w-full text-sm"
            />
          </div>

          {/* Action filter */}
          <div>
            <label className="text-xs text-gray-500 block mb-1">{t('audit.filterAction')}</label>
            <select
              value={filters.action}
              onChange={(e) => setFilters((f) => ({ ...f, action: e.target.value }))}
              className="input-field w-auto text-sm"
            >
              <option value="">All Actions</option>
              {['CREATE','UPDATE','DELETE','LOGIN','LOGOUT','FAILED_LOGIN','TRANSFER','EXPORT','UPLOAD','VALIDATE','FEEDBACK','SEARCH','VIEW'].map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>

          {/* Date range */}
          <div>
            <label className="text-xs text-gray-500 block mb-1">{t('audit.filterDate')}</label>
            <div className="flex items-center gap-1">
              <input type="date" value={filters.dateFrom} onChange={(e) => setFilters((f) => ({ ...f, dateFrom: e.target.value }))} className="input-field text-sm w-36" />
              <span className="text-gray-400 text-xs">—</span>
              <input type="date" value={filters.dateTo} onChange={(e) => setFilters((f) => ({ ...f, dateTo: e.target.value }))} className="input-field text-sm w-36" />
            </div>
          </div>

          <div className="flex gap-2">
            <button onClick={() => fetchLogs(1)} className="btn-primary text-sm">{t('common.search')}</button>
            <button onClick={handleReset} className="btn-secondary text-sm">{t('common.reset')}</button>
          </div>
        </div>
      </div>

      <div className="card p-0 overflow-hidden">
        {loading ? (
          <div className="p-4"><SkeletonLoader rows={8} /></div>
        ) : filteredLogs.length === 0 ? (
          <p className="text-center text-gray-500 py-12">{t('audit.noLogs')}</p>
        ) : (
          <>
            <p className="text-xs text-gray-500 px-4 pt-3 pb-2">
              {search ? `${filteredLogs.length} of ${total}` : total} entries
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">{t('audit.timestamp')}</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">{t('audit.user')}</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">{t('audit.action')}</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Description</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Document</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">{t('audit.ip')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredLogs.map((log) => (
                    <>
                    <tr key={log._id} className="hover:bg-gray-50 cursor-pointer" onClick={() => setExpandedRow(expandedRow === log._id ? null : log._id)}>
                      {/* Timestamp */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        {log.timestamp ? (
                          <>
                            <p className="font-mono text-gray-700">{format(new Date(log.timestamp), 'dd/MM/yyyy')}</p>
                            <p className="font-mono text-gray-400">{format(new Date(log.timestamp), 'HH:mm:ss')}</p>
                          </>
                        ) : '—'}
                      </td>

                      {/* User */}
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-900">{log.userId?.username || '—'}</p>
                        <p className="text-gray-400 capitalize text-xs">{log.userId?.role || ''}</p>
                      </td>

                      {/* Action */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className={`badge ${ACTION_COLORS[log.action] || 'badge-gray'}`}>{log.action}</span>
                      </td>

                      {/* Description */}
                      <td className="px-4 py-3 max-w-[300px]">
                        <p className="text-gray-700 truncate">{log.description || '—'}</p>
                      </td>

                      {/* Document */}
                      <td className="px-4 py-3">
                        {log.documentType ? (
                          <>
                            <p className="text-gray-700 capitalize">{log.documentType.replace(/_/g, ' ')}</p>
                            <p className="font-mono text-gray-400 max-w-[150px] truncate">{log.documentId || '—'}</p>
                          </>
                        ) : <span className="text-gray-400">—</span>}
                      </td>

                      {/* IP Address */}
                      <td className="px-4 py-3 font-mono text-gray-500">{log.ipAddress || '—'}</td>
                    </tr>
                    {/* Expandable change summary row */}
                    {expandedRow === log._id && (log.changeSummary?.length > 0 || log.description) && (
                      <tr key={`${log._id}-details`} className="bg-gray-50">
                        <td colSpan={6} className="px-6 py-3">
                          {log.description && (
                            <p className="text-sm text-gray-800 mb-2 font-medium">{log.description}</p>
                          )}
                          {log.changeSummary?.length > 0 && (
                            <div className="space-y-1">
                              <p className="text-xs font-semibold text-gray-500 uppercase">Changes:</p>
                              {log.changeSummary.map((c, idx) => (
                                <div key={idx} className="flex gap-2 text-xs">
                                  <span className="font-medium text-gray-700 min-w-[140px]">{c.field}:</span>
                                  <span className="text-red-500 line-through">{c.oldValue ?? '(empty)'}</span>
                                  <span className="text-gray-400">→</span>
                                  <span className="text-green-600">{c.newValue ?? '(empty)'}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                    </>
                  ))}
                </tbody>
              </table>
            </div>
            {pages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100">
                <button onClick={() => fetchLogs(page - 1)} disabled={page <= 1} className="btn-secondary text-sm">{t('common.prev')}</button>
                <span className="text-sm text-gray-500">{t('common.page', { page, total: pages })}</span>
                <button onClick={() => fetchLogs(page + 1)} disabled={page >= pages} className="btn-secondary text-sm">{t('common.next')}</button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
