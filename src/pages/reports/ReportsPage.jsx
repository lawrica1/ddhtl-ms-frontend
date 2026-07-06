import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { format } from 'date-fns';
import api from '../../services/api';
import SkeletonLoader from '../../components/common/SkeletonLoader';
import toast from 'react-hot-toast';

const StatCard = ({ label, value, icon, color = 'bg-white' }) => (
  <div className={`${color} rounded-xl p-5 border border-gray-100 shadow-sm`}>
    <div className="flex items-center justify-between">
      <div>
        <p className="text-xs font-semibold text-gray-400 uppercase">{label}</p>
        <p className="text-3xl font-black text-gray-900 mt-1">{value ?? '—'}</p>
      </div>
      <span className="text-2xl">{icon}</span>
    </div>
  </div>
);

export default function ReportsPage() {
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [months, setMonths] = useState(6);
  const [exporting, setExporting] = useState(false);

  const fetchReports = useCallback(async () => {
    setLoading(true);
    try {
      const { data: res } = await api.get(`/reports?months=${months}`);
      setData(res);
    } catch {
      toast.error('Failed to load reports.');
    } finally {
      setLoading(false);
    }
  }, [months]);

  useEffect(() => { fetchReports(); }, [fetchReports]);

  const handleExportCSV = async () => {
    setExporting(true);
    try {
      // Build CSV from current data
      let csv = 'Month,Titles Registered\n';
      (data?.titlesPerMonth || []).forEach((row) => {
        csv += `${row.year}-${String(row.month).padStart(2, '0')},${row.count}\n`;
      });
      csv += '\nUser,Role,Total Actions\n';
      (data?.userActivity || []).forEach((row) => {
        csv += `"${row.user?.fullName || 'Unknown'}",${row.user?.role || '—'},${row.total}\n`;
      });

      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `reports_${months}months_${format(new Date(), 'yyyy-MM-dd')}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-black text-gray-900">Reports</h2>
          <p className="text-sm text-gray-500">System-wide statistics and activity summary</p>
        </div>
        <div className="flex gap-2 items-center">
          <select
            value={months}
            onChange={(e) => setMonths(Number(e.target.value))}
            className="input-field text-sm w-auto"
          >
            {[3, 6, 12, 24].map((m) => (
              <option key={m} value={m}>Last {m} months</option>
            ))}
          </select>
          <button onClick={handleExportCSV} disabled={exporting || !data} className="btn-secondary text-sm">
            {exporting ? '...' : '⬇ Export CSV'}
          </button>
        </div>
      </div>

      {loading ? (
        <SkeletonLoader rows={6} />
      ) : data ? (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard
              label="Total Titles (period)"
              value={(data.titlesPerMonth || []).reduce((s, r) => s + r.count, 0)}
              icon="📊"
            />
            <StatCard
              label="Pending HTR Validations"
              value={data.pendingValidations?.count ?? 0}
              icon="⏳"
              color={data.pendingValidations?.count > 0 ? 'bg-yellow-50' : 'bg-white'}
            />
            <StatCard
              label="Active Staff"
              value={(data.userActivity || []).length}
              icon="👥"
            />
          </div>

          {/* Titles Per Month */}
          <div className="card">
            <h3 className="text-lg font-bold text-gray-900 mb-4">Titles Registered Per Month</h3>
            {(data.titlesPerMonth || []).length === 0 ? (
              <p className="text-gray-500 text-sm">No records in this period.</p>
            ) : (
              <div className="space-y-2">
                {data.titlesPerMonth.map((row) => {
                  const max = Math.max(...data.titlesPerMonth.map((r) => r.count));
                  const pct = max > 0 ? (row.count / max) * 100 : 0;
                  return (
                    <div key={`${row.year}-${row.month}`} className="flex items-center gap-3">
                      <span className="text-xs text-gray-500 w-20 flex-shrink-0 font-mono">
                        {row.year}-{String(row.month).padStart(2, '0')}
                      </span>
                      <div className="flex-1 bg-gray-100 rounded-full h-5 overflow-hidden">
                        <div className="h-full bg-[#005730] rounded-full transition-all" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-sm font-bold text-gray-700 w-10 text-right">{row.count}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Pending Validations */}
          <div className="card">
            <h3 className="text-lg font-bold text-gray-900 mb-4">Pending HTR Validations</h3>
            {(data.pendingValidations?.records || []).length === 0 ? (
              <p className="text-gray-500 text-sm">All records have been validated.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50 border-b">
                    <tr>
                      <th className="text-left px-4 py-2 font-medium text-gray-600">Title #</th>
                      <th className="text-left px-4 py-2 font-medium text-gray-600">Owner</th>
                      <th className="text-left px-4 py-2 font-medium text-gray-600">Submitted By</th>
                      <th className="text-left px-4 py-2 font-medium text-gray-600">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {data.pendingValidations.records.slice(0, 20).map((rec) => (
                      <tr key={rec._id} className="hover:bg-gray-50">
                        <td className="px-4 py-2 font-mono">{rec.titleNumber}</td>
                        <td className="px-4 py-2">{rec.ownerName}</td>
                        <td className="px-4 py-2">{rec.createdBy?.fullName || '—'}</td>
                        <td className="px-4 py-2">{rec.createdAt ? format(new Date(rec.createdAt), 'dd/MM/yyyy') : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* User Activity */}
          <div className="card">
            <h3 className="text-lg font-bold text-gray-900 mb-4">Staff Activity Summary</h3>
            {(data.userActivity || []).length === 0 ? (
              <p className="text-gray-500 text-sm">No activity recorded in this period.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50 border-b">
                    <tr>
                      <th className="text-left px-4 py-2 font-medium text-gray-600">Staff</th>
                      <th className="text-left px-4 py-2 font-medium text-gray-600">Role</th>
                      <th className="text-left px-4 py-2 font-medium text-gray-600">Actions</th>
                      <th className="text-right px-4 py-2 font-medium text-gray-600">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {data.userActivity.map((row, idx) => (
                      <tr key={idx} className="hover:bg-gray-50">
                        <td className="px-4 py-2 font-medium">{row.user?.fullName || 'Unknown'}</td>
                        <td className="px-4 py-2 capitalize">{row.user?.role || '—'}</td>
                        <td className="px-4 py-2">
                          <div className="flex flex-wrap gap-1">
                            {row.actions.map((a) => (
                              <span key={a.action} className="badge badge-gray text-xs">{a.action}: {a.count}</span>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-2 text-right font-bold">{row.total}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
