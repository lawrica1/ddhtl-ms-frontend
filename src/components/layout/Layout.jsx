import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import OfflineBanner from './OfflineBanner';
import { useOfflineQueue } from '../../hooks/useOfflineQueue';

export default function Layout() {
  const { queueCount } = useOfflineQueue();

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <Sidebar queueCount={queueCount} />
      <div className="flex flex-col flex-1 overflow-hidden">
        <OfflineBanner />
        <Header />
        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
