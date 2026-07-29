import { useAuth } from '../../hooks/useAuth';
import LandTenureDashboard from './LandTenureDashboard';
import AdminDashboard from './AdminDashboard';

/**
 * Smart router — admins get the system-wide overview, everyone else the
 * Land Tenure registry dashboard (single-institution deployment).
 */
export default function DashboardPage() {
  const { user } = useAuth();

  if (user?.role === 'admin') return <AdminDashboard />;
  return <LandTenureDashboard />;
}
