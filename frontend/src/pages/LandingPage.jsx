import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  Clock,
  Lock,
  MessageSquare,
  Repeat,
} from 'lucide-react';
import api from '../api/axios';
import ProductCard from '../components/common/ProductCard';
import { useAuth } from '../context/AuthContext';

export default function LandingPage() {
  const { isAuthenticated } = useAuth();
  const [featured, setFeatured] = useState([]);

  useEffect(() => {
    api
      .get('/products?limit=4&status=AVAILABLE')
      .then(({ data }) => setFeatured(data.products || []))
      .catch(() => {});
  }, []);

  return (
    <div className="bg-[#F8FAFC]">
      {/* Executive Hero Section */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-md border border-indigo-200 bg-indigo-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-indigo-800">
                Peer-to-Peer Asset &amp; Product Exchange
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-[2.75rem] lg:leading-[1.15]">
                Structured direct product exchanges without conventional buy-sell friction.
              </h1>

              <p className="max-w-xl text-sm sm:text-base text-slate-600 leading-relaxed">
                SwapSpace enables verified peers to propose asset-for-asset trades, balance
                valuations with cash consideration, negotiate versioned counteroffers, and enforce
                configurable response deadlines.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/explore"
                  className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 px-5 py-2.5 text-sm font-semibold text-white shadow-2xs hover:bg-indigo-800 transition"
                >
                  Browse Directory
                  <ArrowRight className="h-4 w-4" />
                </Link>
                {isAuthenticated ? (
                  <Link
                    to="/listings/new"
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition"
                  >
                    Publish Listing
                  </Link>
                ) : (
                  <Link
                    to="/register"
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition"
                  >
                    Register Account
                  </Link>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-slate-100 text-xs font-medium text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  Product + Cash Balancing
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  Atomic Listing Reservation
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  Automated Expiry Enforcement
                </span>
              </div>
            </div>

            {/* Structured Exchange Ledger Preview */}
            <div className="lg:col-span-6">
              <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Sample Exchange Proposal • Version 1
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-800 tabular-nums">
                    <Clock className="h-3 w-3" /> 24h Response Window
                  </span>
                </div>

                <div className="p-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-11 items-center gap-3">
                    <div className="sm:col-span-5 rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Proposed Consideration
                      </span>
                      <p className="mt-1 text-sm font-bold text-slate-900">
                        27&quot; 4K Studio Monitor
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        Est. Valuation: ₹25,000
                      </p>
                      <div className="mt-3 inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 tabular-nums">
                        + ₹5,000 cash balance
                      </div>
                    </div>

                    <div className="sm:col-span-1 flex justify-center">
                      <div className="flex h-8 w-8 items-center justify-center rounded-md border border-indigo-200 bg-indigo-50 text-indigo-700">
                        <ArrowLeftRight className="h-4 w-4" />
                      </div>
                    </div>

                    <div className="sm:col-span-5 rounded-lg border border-indigo-200 bg-indigo-50/30 p-4">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                        Target Listing
                      </span>
                      <p className="mt-1 text-sm font-bold text-slate-900">
                        MacBook Pro 14&quot;
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        Est. Valuation: ₹40,000
                      </p>
                      <div className="mt-3 inline-flex items-center rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700">
                        Accept / Decline / Counter
                      </div>
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-slate-900 px-4 py-2.5 text-xs text-slate-300 flex items-center justify-between">
                    <span>Involved assets lock atomically upon acceptance until dual confirmation.</span>
                    <span className="font-semibold text-indigo-300 shrink-0 ml-2">Verified Flow</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Platform Architecture */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="border-b border-slate-200 pb-5">
          <p className="text-[11px] font-bold uppercase tracking-widest text-indigo-700">
            Platform Controls
          </p>
          <h2 className="mt-1 text-2xl font-bold text-slate-900">
            Designed for transparent, conflict-free asset exchanges
          </h2>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: Repeat,
              title: 'Multi-Mode Valuation',
              desc: 'Propose direct product swaps, cash-only offers, or hybrid product-plus-cash terms.',
            },
            {
              icon: Clock,
              title: 'Configurable Deadlines',
              desc: 'Select No limit (default), 6h–7d presets, or custom durations enforced automatically.',
            },
            {
              icon: Lock,
              title: 'Atomic Asset Locking',
              desc: 'Accepting an offer reserves both listings immediately to prevent concurrent double-booking.',
            },
            {
              icon: MessageSquare,
              title: 'Versioned Negotiation',
              desc: 'Maintain an immutable audit trail of counteroffers alongside real-time messaging.',
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-2xs"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-indigo-100 bg-indigo-50 text-indigo-700">
                <item.icon className="h-4 w-4" />
              </div>
              <h3 className="mt-3.5 text-sm font-bold text-slate-900">{item.title}</h3>
              <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Active Directory Preview */}
      {featured.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between border-b border-slate-200 pb-4 mb-6">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-indigo-700">
                Marketplace Directory
              </p>
              <h2 className="mt-1 text-xl font-bold text-slate-900">Recent Available Listings</h2>
            </div>
            <Link
              to="/explore"
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:text-indigo-800"
            >
              View full directory <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
