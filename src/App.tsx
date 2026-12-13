import { useEffect } from 'react';
import { Route, Routes } from 'react-router-dom';
import { useAuthStore } from './store/useAuthStore';
import { Navbar } from './components/layout/Navbar';
import { RoleGuard } from './components/guards/RoleGuard';
import { MarketplacePage } from './pages/MarketplacePage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ForumDetailPage } from './pages/ForumDetailPage';
import { KycUploadForm } from './components/kyc/KycUploadForm';
import { BuyerDashboard } from './pages/dashboard/BuyerDashboard';
import { SellerDashboard } from './pages/dashboard/SellerDashboard';
import { AdminRekberDashboard } from './pages/dashboard/AdminRekberDashboard';
import { FounderDashboard } from './pages/dashboard/FounderDashboard';

export default function App() {
  const initialize = useAuthStore((s) => s.initialize);

  useEffect(() => {
    initialize();
  }, [initialize]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Navbar />
      <Routes>
        <Route path="/" element={<MarketplacePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/kyc" element={<RoleGuard allowedRoles={['buyer', 'seller', 'admin_rekber']}><div className="p-6"><KycUploadForm /></div></RoleGuard>} />
        <Route path="/forum/:transactionId" element={<RoleGuard allowedRoles={['buyer', 'seller', 'admin_rekber']}><ForumDetailPage /></RoleGuard>} />
        <Route path="/dashboard/buyer" element={<RoleGuard allowedRoles={['buyer', 'seller', 'admin_rekber']}><BuyerDashboard /></RoleGuard>} />
        <Route path="/dashboard/seller" element={<RoleGuard allowedRoles={['seller']} requireVerifiedKyc><SellerDashboard /></RoleGuard>} />
        <Route path="/dashboard/admin" element={<RoleGuard allowedRoles={['admin_rekber']} requireVerifiedKyc><AdminRekberDashboard /></RoleGuard>} />
        <Route path="/dashboard/founder" element={<RoleGuard allowedRoles={['founder']}><FounderDashboard /></RoleGuard>} />
      </Routes>
    </div>
  );
}
