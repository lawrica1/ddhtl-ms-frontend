import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../hooks/useAuth';
import api from '../../services/api';

const CACHE_KEY = 'ddhtlms_dashboard_stats';

const StatCard = ({ label, value, sub, icon, accent = false, to }) => {
  const inner = (
    <>
      <div>
        <p className={`text-xs font-semibold uppercase tracking-wide mb-1 ${accent ? 'text-green-200' : 'text-gray-400'}`}>{label}</p>
        <p className={`text-3xl font-black ${accent ? 'text-white' : 'text-gray-900'}`}>
          {value !== null && value !== undefined ? value : <span className="inline-block w-12 h-8 bg-white/20 rounded animate-pulse" />}
        </p>
        {sub && <p className={`text-xs mt-1 ${accent ? 'text-green-300' : 'text-gray-400'}`}>{sub}</p>}
      </div>
      <div className={`w-11 h-11 rounded-full flex items-center justify-center text-xl ${accent ? 'bg-white/20' : 'bg-[#005730]/10'}`}>
        {icon}
      </div>
    </>
  );
  const cls = `rounded-xl p-5 flex items-center justify-between shadow-sm border ${accent ? 'bg-[#005730] text-white border-[#005730]' : 'bg-white border-gray-100 text-gray-800'} ${to ? 'hover:opacity-90 transition cursor-pointer' : ''}`;
  return to ? <Link to={to} className={cls}>{inner}</Link> : <div className={cls}>{inner}</div>;
};

const QuickAction = ({ to, icon, label }) => (
  <Link to={to} className="flex flex-col items-center justify-center gap-2 p-6 bg-white border border-gray-100 rounded-xl hover:border-[#005730] hover:shadow-md transition group">
    <span className="text-3xl group-hover:scale-110 transition-transform">{icon}</span>
    <span className="text-sm font-medium text-gray-700 group-hover:text-[#005730]">{label}</span>
  </Link>
);

