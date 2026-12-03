import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  Handshake,
  CheckCircle2,
  XCircle,
  RefreshCw,
  ArrowLeft,
  Send,
  ShoppingBag,
  Phone,
  Clock,
  MapPin,
  X,
  MessageSquare,
} from 'lucide-react';
import { useRecoilValue } from 'recoil';
import tokenAtom from '../hooks/tokenAtom';
import { useUserProfilePrefill } from '../hooks/useUserProfilePrefill';
import { useLocationContext } from '../contexts/LocationContext';
import {
  PaymentPlanSelector,
  PaymentPlanType,
  getPlanBreakdown,
} from '../components/UpiPaymentModal';
import { openRazorpayCheckout } from '../utils/razorpayCheckout';

interface HistoryEntry {
  senderRole: 'buyer' | 'farmer';
  price: number;
  note: string;
  createdAt: string;
}

interface NegotiationItem {
  _id: string;
  productName: string;
  productImage?: string;
  unit: string;
  originalPrice: number;
  quantity: number;
  proposedPrice: number;
  counterPrice?: number | null;
  finalAgreedPrice?: number | null;
  message?: string;
  status: 'Pending' | 'Countered' | 'Accepted' | 'Rejected' | 'Ordered';
  history: HistoryEntry[];
  buyer?: {
    firstName?: string;
    lastName?: string;
    phone?: string;
    email?: string;
    city?: string;
    state?: string;
  };
  farmer?: {
    firstName?: string;
    lastName?: string;
    phone?: string;
    email?: string;
    state?: string;
  };
  createdAt: string;
  updatedAt: string;
}

