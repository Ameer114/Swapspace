import { Link } from 'react-router-dom';
import { ArrowLeftRight } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white mt-auto">
      <div className="mx-auto flex max-w-7xl flex-col sm:flex-row items-center justify-between gap-4 px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2.5">
          <div className="flex h-6 w-6 items-center justify-center rounded-md bg-indigo-700 text-white">
            <ArrowLeftRight className="h-3.5 w-3.5" />
          </div>
          <span className="text-sm font-bold text-slate-900">SwapSpace</span>
          <span className="text-xs text-slate-300">|</span>
          <span className="text-xs text-slate-500">
            Peer-to-Peer Product Exchange Platform
          </span>
        </div>
        <div className="flex items-center gap-6 text-xs font-medium text-slate-500">
          <Link to="/explore" className="hover:text-indigo-700 transition">
            Marketplace Directory
          </Link>
          <Link to="/exchanges" className="hover:text-indigo-700 transition">
            Active Exchanges
          </Link>
          <Link to="/history" className="hover:text-indigo-700 transition">
            Transaction History
          </Link>
        </div>
      </div>
    </footer>
  );
}