export default function AdminDashboard() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [recent, setRecent] = useState([]);
  const [recentLoading, setRecentLoading] = useState(true);
  const [pendingHTR, setPendingHTR] = useState([]);
  const [pendingHTRLoading, setPendingHTRLoading] = useState(true);

  // Load cached stats instantly, then refresh in background
  const cached = (() => { try { return JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); } catch { return null; } })();
  const [stats, setStats] = useState(cached);

  useEffect(() => {
    const fetchStats = async () => {
      const [totalRes, activeRes, disputedRes] = await Promise.allSettled([
        api.get('/land-titles?limit=1'),
        api.get('/land-titles?limit=1&status=active'),
        api.get('/land-titles?limit=1&status=disputed'),
      ]);
      const total = totalRes.status === 'fulfilled' ? totalRes.value.data.total : stats?.total ?? 0;
      const active = activeRes.status === 'fulfilled' ? activeRes.value.data.total : stats?.active ?? 0;
      const disputed = disputedRes.status === 'fulfilled' ? disputedRes.value.data.total : stats?.disputed ?? 0;
      const fresh = { total, active, disputed };
      setStats(fresh);
      try { localStorage.setItem(CACHE_KEY, JSON.stringify(fresh)); } catch {}
    };

    const fetchRecent = async () => {
      try {
        const { data } = await api.get('/land-titles?limit=100&page=1');
        setRecent(data.data || []);
      } catch {
        setRecent([]);
      } finally {
        setRecentLoading(false);
      }
    };

    fetchStats();
    fetchRecent();

    // Fetch pending HTR validations
    const fetchPendingHTR = async () => {
      try {
        const { data } = await api.get('/reports?months=6');
        setPendingHTR(data.pendingValidations?.records?.slice(0, 5) || []);
      } catch {
        setPendingHTR([]);
      } finally {
        setPendingHTRLoading(false);
      }
    };
    fetchPendingHTR();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-black text-gray-900">Dashboard</h2>
        <p className="text-sm text-gray-500 mt-0.5">Overview of land title records and registry activity</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Land Titles" value={stats?.total} sub="All certificates in system" icon="🏡" accent />
        <StatCard label="Active Titles" value={stats?.active} sub="View active titles" icon="✅" to="/land-titles?status=active" />
        <StatCard label="Disputed" value={stats?.disputed} sub="View disputed titles" icon="⚠️" to="/land-titles?status=disputed" />
        <StatCard label="Registry Office" value="1" sub="Operational" icon="🏛️" />
      </div>

      {/* Quick Actions */}
      <div>
        <h3 className="text-sm font-bold text-gray-700 mb-3">Quick Actions</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <QuickAction to="/land-titles" icon="🏡" label="Land Titles" />
          <QuickAction to="/land-titles/new" icon="📄" label="New Certificate" />
          <QuickAction to="/htr/upload" icon="📷" label="HTR Upload" />
          <QuickAction to="/users" icon="👥" label="User Management" />
        </div>
      </div>

      {/* Pending HTR Validations */}
      {!pendingHTRLoading && pendingHTR.length > 0 && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-bold text-yellow-800">⏳ Pending HTR Validations ({pendingHTR.length}+)</h3>
            <Link to="/reports" className="text-xs text-yellow-700 font-semibold hover:underline">View all in Reports</Link>
          </div>
          <ul className="divide-y divide-yellow-100 text-sm">
            {pendingHTR.map((rec) => (
              <li key={rec._id} className="py-2 flex items-center justify-between">
                <div>
                  <Link to={`/land-titles/${rec._id}/edit`} className="font-medium text-yellow-900 hover:underline">{rec.titleNumber}</Link>
                  <p className="text-xs text-yellow-600">{rec.ownerName} — submitted by {rec.createdBy?.fullName || 'Unknown'}</p>
                </div>
                <Link to={`/land-titles/${rec._id}/edit`} className="btn-secondary text-xs">Review</Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Bottom row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-gray-800">Recent Land Titles</h3>
            <Link to="/land-titles" className="text-xs text-[#005730] font-semibold hover:underline">View all</Link>
          </div>
          {recentLoading ? (
            <div className="space-y-2 py-2">
              {[...Array(4)].map((_, i) => <div key={i} className="h-8 bg-gray-100 rounded animate-pulse" />)}
            </div>
          ) : recent.length === 0 ? (
            <p className="text-sm text-gray-400 py-4 text-center">No land titles registered yet</p>
          ) : (
            <ul className="divide-y divide-gray-50 text-sm max-h-72 overflow-y-auto">
              {recent.map((r) => (
                <li key={r._id} className="py-2.5 flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-[#005730]/10 flex items-center justify-center text-sm flex-shrink-0">🏡</div>
                  <div className="flex-1 min-w-0">
                    <Link to={`/land-titles/${r._id}`} className="font-medium hover:underline text-[#005730] truncate block">{r.titleNumber}</Link>
                    <p className="text-xs text-gray-400 truncate">{r.ownerName} · {r.arrondissement}</p>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0 ${r.currentStatus === 'active' ? 'bg-green-100 text-green-700' : r.currentStatus === 'disputed' ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-500'}`}>
                    {r.currentStatus}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-white border border-gray-100 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-gray-800">Quick Stats</h3>
            <span className="text-xs text-gray-400">At a glance</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg p-4 bg-green-50 text-green-700">
              <p className="text-xs font-semibold opacity-70">Total Titles</p>
              <p className="text-2xl font-black mt-1">{stats?.total ?? '—'}</p>
            </div>
            <Link to="/land-titles?status=active" className="rounded-lg p-4 bg-yellow-50 text-yellow-700 hover:opacity-80 transition">
              <p className="text-xs font-semibold opacity-70">Active</p>
              <p className="text-2xl font-black mt-1">{stats?.active ?? '—'}</p>
            </Link>
            <Link to="/land-titles?status=disputed" className="rounded-lg p-4 bg-red-50 text-red-700 hover:opacity-80 transition">
              <p className="text-xs font-semibold opacity-70">Disputed</p>
              <p className="text-2xl font-black mt-1">{stats?.disputed ?? '—'}</p>
            </Link>
            <Link to="/audit" className="rounded-lg p-4 bg-blue-50 text-blue-700 hover:opacity-80 transition">
              <p className="text-xs font-semibold opacity-70">Audit Logs</p>
              <p className="text-2xl font-black mt-1">→</p>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
