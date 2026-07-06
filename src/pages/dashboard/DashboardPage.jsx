import { useAuth } from '../../hooks/useAuth';
import LandTenureDashboard from './LandTenureDashboard';
import AdminDashboard from './AdminDashboard';

/**
 * Smart router — sends users to the dashboard that matches their institution.
 * - land_tenure   → LandTenureDashboard
 * - both (admin)  → AdminDashboard (overview)
 * - other         → LandTenureDashboard (default)
 */
export default function DashboardPage() {
  const { user } = useAuth();

  if (user?.institution === 'both') return <AdminDashboard />;
  return <LandTenureDashboard />;
}
