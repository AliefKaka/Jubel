import { Link } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';
import { formatRupiah } from '../../lib/feeCalculator';

export function Navbar() {
  const { profile, signOut } = useAuthStore();

  return (
    <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-950/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link to="/" className="text-lg font-bold tracking-tight text-white">
          Rekber<span className="text-indigo-500">Game</span>
        </Link>

        <nav className="flex items-center gap-4 text-sm">
          <Link to="/" className="text-slate-300 hover:text-white">Marketplace</Link>
          {profile && (
            <>
              <Link to="/dashboard/buyer" className="text-slate-300 hover:text-white">Transaksi</Link>
              {(profile.role === 'seller' || profile.role === 'founder') && (
                <Link to="/dashboard/seller" className="text-slate-300 hover:text-white">Seller</Link>
              )}
              {(profile.role === 'admin_rekber' || profile.role === 'founder') && (
                <Link to="/dashboard/admin" className="text-slate-300 hover:text-white">Admin Rekber</Link>
              )}
              {profile.role === 'founder' && (
                <Link to="/dashboard/founder" className="font-semibold text-amber-400 hover:text-amber-300">
                  Founder Panel
                </Link>
              )}
              <span className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-1 font-mono text-xs text-emerald-400 tabular-nums">
                {formatRupiah(profile.balance)}
              </span>
              <button
                onClick={signOut}
                className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
              >
                Keluar
              </button>
            </>
          )}
          {!profile && (
            <Link to="/login" className="rounded-lg bg-indigo-600 px-4 py-1.5 font-medium text-white hover:bg-indigo-500">
              Masuk
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
