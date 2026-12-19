import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Calendar, Clock, Edit3, Loader2, MapPin, Package, ShieldCheck } from 'lucide-react';
import api, { getErrorMessage } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/common/Avatar';
import ProductCard from '../components/common/ProductCard';
import EmptyState from '../components/common/EmptyState';

export default function ProfilePage() {
  const { id } = useParams();
  const { user: currentUser } = useAuth();
  const toast = useToast();

  const targetUserId = id || currentUser?._id;
  const isOwnProfile = !id || String(id) === String(currentUser?._id);

  const [profile, setProfile] = useState(null);
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!targetUserId) return;
    const loadProfile = async () => {
      setLoading(true);
      try {
        const { data } = await api.get(`/users/${targetUserId}`);
        setProfile(data.user);
        setListings(data.listings || []);
      } catch (err) {
        toast.error(getErrorMessage(err, 'Could not load profile.'));
      } finally {
        setLoading(false);
      }
    };
    loadProfile();
  }, [targetUserId]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-indigo-700" />
      </div>
    );
  }

  if (!profile) return null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-5">
            <Avatar user={profile} size="xl" />
            <div>
              <h1 className="text-2xl font-bold text-slate-900">{profile.name}</h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                {profile.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    {profile.location}
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  Member since{' '}
                  {new Date(profile.createdAt).toLocaleDateString('en-IN', {
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {profile.completedSwapsCount || 0} completed swaps
                </span>
              </div>
              {profile.bio && (
                <p className="mt-2.5 max-w-2xl text-xs text-slate-600 leading-relaxed">
                  {profile.bio}
                </p>
              )}
            </div>
          </div>

          {isOwnProfile && (
            <Link
              to="/profile/edit"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-700 px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-indigo-800 transition shrink-0"
            >
              <Edit3 className="h-3.5 w-3.5" /> Edit Account &amp; Policy
            </Link>
          )}
        </div>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-slate-100 pt-6">
          <div className="rounded-lg bg-slate-50 p-4 border border-slate-200/80">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Active Listings
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
              {profile.activeListingsCount ?? listings.length}
            </p>
          </div>
          <div className="rounded-lg bg-slate-50 p-4 border border-slate-200/80">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Completed Exchanges
            </p>
            <p className="mt-1 text-2xl font-bold text-emerald-700 tabular-nums">
              {profile.completedSwapsCount || 0}
            </p>
          </div>
          <div className="rounded-lg bg-indigo-50/50 p-4 border border-indigo-200/80">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-800 flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" /> Default Deadline Policy
            </p>
            <p className="mt-1 text-base font-bold text-indigo-950">
              {profile.defaultResponseDeadline?.label || 'No limit'}
            </p>
          </div>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-5">
          <h2 className="text-lg font-bold text-slate-900">
            {isOwnProfile ? 'Active Inventory' : `Active Listings by ${profile.name}`}
          </h2>
          {isOwnProfile && (
            <Link to="/my-listings" className="text-xs font-semibold text-indigo-700 hover:underline">
              Manage Inventory →
            </Link>
          )}
        </div>

        {listings.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No active listings"
            description={
              isOwnProfile
                ? 'Publish a product listing to start receiving exchange proposals.'
                : 'This user currently has no active listings.'
            }
            actionLabel={isOwnProfile ? 'Publish Listing' : undefined}
            actionTo={isOwnProfile ? '/listings/new' : undefined}
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {listings.map((p) => (
              <ProductCard key={p._id} product={p} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
