import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  Banknote,
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  Repeat,
  Send,
  ShieldAlert,
  X,
} from 'lucide-react';
import api, { getErrorMessage } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import Badge from '../components/common/Badge';
import Avatar from '../components/common/Avatar';
import CountdownBadge from '../components/common/CountdownBadge';
import Modal from '../components/common/Modal';
import CounterOfferModal from '../components/exchange/CounterOfferModal';
import OfferTimeline from '../components/exchange/OfferTimeline';
import {
  EXCHANGE_STATUS_META,
  formatCurrency,
  formatDateTime,
} from '../utils/formatters';

export default function ExchangeDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { socket } = useSocket();
  const toast = useToast();
  const navigate = useNavigate();

  const [exchange, setExchange] = useState(null);
  const [offers, setOffers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState('');

  const [messageText, setMessageText] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  const [partnerTyping, setPartnerTyping] = useState(false);

  const [counterOpen, setCounterOpen] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const chatEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  const fetchExchange = useCallback(async () => {
    try {
      const { data } = await api.get(`/exchanges/${id}`);
      setExchange(data.exchange);
      setOffers(data.offers || []);
      setMessages(data.messages || []);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not load exchange.'));
      navigate('/exchanges');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    setLoading(true);
    fetchExchange();
  }, [fetchExchange]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    if (!socket || !id) return;

    socket.emit('exchange:join', id);

    const handleNewMessage = (payload) => {
      if (payload?.exchangeId !== id || !payload?.message) return;
      setMessages((prev) => {
        if (prev.some((m) => m._id === payload.message._id)) return prev;
        return [...prev, payload.message];
      });
    };

    const handleExchangeUpdated = (payload) => {
      if (payload?.exchangeId !== id) return;
      if (payload.exchange) setExchange(payload.exchange);
      if (payload.offers) setOffers(payload.offers);
    };

    const handleTyping = (payload) => {
      if (payload?.exchangeId !== id || payload?.userId === user?._id) return;
      setPartnerTyping(Boolean(payload.isTyping));
    };

    socket.on('message:new', handleNewMessage);
    socket.on('exchange:updated', handleExchangeUpdated);
    socket.on('exchange:typing', handleTyping);

    return () => {
      socket.emit('exchange:leave', id);
      socket.off('message:new', handleNewMessage);
      socket.off('exchange:updated', handleExchangeUpdated);
      socket.off('exchange:typing', handleTyping);
    };
  }, [socket, id, user?._id]);

  const handleAccept = async () => {
    setActionLoading('accept');
    try {
      const { data } = await api.post(`/exchanges/${id}/accept`);
      setExchange(data.exchange);
      setOffers(data.offers || []);
      toast.success('Proposal accepted. Involved listings are now reserved.');
    } catch (err) {
      toast.error(getErrorMessage(err));
      fetchExchange();
    } finally {
      setActionLoading('');
    }
  };

  const handleReject = async (e) => {
    e.preventDefault();
    setActionLoading('reject');
    try {
      const { data } = await api.post(`/exchanges/${id}/reject`, { reason: rejectReason });
      setExchange(data.exchange);
      setOffers(data.offers || []);
      setRejectModalOpen(false);
      setRejectReason('');
      toast.info('Proposal declined.');
    } catch (err) {
      toast.error(getErrorMessage(err));
      fetchExchange();
    } finally {
      setActionLoading('');
    }
  };

  const handleConfirmCompletion = async () => {
    setActionLoading('confirm');
    try {
      const { data } = await api.post(`/exchanges/${id}/confirm`);
      setExchange(data.exchange);
      setOffers(data.offers || []);
      if (data.exchange.status === 'COMPLETED') {
        toast.success('Exchange finalized. Both parties have confirmed completion.');
      } else {
        toast.success('Completion confirmation recorded.');
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setActionLoading('');
    }
  };

  const handleCancel = async (e) => {
    e.preventDefault();
    setActionLoading('cancel');
    try {
      const { data } = await api.post(`/exchanges/${id}/cancel`, { reason: cancelReason });
      setExchange(data.exchange);
      setOffers(data.offers || []);
      setCancelModalOpen(false);
      setCancelReason('');
      toast.info('Exchange cancelled and reserved listings restored.');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setActionLoading('');
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!messageText.trim() || sendingMsg) return;

    setSendingMsg(true);
    try {
      const { data } = await api.post(`/exchanges/${id}/messages`, { content: messageText });
      setMessageText('');
      socket?.emit('exchange:typing', { exchangeId: id, isTyping: false });
      setMessages((prev) => {
        if (prev.some((m) => m._id === data.message._id)) return prev;
        return [...prev, data.message];
      });
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSendingMsg(false);
    }
  };

  const handleTypingChange = (val) => {
    setMessageText(val);
    if (!socket) return;
    socket.emit('exchange:typing', { exchangeId: id, isTyping: val.trim().length > 0 });
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit('exchange:typing', { exchangeId: id, isTyping: false });
    }, 1500);
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-indigo-700" />
      </div>
    );
  }

  if (!exchange) return null;

  const isInitiator = String(exchange.initiator?._id) === String(user?._id);
  const partner = isInitiator ? exchange.recipient : exchange.initiator;
  const currentOffer = exchange.currentOffer;
  const statusMeta = EXCHANGE_STATUS_META[exchange.status] || EXCHANGE_STATUS_META.PENDING;

  const canRespondToOffer =
    exchange.status === 'PENDING' &&
    currentOffer?.status === 'PENDING' &&
    String(currentOffer?.respondingUser?._id || currentOffer?.respondingUser) === String(user?._id);

  const canWithdrawOffer =
    exchange.status === 'PENDING' &&
    currentOffer?.status === 'PENDING' &&
    String(currentOffer?.proposedBy?._id || currentOffer?.proposedBy) === String(user?._id);

  const iConfirmed = isInitiator ? exchange.initiatorConfirmed : exchange.recipientConfirmed;
  const partnerConfirmed = isInitiator ? exchange.recipientConfirmed : exchange.initiatorConfirmed;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <Link
          to="/exchanges"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Exchange Requests
        </Link>

        <div className="flex items-center gap-2">
          <Badge color={statusMeta.color}>{statusMeta.label}</Badge>
          {currentOffer && exchange.status === 'PENDING' && (
            <CountdownBadge
              expiresAt={currentOffer.expiresAt}
              status={currentOffer.status}
              deadlineLabel={currentOffer.deadlineConfig?.label}
            />
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-2xs space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <Avatar user={partner} size="md" />
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Counterparty
                  </p>
                  <Link
                    to={`/users/${partner?._id}`}
                    className="text-sm font-bold text-slate-900 hover:text-indigo-700"
                  >
                    {partner?.name}
                  </Link>
                </div>
              </div>
              <span className="text-[11px] text-slate-500">
                Initiated {formatDateTime(exchange.createdAt)}
              </span>
            </div>

            {/* Terms Comparison */}
            <div className="grid grid-cols-1 sm:grid-cols-11 items-center gap-3">
              <div className="sm:col-span-5 rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {isInitiator ? 'Your Consideration' : `${exchange.initiator?.name}'s Consideration`}
                </p>
                {currentOffer?.offeredProduct ? (
                  <Link
                    to={`/products/${currentOffer.offeredProduct._id}`}
                    className="mt-2 flex items-center gap-3 group"
                  >
                    <img
                      src={currentOffer.offeredProduct.images?.[0]?.url}
                      alt={currentOffer.offeredProduct.title}
                      className="h-12 w-12 rounded-md object-cover border border-slate-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate group-hover:text-indigo-700">
                        {currentOffer.offeredProduct.title}
                      </p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {formatCurrency(currentOffer.offeredProduct.estimatedValue)}
                      </p>
                    </div>
                  </Link>
                ) : (
                  <div className="mt-2 flex items-center gap-2 text-emerald-700 font-bold text-xs">
                    <Banknote className="h-4 w-4" /> Cash-only proposal
                  </div>
                )}

                {currentOffer?.cashAmount > 0 && (
                  <div className="mt-3 rounded-md bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 tabular-nums">
                    + {formatCurrency(currentOffer.cashAmount)} cash (
                    {currentOffer.cashDirection === 'RECIPIENT_TO_INITIATOR'
                      ? `from ${exchange.recipient?.name}`
                      : `from ${exchange.initiator?.name}`}
                    )
                  </div>
                )}
              </div>

              <div className="sm:col-span-1 flex justify-center">
                <div className="flex h-8 w-8 items-center justify-center rounded-md border border-indigo-200 bg-indigo-50 text-indigo-700">
                  <ArrowLeftRight className="h-4 w-4" />
                </div>
              </div>

              <div className="sm:col-span-5 rounded-lg border border-indigo-200 bg-indigo-50/30 p-4">
                <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                  {isInitiator ? `${exchange.recipient?.name}'s Listing` : 'Your Listing'}
                </p>
                <Link
                  to={`/products/${exchange.targetProduct?._id}`}
                  className="mt-2 flex items-center gap-3 group"
                >
                  <img
                    src={exchange.targetProduct?.images?.[0]?.url}
                    alt={exchange.targetProduct?.title}
                    className="h-12 w-12 rounded-md object-cover border border-slate-200 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate group-hover:text-indigo-700">
                      {exchange.targetProduct?.title}
                    </p>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      {formatCurrency(exchange.targetProduct?.estimatedValue)}
                    </p>
                  </div>
                </Link>
              </div>
            </div>

            {/* Action Area */}
            {exchange.status === 'PENDING' && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                {canRespondToOffer ? (
                  <div className="space-y-3">
                    <p className="text-xs font-semibold text-slate-800">
                      Offer v{currentOffer.version} is awaiting your formal response:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={Boolean(actionLoading)}
                        onClick={handleAccept}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 transition"
                      >
                        {actionLoading === 'accept' ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Check className="h-3.5 w-3.5" />
                        )}
                        Accept &amp; Reserve
                      </button>

                      <button
                        type="button"
                        disabled={Boolean(actionLoading)}
                        onClick={() => setCounterOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-60 transition"
                      >
                        <Repeat className="h-3.5 w-3.5" />
                        Issue Counteroffer
                      </button>

                      <button
                        type="button"
                        disabled={Boolean(actionLoading)}
                        onClick={() => setRejectModalOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60 transition"
                      >
                        <X className="h-3.5 w-3.5" />
                        Decline
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs text-slate-600">
                      <Clock className="h-4 w-4 text-indigo-700" />
                      <span>
                        Awaiting response from <strong>{partner?.name}</strong> on Offer v
                        {currentOffer?.version}.
                      </span>
                    </div>
                    {canWithdrawOffer && (
                      <button
                        type="button"
                        onClick={() => setCancelModalOpen(true)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        Withdraw Proposal
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {exchange.status === 'ACCEPTED' && (
              <div className="rounded-lg border border-indigo-200 bg-indigo-50/50 p-4 space-y-4">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-indigo-700 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-950">
                      Accepted — Involved Listings Reserved
                    </h3>
                    <p className="mt-0.5 text-xs text-indigo-900/80">
                      Coordinate inspection and transfer in the conversation panel. Both parties must
                      confirm completion to finalize the exchange.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div
                    className={`rounded-lg border p-3 text-xs ${
                      iConfirmed
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    <p className="font-bold">Your Confirmation</p>
                    <p className="mt-0.5 text-[11px]">
                      {iConfirmed ? '✓ Confirmed by you' : 'Pending confirmation'}
                    </p>
                  </div>
                  <div
                    className={`rounded-lg border p-3 text-xs ${
                      partnerConfirmed
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    <p className="font-bold">{partner?.name}&apos;s Confirmation</p>
                    <p className="mt-0.5 text-[11px]">
                      {partnerConfirmed ? `✓ Confirmed by ${partner?.name}` : 'Awaiting confirmation'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  {!iConfirmed ? (
                    <button
                      type="button"
                      disabled={Boolean(actionLoading)}
                      onClick={handleConfirmCompletion}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60 transition"
                    >
                      {actionLoading === 'confirm' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      Confirm Completion
                    </button>
                  ) : (
                    <span className="text-xs font-semibold text-emerald-700">
                      ✓ Confirmed. Awaiting {partner?.name}.
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => setCancelModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 transition"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Cancel Safely
                  </button>
                </div>
              </div>
            )}

            {exchange.status === 'TIMED_OUT' && (
              <div className="flex items-start gap-2.5 rounded-lg border border-orange-200 bg-orange-50 p-4 text-xs text-orange-900">
                <AlertTriangle className="h-4 w-4 text-orange-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Exchange Timed Out</p>
                  <p className="text-orange-800 mt-0.5">
                    The configured response deadline elapsed without action. All offer versions
                    remain archived in your transaction history.
                  </p>
                </div>
              </div>
            )}

            {exchange.status === 'COMPLETED' && (
              <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
                <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Exchange Completed</p>
                  <p className="text-emerald-800 mt-0.5">
                    Finalized on {formatDateTime(exchange.completedAt)}. Involved listings are
                    marked Exchanged.
                  </p>
                </div>
              </div>
            )}

            {exchange.status === 'CANCELLED' && (
              <div className="rounded-lg border border-slate-200 bg-slate-100 p-4 text-xs text-slate-700">
                <p className="font-bold">
                  Cancelled by {exchange.cancelledBy?.name || 'participant'}
                </p>
                {exchange.cancellationReason && (
                  <p className="text-slate-600 mt-1">Reason: {exchange.cancellationReason}</p>
                )}
              </div>
            )}
          </div>

          <OfferTimeline offers={offers} exchange={exchange} />
        </div>

        {/* Right Column: Messaging Panel */}
        <div className="lg:col-span-5">
          <div className="flex h-[600px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs lg:sticky lg:top-20">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3.5">
              <div className="flex items-center gap-3">
                <Avatar user={partner} size="sm" />
                <div>
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                    Exchange Correspondence
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    {partnerTyping ? (
                      <span className="text-indigo-700 font-medium">{partner?.name} is typing...</span>
                    ) : (
                      `Direct thread with ${partner?.name}`
                    )}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
                <span className="h-2 w-2 rounded-full bg-emerald-500" /> Live
              </span>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-slate-50/40">
              {messages.map((msg) => {
                if (msg.type === 'SYSTEM') {
                  return (
                    <div key={msg._id} className="flex justify-center my-2">
                      <span className="rounded-md border border-slate-200 bg-white px-3 py-1 text-[11px] font-medium text-slate-600 text-center max-w-[92%]">
                        {msg.content}
                      </span>
                    </div>
                  );
                }

                const mine = String(msg.sender?._id || msg.sender) === String(user?._id);
                return (
                  <div key={msg._id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[82%] rounded-xl px-3.5 py-2.5 text-xs shadow-2xs ${
                        mine
                          ? 'bg-indigo-700 text-white'
                          : 'bg-white border border-slate-200 text-slate-800'
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words leading-relaxed">{msg.content}</p>
                      <p
                        className={`mt-1 text-[10px] tabular-nums ${
                          mine ? 'text-indigo-200 text-right' : 'text-slate-400'
                        }`}
                      >
                        {new Date(msg.createdAt).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                  </div>
                );
              })}
              <div ref={chatEndRef} />
            </div>

            <form
              onSubmit={handleSendMessage}
              className="flex items-center gap-2 border-t border-slate-200 bg-white p-3"
            >
              <input
                type="text"
                value={messageText}
                onChange={(e) => handleTypingChange(e.target.value)}
                placeholder="Write a message regarding inspection or handoff..."
                className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs focus:border-indigo-600 focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={!messageText.trim() || sendingMsg}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-700 text-white hover:bg-indigo-800 disabled:opacity-40 transition shrink-0"
                aria-label="Send message"
              >
                {sendingMsg ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </button>
            </form>
          </div>
        </div>
      </div>

      <CounterOfferModal
        isOpen={counterOpen}
        onClose={() => setCounterOpen(false)}
        exchange={exchange}
        currentOffer={currentOffer}
        onSuccess={(data) => {
          setExchange(data.exchange);
          setOffers(data.offers || []);
          setMessages(data.messages || []);
        }}
      />

      <Modal
        isOpen={rejectModalOpen}
        onClose={() => setRejectModalOpen(false)}
        title="Decline Exchange Proposal"
        subtitle="Provide an optional reason for declining this offer."
      >
        <form onSubmit={handleReject} className="space-y-4">
          <textarea
            rows={3}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="e.g. Valuation gap or looking for a different item category..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRejectModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={actionLoading === 'reject'}
              className="rounded-lg bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800"
            >
              Decline Proposal
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={cancelModalOpen}
        onClose={() => setCancelModalOpen(false)}
        title={exchange.status === 'ACCEPTED' ? 'Cancel Accepted Exchange' : 'Withdraw Proposal'}
        subtitle={
          exchange.status === 'ACCEPTED'
            ? 'All listings reserved under this exchange will be restored to Available.'
            : 'This action withdraws your pending proposal.'
        }
      >
        <form onSubmit={handleCancel} className="space-y-4">
          <textarea
            rows={3}
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="State reason for cancellation..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCancelModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Return
            </button>
            <button
              type="submit"
              disabled={actionLoading === 'cancel'}
              className="rounded-lg bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800"
            >
              Confirm Cancellation
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
