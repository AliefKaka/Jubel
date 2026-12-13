import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';
import type { UserRole } from '../../types/database';

interface RoleGuardProps {
  allowedRoles: UserRole[];
  requireVerifiedKyc?: boolean;
  children: React.ReactNode;
}

export function RoleGuard({ allowedRoles, requireVerifiedKyc = false, children }: RoleGuardProps) {
  const { profile, loading } = useAuthStore();

  if (loading) return <div className="p-6 text-sm text-slate-400">Memuat sesi...</div>;
  if (!profile || !profile.is_active) return <Navigate to="/login" replace />;

  if (profile.role === 'founder') return <>{children}</>;
  if (!allowedRoles.includes(profile.role)) return <Navigate to="/" replace />;
  if (requireVerifiedKyc && profile.kyc_status !== 'verified') {
    return <Navigate to="/kyc" replace />;
  }

  return <>{children}</>;
}
