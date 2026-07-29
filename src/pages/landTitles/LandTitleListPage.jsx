import { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../hooks/useAuth';
import api from '../../services/api';
import SearchBar from '../../components/common/SearchBar';
import SkeletonLoader from '../../components/common/SkeletonLoader';
import ConfirmModal from '../../components/common/ConfirmModal';
import toast from 'react-hot-toast';

function ActionMenu({ rec, canEdit, canDelete, onDelete, deletingId }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div className="relative flex justify-center" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 text-gray-500 hover:text-gray-800 transition-colors text-lg font-bold"
        aria-label="Actions"
      >
        ⋯
      </button>
      {open && (
        <div className="absolute right-0 top-9 z-50 w-36 bg-white border border-gray-200 rounded-lg shadow-lg py-1 text-sm">
          <Link
            to={`/land-titles/${rec._id}`}
            className="flex items-center gap-2 px-4 py-2 hover:bg-gray-50 text-gray-700"
            onClick={() => setOpen(false)}
          >
            👁 View
          </Link>
          {canEdit && (
            <Link
              to={`/land-titles/${rec._id}/edit`}
              className="flex items-center gap-2 px-4 py-2 hover:bg-gray-50 text-gray-700"
              onClick={() => setOpen(false)}
            >
              ✏️ Edit
            </Link>
          )}
          {canDelete && (
            <button
              onClick={() => { setOpen(false); onDelete(rec); }}
              disabled={deletingId === rec._id}
              className="w-full flex items-center gap-2 px-4 py-2 hover:bg-red-50 text-red-600 disabled:opacity-50"
            >
              {deletingId === rec._id ? '…' : '🗑 Delete'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default function LandTitleListPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const initialStatus = new URLSearchParams(location.search).get('status') || '';

  const [query, setQuery] = useState('');
  const [records, setRecords] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [arrFilter, setArrFilter] = useState('');
  const [landTypeFilter, setLandTypeFilter] = useState('');
  const [deletingId, setDeletingId] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);

  const fetchRecords = useCallback(async (p = 1, overrides = {}) => {
    setLoading(true);
    const q = 'query' in overrides ? overrides.query : query;
    const sf = 'statusFilter' in overrides ? overrides.statusFilter : statusFilter;
    const af = 'arrFilter' in overrides ? overrides.arrFilter : arrFilter;
    const lf = 'landTypeFilter' in overrides ? overrides.landTypeFilter : landTypeFilter;
    try {
      const params = { page: p, limit: 20 };
      if (q.trim()) params.q = q.trim();
      if (sf) params.status = sf;
      if (af) params.arrondissement = af;
      if (lf) params.landType = lf;

      const { data } = await api.get('/land-titles', { params });
      setRecords(data.data);
      setTotal(data.total);
      setPages(data.pages);
      setPage(p);
    } catch {
      setRecords([]);
    } finally {
      setLoading(false);
    }
  }, [query, statusFilter, arrFilter, landTypeFilter]);

  useEffect(() => { fetchRecords(1); }, [statusFilter, arrFilter, landTypeFilter]);

  const handleSearch = () => fetchRecords(1);
  const handleReset = () => {
    setQuery('');
    setStatusFilter('');
    setArrFilter('');
    setLandTypeFilter('');
    fetchRecords(1, { query: '', statusFilter: '', arrFilter: '', landTypeFilter: '' });
  };

  const statusBadge = (status) => {
    const map = {
      active: 'badge-green',
      disputed: 'badge-yellow',
      frozen: 'badge-red',
      cancelled: 'badge-red',
    };
    return <span className={`badge ${map[status] || 'badge-gray'}`}>{t(`landTitle.statusOptions.${status}`)}</span>;
  };

  const ownerMatchBadge = (type) =>
    type === 'previous'
      ? <span className="badge badge-yellow ml-1">{t('landTitle.previousOwner')}</span>
      : null;

  const canEdit = ['admin', 'verifier'].includes(user?.role);
  const canCreate = canEdit;
  const canDelete = user?.role === 'admin';

  const handleDelete = (rec) => setPendingDelete(rec);

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const rec = pendingDelete;
    setPendingDelete(null);
    setDeletingId(rec._id);
    try {
      await api.delete(`/land-titles/${rec._id}`, { data: { confirmTitle: rec.titleNumber } });
      toast.success('Land title deleted.');
      fetchRecords(page);
    } catch {
      toast.error('Failed to delete land title.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="text-2xl font-bold text-gray-900">{t('landTitle.title')}</h2>
        {canCreate && (
          <Link to="/land-titles/new" className="btn-primary">
            + {t('landTitle.new')}
          </Link>
        )}
      </div>

      <div className="card space-y-3">
        <SearchBar value={query} onChange={setQuery} onSearch={handleSearch} />
        <div className="flex flex-wrap gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field w-auto text-sm"
          >
            <option value="">All Statuses</option>
            <option value="active">{t('landTitle.statusOptions.active')}</option>
            <option value="disputed">{t('landTitle.statusOptions.disputed')}</option>
            <option value="frozen">{t('landTitle.statusOptions.frozen')}</option>
            <option value="cancelled">{t('landTitle.statusOptions.cancelled')}</option>
          </select>
          <select
            value={landTypeFilter}
            onChange={(e) => setLandTypeFilter(e.target.value)}
            className="input-field w-auto text-sm"
          >
            <option value="">{t('landTitle.allLandTypes')}</option>
            <option value="state">{t('landTitle.landTypeOptions.state')}</option>
            <option value="national">{t('landTitle.landTypeOptions.national')}</option>
            <option value="communal">{t('landTitle.landTypeOptions.communal')}</option>
          </select>
          <input
            type="text"
            value={arrFilter}
            onChange={(e) => setArrFilter(e.target.value)}
            placeholder={t('landTitle.arrondissement')}
            className="input-field w-full sm:w-48 text-sm"
          />
          <button onClick={handleReset} className="btn-secondary text-sm">{t('common.reset')}</button>
        </div>
      </div>

      <div className="card p-0 overflow-hidden">
        {loading ? (
          <div className="p-4"><SkeletonLoader rows={5} /></div>
        ) : records.length === 0 ? (
          <p className="text-center text-gray-500 py-12">{t('common.noResults')}</p>
        ) : (
          <>
            <p className="text-xs text-gray-500 px-4 pt-3 pb-2">{total} record(s)</p>
            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">{t('landTitle.titleNumber')}</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">{t('landTitle.ownerName')}</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">{t('landTitle.landType')}</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">{t('landTitle.division')}</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">{t('landTitle.currentStatus')}</th>
                    <th className="text-center px-4 py-3 font-medium text-gray-600">{t('common.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {records.map((rec) => (
                    <tr key={rec._id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-[#005730]">{rec.titleNumber}</td>
                      <td className="px-4 py-3">
                        <span className="font-medium text-gray-900">{rec.ownerName}</span>
                        {ownerMatchBadge(rec._ownerMatchType)}
                      </td>
                      <td className="px-4 py-3 text-gray-600 capitalize">{rec.landType ? t(`landTitle.landTypeOptions.${rec.landType}`) : '—'}</td>
                      <td className="px-4 py-3 text-gray-600">{rec.division || rec.arrondissement || '—'}</td>
                      <td className="px-4 py-3">{statusBadge(rec.currentStatus)}</td>
                      <td className="px-4 py-3">
                        <ActionMenu rec={rec} canEdit={canEdit} canDelete={canDelete} onDelete={handleDelete} deletingId={deletingId} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* Mobile card list */}
            <div className="md:hidden divide-y divide-gray-100">
              {records.map((rec) => (
                <div key={rec._id} className="px-4 py-3 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-[#005730]">{rec.titleNumber}</span>
                    {statusBadge(rec.currentStatus)}
                  </div>
                  <p className="text-sm font-medium text-gray-900">{rec.ownerName}</p>
                  <div className="flex items-center justify-between text-xs text-gray-500">
                    <span className="capitalize">{rec.landType ? t(`landTitle.landTypeOptions.${rec.landType}`) : ''} {rec.division || rec.arrondissement ? `• ${rec.division || rec.arrondissement}` : ''}</span>
                    <ActionMenu rec={rec} canEdit={canEdit} canDelete={canDelete} onDelete={handleDelete} deletingId={deletingId} />
                  </div>
                </div>
              ))}
            </div>
            {pages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100">
                <button onClick={() => fetchRecords(page - 1)} disabled={page <= 1} className="btn-secondary text-sm">
                  {t('common.prev')}
                </button>
                <span className="text-sm text-gray-500">{t('common.page', { page, total: pages })}</span>
                <button onClick={() => fetchRecords(page + 1)} disabled={page >= pages} className="btn-secondary text-sm">
                  {t('common.next')}
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <ConfirmModal
        isOpen={!!pendingDelete}
        title="Delete Land Title"
        message={`Are you sure you want to delete title "${pendingDelete?.titleNumber}"? This action cannot be undone.`}
        confirmValue={pendingDelete?.titleNumber}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
