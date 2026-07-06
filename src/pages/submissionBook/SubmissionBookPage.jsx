import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { format } from 'date-fns';
import api from '../../services/api';
import toast from 'react-hot-toast';
import SkeletonLoader from '../../components/common/SkeletonLoader';

const STATUS_COLORS = {
  received: 'bg-blue-100 text-blue-700',
  forwarded_to_surveyor: 'bg-yellow-100 text-yellow-700',
  forwarded_to_registrar: 'bg-purple-100 text-purple-700',
  forwarded_to_admin: 'bg-orange-100 text-orange-700',
  completed: 'bg-green-100 text-green-700',
  rejected: 'bg-red-100 text-red-700',
};

const DOC_TYPES = [
  { value: 'land_title_application', label: 'Land Title Application' },
  { value: 'transfer_request', label: 'Transfer Request' },
  { value: 'survey_request', label: 'Survey Request' },
  { value: 'opposition', label: 'Opposition' },
  { value: 'other', label: 'Other' },
];

const FORWARD_STATUSES = [
  { value: 'received', label: 'Received' },
  { value: 'forwarded_to_surveyor', label: 'Forwarded to Surveyor' },
  { value: 'forwarded_to_registrar', label: 'Forwarded to Registrar' },
  { value: 'forwarded_to_admin', label: 'Forwarded to Admin' },
  { value: 'completed', label: 'Completed' },
  { value: 'rejected', label: 'Rejected' },
];

export default function SubmissionBookPage() {
  const { t } = useTranslation();
  const [entries, setEntries] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ applicantName: '', applicantNIN: '', documentType: 'land_title_application', description: '' });
  const [submitting, setSubmitting] = useState(false);
  const [forwardModal, setForwardModal] = useState(null);
  const [forwardForm, setForwardForm] = useState({ forwardingStatus: '', forwardedTo: '', notes: '' });

  const fetchEntries = useCallback(async (p = 1) => {
    setLoading(true);
    try {
      const { data } = await api.get('/submission-book', { params: { page: p, limit: 50 } });
      setEntries(data.data);
      setTotal(data.total);
      setPages(data.pages);
      setPage(p);
    } catch {
      toast.error('Failed to load submission book.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchEntries(); }, [fetchEntries]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.applicantName.trim()) return toast.error('Applicant name is required.');
    setSubmitting(true);
    try {
      await api.post('/submission-book', form);
      toast.success('Entry registered in the Submission Book.');
      setShowForm(false);
      setForm({ applicantName: '', applicantNIN: '', documentType: 'land_title_application', description: '' });
      fetchEntries(1);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create entry.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForward = async () => {
    if (!forwardForm.forwardingStatus) return toast.error('Select a status.');
    try {
      await api.put(`/submission-book/${forwardModal._id}/forward`, forwardForm);
      toast.success('Entry status updated.');
      setForwardModal(null);
      fetchEntries(page);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-black text-gray-900">Registre de Dépôt</h2>
          <p className="text-sm text-gray-500">Submission Book — immutable record of all incoming applications</p>
        </div>
        <button onClick={() => setShowForm(!showForm)} className="btn-primary text-sm">
          {showForm ? '✕ Cancel' : '+ New Entry'}
        </button>
      </div>

      {/* New Entry Form */}
      {showForm && (
        <form onSubmit={handleCreate} className="card space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-gray-500 block mb-1">Applicant Name *</label>
              <input
                type="text"
                value={form.applicantName}
                onChange={(e) => setForm((f) => ({ ...f, applicantName: e.target.value }))}
                className="input-field w-full"
                required
              />
            </div>
            <div>
              <label className="text-xs text-gray-500 block mb-1">NIN (Optional)</label>
              <input
                type="text"
                value={form.applicantNIN}
                onChange={(e) => setForm((f) => ({ ...f, applicantNIN: e.target.value }))}
                className="input-field w-full"
              />
            </div>
            <div>
              <label className="text-xs text-gray-500 block mb-1">Document Type *</label>
              <select
                value={form.documentType}
                onChange={(e) => setForm((f) => ({ ...f, documentType: e.target.value }))}
                className="input-field w-full"
              >
                {DOC_TYPES.map((dt) => <option key={dt.value} value={dt.value}>{dt.label}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-gray-500 block mb-1">Description</label>
              <input
                type="text"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                className="input-field w-full"
                placeholder="Brief description of submission"
              />
            </div>
          </div>
          <button type="submit" disabled={submitting} className="btn-primary text-sm">
            {submitting ? 'Registering...' : 'Register Entry'}
          </button>
        </form>
      )}

      {/* Table */}
      <div className="card p-0 overflow-hidden">
        {loading ? (
          <div className="p-4"><SkeletonLoader rows={8} /></div>
        ) : entries.length === 0 ? (
          <p className="text-center text-gray-500 py-12">No entries in the submission book yet.</p>
        ) : (
          <>
            <p className="text-xs text-gray-500 px-4 pt-3">{total} entries</p>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Entry #</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Date</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Applicant</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Type</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Recorded By</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-600">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {entries.map((entry) => (
                    <tr key={entry._id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-mono font-bold">{entry.entryNumber}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {format(new Date(entry.submittedAt), 'dd/MM/yyyy HH:mm')}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium">{entry.applicantName}</p>
                        {entry.applicantNIN && <p className="text-gray-400">{entry.applicantNIN}</p>}
                      </td>
                      <td className="px-4 py-3 capitalize">{entry.documentType.replace(/_/g, ' ')}</td>
                      <td className="px-4 py-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[entry.forwardingStatus] || 'bg-gray-100 text-gray-600'}`}>
                          {entry.forwardingStatus.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3">{entry.recordedBy?.fullName || '—'}</td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => { setForwardModal(entry); setForwardForm({ forwardingStatus: entry.forwardingStatus, forwardedTo: entry.forwardedTo || '', notes: '' }); }}
                          className="text-[#005730] hover:underline font-medium"
                        >
                          Update
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {pages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t">
                <button onClick={() => fetchEntries(page - 1)} disabled={page <= 1} className="btn-secondary text-sm">Prev</button>
                <span className="text-sm text-gray-500">Page {page} of {pages}</span>
                <button onClick={() => fetchEntries(page + 1)} disabled={page >= pages} className="btn-secondary text-sm">Next</button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Forward Modal */}
      {forwardModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl p-6 w-full max-w-md space-y-4">
            <h3 className="font-bold text-lg">Update Status — {forwardModal.entryNumber}</h3>
            <div>
              <label className="text-xs text-gray-500 block mb-1">New Status</label>
              <select
                value={forwardForm.forwardingStatus}
                onChange={(e) => setForwardForm((f) => ({ ...f, forwardingStatus: e.target.value }))}
                className="input-field w-full"
              >
                {FORWARD_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-gray-500 block mb-1">Forwarded To</label>
              <input
                type="text"
                value={forwardForm.forwardedTo}
                onChange={(e) => setForwardForm((f) => ({ ...f, forwardedTo: e.target.value }))}
                className="input-field w-full"
                placeholder="Name or department"
              />
            </div>
            <div>
              <label className="text-xs text-gray-500 block mb-1">Notes</label>
              <textarea
                value={forwardForm.notes}
                onChange={(e) => setForwardForm((f) => ({ ...f, notes: e.target.value }))}
                className="input-field w-full"
                rows={2}
              />
            </div>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setForwardModal(null)} className="btn-secondary text-sm">Cancel</button>
              <button onClick={handleForward} className="btn-primary text-sm">Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
