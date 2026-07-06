import { useAuthContext } from '../context/AuthContext';

/**
 * Convenience hook — exposes auth state and actions.
 */
export function useAuth() {
  return useAuthContext();
}
