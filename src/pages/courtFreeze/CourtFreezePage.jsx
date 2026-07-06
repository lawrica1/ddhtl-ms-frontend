import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import api from '../../services/api';
import toast from 'react-hot-toast';
import SkeletonLoader from '../../components/common/SkeletonLoader';

const statusColors = {
  active: 'bg-green-100 text-green-700',
  frozen: 'bg-red-100 text-red-700',
  disputed: 'bg-yellow-100 text-yellow-700',
};

export default function CourtFreezePage() {
  const { t } = useTranslation();
  const [frozenTitles, setFrozenTitles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [selectedTitle, setSelectedTitle] = useState(null);
  const [action, setAction] = useState('freeze'); // 'freeze' or 'unfreeze'
  const [form, setForm] = useState({ courtOrderReference: '', reason: '' });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchFrozenTitles();
  }, []);

  const fetchFrozenTitles = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/land-titles?status=frozen&limit=100');
      setFrozenTitles(data.data || []);
    } catch {
      toast.error('Failed to load frozen titles.');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const { data } = await api.get(`/land-titles?q=${encodeURIComponent(searchQuery.trim())}&limit=10`);
      setSearchResults(data.data || []);
    } catch {
      toast.error('Search failed.');
    } finally {
      setSearching(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedTitle || !form.courtOrderReference.trim()) {
      return toast.error('Select a title and provide a court order reference.');
    }
    setSubmitting(true);
    try {
      const endpoint = action === 'freeze'
        ? `/land-titles/${selectedTitle._id}/freeze`
        : `/land-titles/${selectedTitle._id}/unfreeze`;
      await api.post(endpoint, form);
      toast.success(action === 'freeze' ? 'Court freeze (Sursis) applied.' : 'Court freeze lifted.');
      setSelectedTitle(null);
      setForm({ courtOrderReference: '', reason: '' });
      setSearchResults([]);
      setSearchQuery('');
      fetchFrozenTitles();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Operation failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-black text-gray-900">Court Freeze (Sursis)</h2>
        <p className="text-sm text-gray-500">Apply or lift a judicial freeze on land titles. Frozen titles cannot be modified, transferred, or deleted.</p>
      </div>

      {/* Search for a title */}
      <div className="card space-y-4">
        <h3 className="font-bold text-gray-900">Find a Title</h3>
        <div className="flex gap-2">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            className="input-field flex-1"
            placeholder="Search by title number, owner name, or parcel number"
          />
          <button onClick={handleSearch} disabled={searching} className="btn-primary text-sm">
            {searching ? '...' : 'Search'}
          </button>
        </div>

        {/* Search Results */}
        {searchResults.length > 0 && (
          <div className="border rounded-lg overflow-hidden">
            {searchResults.map((title) => (
              <div
                key={title._id}
                onClick={() => {
                  setSelectedTitle(title);
                  setAction(title.currentStatus === 'frozen' ? 'unfreeze' : 'freeze');
                }}
                className={`flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-gray-50 border-b last:border-0 ${selectedTitle?._id === title._id ? 'bg-blue-50 border-blue-200' : ''}`}
              >
                <div>
                  <p className="font-medium text-gray-900">{title.ownerName}</p>
                  <p className="text-xs text-gray-500">Title: {title.titleNumber} · Parcel: {title.parcelNumber || 'N/A'}</p>
                </div>
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColors[title.currentStatus] || 'bg-gray-100 text-gray-600'}`}>
                  {title.currentStatus}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Action Form */}
      {selectedTitle && (
        <form onSubmit={handleSubmit} className="card space-y-4 border-2 border-red-200">
          <div className="flex items-center gap-3">
            <span className="text-2xl">{action === 'freeze' ? '🔒' : '🔓'}</span>
            <div>
              <h3 className="font-bold text-gray-900">
                {action === 'freeze' ? 'Apply Court Freeze' : 'Lift Court Freeze'}
              </h3>
              <p className="text-sm text-gray-500">
                Title: <strong>{selectedTitle.titleNumber}</strong> — Owner: <strong>{selectedTitle.ownerName}</strong>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-gray-500 block mb-1">Court Order Reference Number *</label>
              <input
                type="text"
                value={form.courtOrderReference}
                onChange={(e) => setForm((f) => ({ ...f, courtOrderReference: e.target.value }))}
                className="input-field w-full"
                placeholder="e.g., TGI/BUE/2026/CF-001"
                required
              />
            </div>
            <div>
              <label className="text-xs text-gray-500 block mb-1">Reason / Notes</label>
              <input
                type="text"
                value={form.reason}
                onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))}
                className="input-field w-full"
                placeholder="Brief reason for the freeze/lift"
              />
            </div>
          </div>

          <div className="flex gap-2">
            <button type="submit" disabled={submitting} className={`text-sm font-bold px-4 py-2 rounded-lg text-white ${action === 'freeze' ? 'bg-red-600 hover:bg-red-700' : 'bg-green-600 hover:bg-green-700'} disabled:opacity-50`}>
              {submitting ? '...' : action === 'freeze' ? '🔒 Apply Freeze (Sursis)' : '🔓 Lift Freeze'}
            </button>
            <button type="button" onClick={() => setSelectedTitle(null)} className="btn-secondary text-sm">Cancel</button>
          </div>
        </form>
      )}

      {/* Currently Frozen Titles */}
      <div className="card">
        <h3 className="font-bold text-gray-900 mb-4">Currently Frozen Titles ({frozenTitles.length})</h3>
        {loading ? (
          <SkeletonLoader rows={4} />
        ) : frozenTitles.length === 0 ? (
          <p className="text-gray-500 text-sm">No titles are currently frozen.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="text-left px-4 py-2 font-medium text-gray-600">Title #</th>
                  <th className="text-left px-4 py-2 font-medium text-gray-600">Owner</th>
                  <th className="text-left px-4 py-2 font-medium text-gray-600">Court Order</th>
                  <th className="text-left px-4 py-2 font-medium text-gray-600">Frozen Since</th>
                  <th className="text-left px-4 py-2 font-medium text-gray-600">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {frozenTitles.map((title) => (
                  <tr key={title._id} className="hover:bg-gray-50">
                    <td className="px-4 py-2 font-mono">
                      <Link to={`/land-titles/${title._id}`} className="text-[#005730] hover:underline">{title.titleNumber}</Link>
                    </td>
                    <td className="px-4 py-2">{title.ownerName}</td>
                    <td className="px-4 py-2 font-mono">{title.cancellationReference || '—'}</td>
                    <td className="px-4 py-2">{title.cancellationDate ? format(new Date(title.cancellationDate), 'dd/MM/yyyy') : '—'}</td>
                    <td className="px-4 py-2">
                      <button
                        onClick={() => { setSelectedTitle(title); setAction('unfreeze'); setForm({ courtOrderReference: '', reason: '' }); }}
                        className="text-green-600 hover:underline font-medium"
                      >
                        Lift Freeze
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
