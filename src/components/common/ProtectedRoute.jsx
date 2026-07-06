import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import PageLoader from './PageLoader';

/**
 * Wraps a route — redirects to /login if not authenticated.
 * Optionally accepts:
 * - roles: allowed user roles
 * - institutions: allowed institutions; users with institution='both' pass.
 */
export default function ProtectedRoute({ children, roles, institutions }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <PageLoader />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  if (institutions && user.institution !== 'both' && !institutions.includes(user.institution)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