const Requests: React.FC = () => {
  const navigate = useNavigate();
  const role = localStorage.getItem('role') || 'farmer';
  const isBuyer = role === 'buyer';
  const token =
    useRecoilValue(tokenAtom) ||
    localStorage.getItem('token') ||
    localStorage.getItem('authToken');

  const [negotiations, setNegotiations] = useState<NegotiationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [counterInputs, setCounterInputs] = useState<Record<string, string>>({});
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  // Convert-to-order modal for Buyer
  const [checkoutItem, setCheckoutItem] = useState<NegotiationItem | null>(null);
  const [deliveryAddress, setDeliveryAddress] = useState({
    street: '',
    city: '',
    state: 'Gujarat',
    pincode: '',
    phone: '',
  });
  const [converting, setConverting] = useState(false);
  const [paymentPlan, setPaymentPlan] = useState<PaymentPlanType>('FULL_ONLINE');

  const userProfile = useUserProfilePrefill();
  const { locationConfig } = useLocationContext();

  useEffect(() => {
    if (!userProfile.loaded) return;
    setDeliveryAddress((prev) => ({
      ...prev,
      city: prev.city || locationConfig.district || '',
      state: userProfile.state || locationConfig.state || prev.state,
      phone: prev.phone || userProfile.phone || '',
    }));
  }, [userProfile.loaded, userProfile.state, userProfile.phone, locationConfig.district, locationConfig.state]);

  const fetchNegotiations = async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const endpoint = isBuyer ? 'buyer' : 'farmer';
      const res = await axios.get(`http://localhost:5000/api/negotiations/${endpoint}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setNegotiations(res.data || []);
    } catch (err: any) {
      console.error('Fetch negotiations error:', err);
      toast.error(err.response?.data?.message || 'Failed to load price negotiations');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNegotiations();
  }, [role]);

  const handleRespond = async (
    id: string,
    action: 'accept' | 'reject' | 'counter'
  ) => {
    const counterPrice = counterInputs[id];
    if (action === 'counter' && (!counterPrice || Number(counterPrice) <= 0)) {
      toast.warn('Please enter a valid counter price');
      return;
    }

    setSubmittingId(id);
    try {
      const res = await axios.put(
        `http://localhost:5000/api/negotiations/${id}/respond`,
        {
          action,
          counterPrice: action === 'counter' ? Number(counterPrice) : undefined,
          note: noteInputs[id] || undefined,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      toast.success(res.data?.message || 'Negotiation updated!');
      setCounterInputs((prev) => ({ ...prev, [id]: '' }));
      setNoteInputs((prev) => ({ ...prev, [id]: '' }));
      fetchNegotiations();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update negotiation');
    } finally {
      setSubmittingId(null);
    }
  };

  const handleConvertToOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutItem) return;
    if (!deliveryAddress.street || !deliveryAddress.city || !deliveryAddress.phone) {
      toast.error('Please fill street, city, and contact phone');
      return;
    }

    const total = (checkoutItem.finalAgreedPrice || checkoutItem.proposedPrice) * checkoutItem.quantity;
    const activePlan: PaymentPlanType =
      paymentPlan === 'FULL_COD' && total > 2000 ? 'COD_20_ADVANCE' : paymentPlan;
    const breakdown = getPlanBreakdown(total, activePlan);

    if (activePlan !== 'FULL_COD' && breakdown.payNow > 0) {
      setConverting(true);
      try {
        const rzpResult = await openRazorpayCheckout({
          amountINR: breakdown.payNow,
          description: `${breakdown.label} • ${checkoutItem.productName} (${checkoutItem.quantity} ${checkoutItem.unit})`,
          prefill: {
            name: userProfile.fullName,
            email: userProfile.email,
            contact: deliveryAddress.phone || userProfile.phone,
          },
          notes: {
            negotiationId: checkoutItem._id,
            paymentPlan: activePlan,
          },
        });
        await submitNegotiatedOrder(
          activePlan,
          rzpResult.razorpay_payment_id,
          rzpResult.paymentInstrument,
          rzpResult.razorpay_order_id,
          rzpResult.razorpay_payment_id
        );
      } catch (err: any) {
        if (err?.message !== 'PAYMENT_CANCELLED') {
          toast.error(err?.response?.data?.message || err?.message || 'Razorpay payment failed');
        } else {
          toast.info('Payment cancelled');
        }
        setConverting(false);
      }
      return;
    }

    await submitNegotiatedOrder(activePlan, '', 'Cash on Delivery');
  };

  const submitNegotiatedOrder = async (
    activePlan: PaymentPlanType,
    transactionRef: string,
    paymentInstrument?: string,
    razorpayOrderId?: string,
    razorpayPaymentId?: string
  ) => {
    if (!checkoutItem) return;
    setConverting(true);
    try {
      const total = (checkoutItem.finalAgreedPrice || checkoutItem.proposedPrice) * checkoutItem.quantity;
      const breakdown = getPlanBreakdown(total, activePlan);
      await axios.post(
        `http://localhost:5000/api/negotiations/${checkoutItem._id}/convert-to-order`,
        {
          deliveryAddress,
          paymentPlan: activePlan,
          paymentMethod: breakdown.label,
          transactionRef,
          razorpayOrderId: razorpayOrderId || '',
          razorpayPaymentId: razorpayPaymentId || '',
          paymentInstrument: paymentInstrument || breakdown.label,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success('Order confirmed at negotiated price!');
      setCheckoutItem(null);
      navigate('/history');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to create order');
    } finally {
      setConverting(false);
    }
  };

  const filtered = negotiations.filter((n) =>
    statusFilter === 'all' ? true : n.status === statusFilter
  );

  const badgeStyle = (status: string) => {
    switch (status) {
      case 'Accepted':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200';
      case 'Ordered':
        return 'bg-blue-50 text-blue-800 border-blue-200';
      case 'Countered':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'Rejected':
        return 'bg-rose-50 text-rose-800 border-rose-200';
      default:
        return 'bg-yellow-50 text-yellow-800 border-yellow-200';
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-16 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-[#E8E4DA] pb-5">
        <div>
          <button
            onClick={() => navigate(isBuyer ? '/buyer-products' : '/home')}
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#5C6B5F] hover:text-[#18392B] mb-2 uppercase tracking-wider"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {isBuyer ? 'Back to Marketplace' : 'Back to Dashboard'}
          </button>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold text-[#1A261D] tracking-tight">
              Price Negotiations &amp; Counter-Bidding
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EEF4EF] text-[#1E3F2D] border border-[#D5E4D8]">
              Live Bidding
            </span>
          </div>
          <p className="text-sm text-[#5C6B5F] mt-1">
            {isBuyer
              ? 'Track your price bids, respond to farmer counter-offers, and place orders at agreed rates.'
              : 'Review incoming buyer bids, send counter-offers, or lock wholesale deals directly.'}
          </p>
        </div>

        <button
          onClick={fetchNegotiations}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#FAF8F3] hover:bg-[#F2EDE2] border border-[#E8E4DA] rounded-xl text-xs font-semibold text-[#1A261D] shadow-soft-xs"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Bids
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {['all', 'Pending', 'Countered', 'Accepted', 'Ordered', 'Rejected'].map((st) => (
          <button
            key={st}
            onClick={() => setStatusFilter(st)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${statusFilter === st
                ? 'bg-[#1E3F2D] text-[#FAF8F3] shadow-soft-sm'
                : 'bg-[#FAF8F3] text-[#5C6B5F] hover:text-[#1A261D] hover:bg-[#F2EDE2] border border-[#E8E4DA]'
              }`}
          >
            {st === 'all'
              ? `All (${negotiations.length})`
              : `${st} (${negotiations.filter((n) => n.status === st).length})`}
          </button>
        ))}
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex justify-center py-20">
          <div className="animate-spin rounded-full h-9 w-9 border-t-2 border-b-2 border-[#1E3F2D]" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-[#FAF8F3] rounded-2xl p-12 text-center border border-[#E8E4DA] max-w-lg mx-auto shadow-soft-sm">
          <div className="w-14 h-14 bg-[#EEF4EF] text-[#1E3F2D] rounded-2xl flex items-center justify-center mx-auto mb-4 border border-[#D5E4D8]">
            <Handshake className="w-7 h-7" />
          </div>
          <h3 className="text-lg font-bold text-[#1A261D]">No Active Price Negotiations</h3>
          <p className="text-xs text-[#5C6B5F] mt-2 leading-relaxed">
            {isBuyer
              ? 'Visit the marketplace and click "Negotiate Price" on any crop lot to propose a custom bulk price.'
              : 'When commercial buyers propose custom rates for your crops, their offers will appear here for your approval or counter-offer.'}
          </p>
          {isBuyer && (
            <button
              onClick={() => navigate('/buyer-products')}
              className="mt-5 px-5 py-2.5 bg-[#1E3F2D] hover:bg-[#152F21] text-white rounded-xl text-xs font-semibold"
            >
              Browse Marketplace
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {filtered.map((neg) => {
            const otherParty = isBuyer ? neg.farmer : neg.buyer;
            const otherName = otherParty
              ? `${otherParty.firstName || ''} ${otherParty.lastName || ''}`.trim() || (isBuyer ? 'Farmer' : 'Buyer')
              : isBuyer
                ? 'Verified Farmer'
                : 'Verified Buyer';

            const imgUrl = neg.productImage
              ? `http://localhost:5000${neg.productImage}`
              : 'https://images.unsplash.com/photo-1574943320219-553eb213f72d?auto=format&fit=crop&w=300&q=80';

            const activeRate = neg.finalAgreedPrice || neg.counterPrice || neg.proposedPrice;
            const canFarmerAct = !isBuyer && neg.status === 'Pending';
            const canBuyerCounterAct = isBuyer && neg.status === 'Countered';

            return (
              <div
                key={neg._id}
                className="bg-white rounded-2xl border border-[#E8E4DA] shadow-soft-sm p-5 md:p-6 space-y-4"
              >
                {/* Top Summary */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#EFECE3] pb-4">
                  <div className="flex items-center gap-4">
                    <img
                      src={imgUrl}
                      alt={neg.productName}
                      className="w-16 h-16 rounded-xl object-cover border border-[#E8E4DA]"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src =
                          'https://images.unsplash.com/photo-1574943320219-553eb213f72d?auto=format&fit=crop&w=300&q=80';
                      }}
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-bold text-[#1A261D]">{neg.productName}</h3>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${badgeStyle(
                            neg.status
                          )}`}
                        >
                          {neg.status}
                        </span>
                      </div>
                      <div className="text-xs text-[#5C6B5F] flex flex-wrap items-center gap-x-4 gap-y-1 mt-1">
                        <span>
                          {isBuyer ? 'Farmer:' : 'Buyer:'}{' '}
                          <strong className="text-[#1A261D]">{otherName}</strong>
                        </span>
                        {otherParty?.phone && (
                          <a
                            href={`tel:${otherParty.phone}`}
                            className="inline-flex items-center gap-1 text-[#1E3F2D] font-semibold hover:underline"
                          >
                            <Phone className="w-3 h-3" /> {otherParty.phone}
                          </a>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {new Date(neg.updatedAt).toLocaleDateString('en-IN')}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Price Comparison Metrics */}
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="px-3.5 py-2 rounded-xl bg-[#FAF8F3] border border-[#E8E4DA] text-center">
                      <span className="text-[10px] uppercase font-bold text-[#7F8B82] block">
                        Asking Rate
                      </span>
                      <span className="text-sm font-bold text-[#5C6B5F] line-through">
                        ₹{neg.originalPrice}/{neg.unit}
                      </span>
                    </div>

                    <div className="px-3.5 py-2 rounded-xl bg-[#EEF4EF] border border-[#C6DFCA] text-center">
                      <span className="text-[10px] uppercase font-bold text-[#1E3F2D] block">
                        {neg.status === 'Accepted' || neg.status === 'Ordered'
                          ? 'Agreed Rate'
                          : neg.counterPrice
                            ? 'Latest Counter'
                            : 'Offered Rate'}
                      </span>
                      <span className="text-base font-extrabold text-[#18392B]">
                        ₹{activeRate}/{neg.unit}
                      </span>
                    </div>

                    <div className="px-3.5 py-2 rounded-xl bg-[#FAF8F3] border border-[#E8E4DA] text-center">
                      <span className="text-[10px] uppercase font-bold text-[#7F8B82] block">
                        Total ({neg.quantity} {neg.unit})
                      </span>
                      <span className="text-sm font-extrabold text-[#1A261D]">
                        ₹{(activeRate * neg.quantity).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Bid History */}
                {neg.history && neg.history.length > 0 && (
                  <div className="bg-[#FAF8F3] rounded-xl p-3.5 border border-[#E8E4DA] space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#7F8B82] flex items-center gap-1.5">
                      <MessageSquare className="w-3 h-3" /> Negotiation Trail
                    </div>
                    <div className="space-y-1">
                      {neg.history.map((h, idx) => (
                        <div key={idx} className="text-xs flex items-center justify-between gap-2">
                          <span>
                            <strong
                              className={
                                h.senderRole === 'farmer' ? 'text-[#1E3F2D]' : 'text-blue-700'
                              }
                            >
                              {h.senderRole === 'farmer' ? 'Farmer' : 'Buyer'}:
                            </strong>{' '}
                            {h.note} (₹{h.price}/{neg.unit})
                          </span>
                          <span className="text-[10px] text-[#8B968D]">
                            {new Date(h.createdAt).toLocaleTimeString('en-IN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Action Controls */}
                {(canFarmerAct || canBuyerCounterAct) && (
                  <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3 pt-1">
                    <div className="flex-1 flex flex-wrap sm:flex-nowrap items-center gap-2">
                      <div className="relative flex-1 min-w-[140px]">
                        <span className="absolute left-3 top-2.5 text-xs font-bold text-[#7F8B82]">
                          ₹
                        </span>
                        <input
                          type="number"
                          min="1"
                          placeholder={`Counter price / ${neg.unit}`}
                          value={counterInputs[neg._id] || ''}
                          onChange={(e) =>
                            setCounterInputs((prev) => ({
                              ...prev,
                              [neg._id]: e.target.value,
                            }))
                          }
                          className="w-full pl-7 pr-3 py-2 rounded-xl border border-[#D8D1C3] bg-[#FAF8F3] text-xs font-semibold outline-none focus:border-[#1E3F2D]"
                        />
                      </div>
                      <input
                        type="text"
                        placeholder="Optional message..."
                        value={noteInputs[neg._id] || ''}
                        onChange={(e) =>
                          setNoteInputs((prev) => ({ ...prev, [neg._id]: e.target.value }))
                        }
                        className="flex-1 min-w-[160px] px-3 py-2 rounded-xl border border-[#D8D1C3] bg-[#FAF8F3] text-xs outline-none focus:border-[#1E3F2D]"
                      />
                      <button
                        disabled={submittingId === neg._id}
                        onClick={() => handleRespond(neg._id, 'counter')}
                        className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-sm disabled:opacity-50"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Send Counter
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        disabled={submittingId === neg._id}
                        onClick={() => handleRespond(neg._id, 'accept')}
                        className="flex-1 lg:flex-initial px-4 py-2 bg-[#1E3F2D] hover:bg-[#152F21] text-white rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Accept ₹{activeRate}
                      </button>
                      <button
                        disabled={submittingId === neg._id}
                        onClick={() => handleRespond(neg._id, 'reject')}
                        className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Decline
                      </button>
                    </div>
                  </div>
                )}

                {/* Waiting Status Messages */}
                {!isBuyer && neg.status === 'Countered' && (
                  <div className="text-xs font-semibold text-amber-800 bg-amber-50 px-3.5 py-2 rounded-xl border border-amber-200 inline-block">
                    Waiting for buyer response to your counter-offer of ₹{neg.counterPrice}/{neg.unit}.
                  </div>
                )}

                {isBuyer && neg.status === 'Pending' && (
                  <div className="text-xs font-semibold text-amber-800 bg-amber-50 px-3.5 py-2 rounded-xl border border-amber-200 inline-block">
                    Offer sent! Waiting for farmer to accept or counter your bid.
                  </div>
                )}

                {/* Buyer Convert Accepted Negotiation to Live Order */}
                {isBuyer && neg.status === 'Accepted' && (
                  <div className="pt-1 flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-xl p-3.5">
                    <div className="text-xs text-emerald-900 font-semibold">
                      Offer agreed at{' '}
                      <strong className="text-sm">
                        ₹{neg.finalAgreedPrice || neg.proposedPrice}/{neg.unit}
                      </strong>
                      ! Complete checkout to lock this deal.
                    </div>
                    <button
                      onClick={() => setCheckoutItem(neg)}
                      className="px-4 py-2 bg-[#1E3F2D] hover:bg-[#152F21] text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      Place Order Now
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Checkout Modal for Accepted Negotiated Order */}
      {checkoutItem && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-[#FAF8F3] rounded-2xl max-w-md w-full p-6 shadow-xl border border-[#E8E4DA] relative">
            <button
              onClick={() => setCheckoutItem(null)}
              className="absolute top-4 right-4 text-[#7F8B82] hover:text-[#1A261D] p-1"
            >
              <X className="w-4 h-4" />
            </button>
            <h2 className="text-lg font-bold text-[#1A261D] mb-1">
              Confirm Negotiated Order
            </h2>
            <p className="text-xs text-[#5C6B5F] mb-4">
              {checkoutItem.productName} • {checkoutItem.quantity} {checkoutItem.unit} @ ₹
              {checkoutItem.finalAgreedPrice || checkoutItem.proposedPrice}/{checkoutItem.unit}
            </p>

            <form onSubmit={handleConvertToOrder} className="space-y-3">
              <div className="text-xs font-bold text-[#1E3F2D] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" /> Delivery Destination
              </div>
              <input
                type="text"
                required
                placeholder="Street / Godown Address *"
                value={deliveryAddress.street}
                onChange={(e) =>
                  setDeliveryAddress({ ...deliveryAddress, street: e.target.value })
                }
                className="w-full px-3.5 py-2 bg-white border border-[#E8E4DA] rounded-xl text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  placeholder="City *"
                  value={deliveryAddress.city}
                  onChange={(e) =>
                    setDeliveryAddress({ ...deliveryAddress, city: e.target.value })
                  }
                  className="w-full px-3.5 py-2 bg-white border border-[#E8E4DA] rounded-xl text-xs"
                />
                <input
                  type="text"
                  required
                  placeholder="State *"
                  value={deliveryAddress.state}
                  onChange={(e) =>
                    setDeliveryAddress({ ...deliveryAddress, state: e.target.value })
                  }
                  className="w-full px-3.5 py-2 bg-white border border-[#E8E4DA] rounded-xl text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Pincode"
                  value={deliveryAddress.pincode}
                  onChange={(e) =>
                    setDeliveryAddress({ ...deliveryAddress, pincode: e.target.value })
                  }
                  className="w-full px-3.5 py-2 bg-white border border-[#E8E4DA] rounded-xl text-xs"
                />
                <input
                  type="tel"
                  required
                  placeholder="Contact Phone *"
                  value={deliveryAddress.phone}
                  onChange={(e) =>
                    setDeliveryAddress({ ...deliveryAddress, phone: e.target.value })
                  }
                  className="w-full px-3.5 py-2 bg-white border border-[#E8E4DA] rounded-xl text-xs"
                />
              </div>

              <div className="pt-1">
                <label className="block text-xs font-semibold uppercase text-[#5C6B5F] mb-1.5">
                  Payment Plan
                </label>
                <PaymentPlanSelector
                  totalAmount={(checkoutItem.finalAgreedPrice || checkoutItem.proposedPrice) * checkoutItem.quantity}
                  selectedPlan={paymentPlan}
                  onChange={setPaymentPlan}
                />
              </div>

              <button
                type="submit"
                disabled={converting}
                className="w-full py-3 bg-[#1E3F2D] hover:bg-[#152F21] text-white rounded-xl text-xs font-bold mt-2 disabled:opacity-50"
              >
                {converting ? 'Placing Order...' : 'Proceed to Confirm Order'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Requests;
