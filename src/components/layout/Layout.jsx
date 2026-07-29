import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import OfflineBanner from './OfflineBanner';
import { useOfflineQueue } from '../../hooks/useOfflineQueue';

export default function Layout() {
  const { queueCount } = useOfflineQueue();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="layout-shell flex h-screen bg-gray-50 overflow-hidden">
      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar — hidden on mobile, slide-over when toggled. Also hidden when printing
          a page (e.g. the certificate generator) that supplies its own print layout. */}
      <div className={`
        no-print fixed inset-y-0 left-0 z-50 transform transition-transform duration-200 ease-in-out md:relative md:translate-x-0 md:z-auto
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        <Sidebar queueCount={queueCount} onClose={() => setSidebarOpen(false)} />
      </div>

      <div className="flex flex-col flex-1 overflow-hidden w-full">
        <div className="no-print">
          <OfflineBanner />
          <Header onMenuToggle={() => setSidebarOpen(true)} />
        </div>
        <main className="layout-main flex-1 overflow-y-auto p-4 md:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
