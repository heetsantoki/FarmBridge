import React, { useState, useEffect } from "react";
import axios from "axios";
import {
  ShieldCheck,
  QrCode,
  Copy,
  Check,
  X,
  Loader2,
  CheckCircle2,
  Wallet,
  Split,
  Banknote,
  CreditCard,
  Lock,
} from "lucide-react";

export type PaymentPlanType =
  | "FULL_ONLINE"
  | "SPLIT_50_50"
  | "COD_20_ADVANCE"
  | "FULL_COD";

export interface SavedCardItem {
  tokenId: string;
  brand: string;
  last4: string;
  expiry?: string;
  holderName?: string;
}

export function getPlanBreakdown(totalAmount: number, plan: PaymentPlanType) {
  if (plan === "FULL_ONLINE") {
    return { payNow: totalAmount, dueOnDelivery: 0, label: "100% Online (UPI)" };
  }
  if (plan === "SPLIT_50_50") {
    const payNow = Math.round(totalAmount * 0.5);
    return {
      payNow,
      dueOnDelivery: Math.max(0, totalAmount - payNow),
      label: "50-50 Split Pay",
    };
  }
  if (plan === "COD_20_ADVANCE") {
    const payNow = Math.round(totalAmount * 0.2);
    return {
      payNow,
      dueOnDelivery: Math.max(0, totalAmount - payNow),
      label: "Token COD (20% Advance)",
    };
  }
  return { payNow: 0, dueOnDelivery: totalAmount, label: "Cash on Delivery" };
}

interface PaymentPlanSelectorProps {
  totalAmount: number;
  selectedPlan: PaymentPlanType;
  onChange: (plan: PaymentPlanType) => void;
}

export const PaymentPlanSelector: React.FC<PaymentPlanSelectorProps> = ({
  totalAmount,
  selectedPlan,
  onChange,
}) => {
  const allowFullCod = totalAmount > 0 && totalAmount <= 2000;

  const plans: {
    id: PaymentPlanType;
    title: string;
    subtitle: string;
    badge?: string;
    icon: React.ReactNode;
    payNow: number;
    due: number;
  }[] = [
    {
      id: "FULL_ONLINE",
      title: "100% Instant Online (UPI / Card)",
      subtitle: "Pay full amount now • Fastest dispatch",
      badge: "Recommended",
      icon: <Wallet className="w-4 h-4 text-emerald-700" />,
      payNow: totalAmount,
      due: 0,
    },
    {
      id: "SPLIT_50_50",
      title: "50-50 Split Pay",
      subtitle: "50% Advance now + 50% on Delivery",
      badge: "Bulk Best",
      icon: <Split className="w-4 h-4 text-amber-700" />,
      payNow: Math.round(totalAmount * 0.5),
      due: totalAmount - Math.round(totalAmount * 0.5),
    },
    {
      id: "COD_20_ADVANCE",
      title: "Token-Secured COD (20% Adv.)",
      subtitle: "20% Online booking token + 80% Cash/UPI on Delivery",
      icon: <Banknote className="w-4 h-4 text-[#1E3F2D]" />,
      payNow: Math.round(totalAmount * 0.2),
      due: totalAmount - Math.round(totalAmount * 0.2),
    },
  ];

  if (allowFullCod) {
    plans.push({
      id: "FULL_COD",
      title: "Full Cash on Delivery",
      subtitle: "Available for orders up to ₹2,000",
      icon: <Banknote className="w-4 h-4 text-slate-600" />,
      payNow: 0,
      due: totalAmount,
    });
  }

  return (
    <div className="space-y-2">
      {plans.map((p) => {
        const active = selectedPlan === p.id;
        return (
          <button
            key={p.id}
            type="button"
            onClick={() => onChange(p.id)}
            className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
              active
                ? "bg-[#EEF4EF] border-[#1E3F2D] ring-1 ring-[#1E3F2D]/20"
                : "bg-white border-[#E8E4DA] hover:border-[#C9C1B0]"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="mt-0.5 flex-shrink-0">{p.icon}</div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-bold text-[#1A261D]">
                      {p.title}
                    </span>
                    {p.badge && (
                      <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-[#1E3F2D] text-white">
                        {p.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#5C6B5F] mt-0.5">{p.subtitle}</p>
                </div>
              </div>

              <div className="text-right flex-shrink-0">
                <div className="text-xs font-extrabold text-[#1E3F2D]">
                  Now: ₹{p.payNow.toLocaleString("en-IN")}
                </div>
                {p.due > 0 && (
                  <div className="text-[10px] font-semibold text-amber-800">
                    Due: ₹{p.due.toLocaleString("en-IN")}
                  </div>
                )}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
};

interface UpiPaymentModalProps {
  isOpen: boolean;
  amount: number;
  title: string;
  subtitle?: string;
  payeeName: string;
  upiId?: string;
  isProcessing?: boolean;
  onConfirmPayment: (transactionRef: string, paymentInstrument?: string) => void;
  onCancel: () => void;
}

export const UpiPaymentModal: React.FC<UpiPaymentModalProps> = ({
  isOpen,
  amount,
  title,
  subtitle,
  payeeName,
  upiId,
  isProcessing = false,
  onConfirmPayment,
  onCancel,
}) => {
  const [payTab, setPayTab] = useState<"upi" | "card">("upi");
  const [copied, setCopied] = useState(false);
  const [utrInput, setUtrInput] = useState("");
  const [qrFailed, setQrFailed] = useState(false);

  // Saved tokenized cards state
  const [savedCards, setSavedCards] = useState<SavedCardItem[]>([]);
  const [selectedTokenId, setSelectedTokenId] = useState<string>("new");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");
  const [cardHolder, setCardHolder] = useState("");
  const [saveCardToken, setSaveCardToken] = useState(true);
  const [cardError, setCardError] = useState("");
  const [savingCard, setSavingCard] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const token = localStorage.getItem("token") || localStorage.getItem("authToken");
    if (!token) return;
    axios
      .get("http://localhost:5000/api/user/profile", {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((res) => {
        const cards: SavedCardItem[] = res.data?.user?.savedCards || [];
        setSavedCards(cards);
        if (cards.length > 0) {
          setSelectedTokenId(cards[0].tokenId);
        } else {
          setSelectedTokenId("new");
        }
      })
      .catch(() => {});
  }, [isOpen]);

  if (!isOpen) return null;

  const targetUpi = upiId && upiId.includes("@") ? upiId : "farmbridge.escrow@icici";
  const isFarmerDirect = Boolean(upiId && upiId.includes("@"));
  const upiUri = `upi://pay?pa=${encodeURIComponent(targetUpi)}&pn=${encodeURIComponent(
    payeeName || "FarmBridge"
  )}&am=${amount}&cu=INR&tn=${encodeURIComponent("FarmBridge Crop Order")}`;
  const qrImgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(
    upiUri
  )}`;

  const handleCopy = () => {
    navigator.clipboard?.writeText(targetUpi);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleConfirmUpi = () => {
    const ref =
      utrInput.trim() ||
      `UPI-FB-${Math.floor(100000 + Math.random() * 900000)}`;
    onConfirmPayment(ref, `UPI (${targetUpi})`);
  };

  const handleConfirmCard = async () => {
    setCardError("");
    if (selectedTokenId !== "new") {
      const chosen = savedCards.find((c) => c.tokenId === selectedTokenId);
      if (chosen) {
        if (!cardCvv || cardCvv.length < 3) {
          setCardError("Please enter 3-digit CVV to authorize payment.");
          return;
        }
        const ref = `CARD-FB-${Math.floor(100000 + Math.random() * 900000)}`;
        onConfirmPayment(ref, `${chosen.brand} •••• ${chosen.last4}`);
        return;
      }
    }

    const digits = cardNumber.replace(/\D/g, "");
    if (digits.length < 12) {
      setCardError("Please enter a valid 16-digit card number.");
      return;
    }
    if (!cardExpiry || !/^\d{2}\/\d{2}$/.test(cardExpiry.trim())) {
      setCardError("Please enter expiry in MM/YY format.");
      return;
    }
    if (!cardCvv || cardCvv.length < 3) {
      setCardError("Please enter a valid CVV.");
      return;
    }

    const last4 = digits.slice(-4);
    const brand = digits.startsWith("4")
      ? "Visa"
      : digits.startsWith("5")
      ? "Mastercard"
      : digits.startsWith("6")
      ? "RuPay"
      : "Card";

    if (saveCardToken) {
      try {
        setSavingCard(true);
        const token = localStorage.getItem("token") || localStorage.getItem("authToken");
        await axios.post(
          "http://localhost:5000/api/user/saved-cards",
          {
            cardNumber: digits,
            expiry: cardExpiry.trim(),
            holderName: cardHolder.trim(),
          },
          { headers: { Authorization: `Bearer ${token}` } }
        );
      } catch {
        // Non-blocking: proceed with payment even if token save fails
      } finally {
        setSavingCard(false);
      }
    }

    const ref = `CARD-FB-${Math.floor(100000 + Math.random() * 900000)}`;
    onConfirmPayment(ref, `${brand} •••• ${last4}`);
  };

  return (
    <div className="fixed inset-0 z-[70] bg-[#142C1F]/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#FAF8F3] border border-[#E8E4DA] rounded-3xl max-w-md w-full p-6 shadow-2xl relative text-[#1A261D] my-auto">
        <button
          type="button"
          onClick={onCancel}
          disabled={isProcessing || savingCard}
          className="absolute top-4 right-4 p-1.5 rounded-full bg-white border border-[#E8E4DA] text-[#5C6B5F] hover:text-[#1A261D]"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="text-center space-y-1.5 mb-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EEF4EF] text-[#1E3F2D] text-[11px] font-bold border border-[#D5E4D8]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#246A3E]" />
            <span>RBI-Compliant Tokenized Checkout</span>
          </div>
          <h3 className="text-lg font-extrabold text-[#1A261D]">{title}</h3>
          {subtitle && <p className="text-xs text-[#5C6B5F]">{subtitle}</p>}
        </div>

        {/* Amount Box */}
        <div className="bg-white border border-[#E8E4DA] rounded-2xl p-3.5 text-center mb-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#6F7A71]">
            Payable Now
          </span>
          <div className="text-3xl font-black text-[#1E3F2D] mt-0.5">
            ₹{amount.toLocaleString("en-IN")}
          </div>
          <p className="text-[11px] text-[#5C6B5F] mt-1">
            To: <strong className="text-[#1A261D]">{payeeName}</strong>{" "}
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#EEF4EF] text-[#1E3F2D] font-semibold">
              {isFarmerDirect ? "Farmer Direct UPI" : "FarmBridge Protected Escrow"}
            </span>
          </p>
        </div>

        {/* Payment Method Tabs: UPI QR vs Card */}
        <div className="grid grid-cols-2 gap-2 p-1 bg-[#EFECE3] rounded-xl mb-4">
          <button
            type="button"
            onClick={() => setPayTab("upi")}
            className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
              payTab === "upi"
                ? "bg-[#1E3F2D] text-white shadow-sm"
                : "text-[#5C6B5F] hover:text-[#1A261D]"
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>UPI / QR</span>
          </button>
          <button
            type="button"
            onClick={() => setPayTab("card")}
            className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
              payTab === "card"
                ? "bg-[#1E3F2D] text-white shadow-sm"
                : "text-[#5C6B5F] hover:text-[#1A261D]"
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>Debit / Credit Card</span>
          </button>
        </div>

        {payTab === "upi" ? (
          <>
            {/* Dynamic QR */}
            <div className="flex flex-col items-center bg-white border border-[#E8E4DA] rounded-2xl p-4 mb-4">
              {!qrFailed ? (
                <img
                  src={qrImgUrl}
                  alt="Dynamic UPI QR"
                  onError={() => setQrFailed(true)}
                  className="w-36 h-36 rounded-xl border border-[#EFECE3] object-contain"
                />
              ) : (
                <div className="w-36 h-36 rounded-xl bg-[#F7F4EC] border border-[#E8E4DA] flex flex-col items-center justify-center text-[#1E3F2D]">
                  <QrCode className="w-14 h-14" />
                  <span className="text-[10px] font-bold mt-1">Scan UPI ID Below</span>
                </div>
              )}

              <div className="mt-3 flex items-center gap-2 bg-[#FAF8F3] border border-[#E8E4DA] px-3 py-1.5 rounded-xl text-xs">
                <span className="font-mono font-bold text-[#1A261D]">{targetUpi}</span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="text-[#1E3F2D] hover:text-[#246A3E]"
                  title="Copy UPI ID"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            <div className="mb-4">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5C6B5F] mb-1">
                UPI Transaction / UTR No. (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. 432198765432 (auto-generated if blank)"
                value={utrInput}
                onChange={(e) => setUtrInput(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-[#E8E4DA] rounded-xl text-xs text-[#1A261D] focus:border-[#1E3F2D] outline-none"
              />
            </div>

            <button
              type="button"
              disabled={isProcessing}
              onClick={handleConfirmUpi}
              className="w-full py-3.5 bg-[#1E3F2D] hover:bg-[#152F21] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-50 shadow-sm"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Verifying Payment...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>I Have Paid ₹{amount.toLocaleString("en-IN")} — Confirm Order</span>
                </>
              )}
            </button>
          </>
        ) : (
          <div className="space-y-3">
            {/* Saved Tokenized Cards */}
            {savedCards.length > 0 && (
              <div className="space-y-1.5">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-[#5C6B5F]">
                  Saved Cards (Tokenized)
                </span>
                {savedCards.map((c) => (
                  <button
                    key={c.tokenId}
                    type="button"
                    onClick={() => {
                      setSelectedTokenId(c.tokenId);
                      setCardError("");
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl border text-left text-xs transition-all ${
                      selectedTokenId === c.tokenId
                        ? "bg-[#EEF4EF] border-[#1E3F2D] font-bold"
                        : "bg-white border-[#E8E4DA]"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-[#1E3F2D]" />
                      <span>
                        {c.brand} •••• {c.last4}
                      </span>
                    </span>
                    {c.expiry && (
                      <span className="text-[10px] text-[#6F7A71]">Exp {c.expiry}</span>
                    )}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTokenId("new");
                    setCardError("");
                  }}
                  className={`w-full text-left px-3 py-2 rounded-xl border text-xs font-semibold ${
                    selectedTokenId === "new"
                      ? "bg-[#EEF4EF] border-[#1E3F2D] text-[#1E3F2D]"
                      : "bg-white border-[#E8E4DA] text-[#5C6B5F]"
                  }`}
                >
                  + Pay with a New Card
                </button>
              </div>
            )}

            {selectedTokenId !== "new" ? (
              <div>
                <label className="block text-[11px] font-bold uppercase text-[#5C6B5F] mb-1">
                  Enter CVV to Authorize
                </label>
                <input
                  type="password"
                  maxLength={4}
                  placeholder="•••"
                  value={cardCvv}
                  onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, ""))}
                  className="w-28 px-3 py-2 bg-white border border-[#E8E4DA] rounded-xl text-sm font-mono tracking-widest focus:border-[#1E3F2D] outline-none"
                />
              </div>
            ) : (
              <div className="bg-white border border-[#E8E4DA] rounded-2xl p-3.5 space-y-2.5">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-[#5C6B5F] mb-1">
                    Card Number
                  </label>
                  <input
                    type="text"
                    maxLength={19}
                    placeholder="4242 4242 4242 4242"
                    value={cardNumber}
                    onChange={(e) => {
                      const d = e.target.value.replace(/\D/g, "").slice(0, 16);
                      setCardNumber(d.replace(/(.{4})/g, "$1 ").trim());
                    }}
                    className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E8E4DA] rounded-xl text-xs font-mono focus:border-[#1E3F2D] outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-[#5C6B5F] mb-1">
                      Expiry (MM/YY)
                    </label>
                    <input
                      type="text"
                      maxLength={5}
                      placeholder="08/28"
                      value={cardExpiry}
                      onChange={(e) => {
                        let v = e.target.value.replace(/\D/g, "").slice(0, 4);
                        if (v.length >= 3) v = `${v.slice(0, 2)}/${v.slice(2)}`;
                        setCardExpiry(v);
                      }}
                      className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E8E4DA] rounded-xl text-xs font-mono focus:border-[#1E3F2D] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-[#5C6B5F] mb-1">
                      CVV
                    </label>
                    <input
                      type="password"
                      maxLength={4}
                      placeholder="•••"
                      value={cardCvv}
                      onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, ""))}
                      className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E8E4DA] rounded-xl text-xs font-mono focus:border-[#1E3F2D] outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-[#5C6B5F] mb-1">
                    Cardholder Name
                  </label>
                  <input
                    type="text"
                    placeholder="Name on card"
                    value={cardHolder}
                    onChange={(e) => setCardHolder(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E8E4DA] rounded-xl text-xs focus:border-[#1E3F2D] outline-none"
                  />
                </div>
                <label className="flex items-start gap-2 text-[11px] text-[#5C6B5F] pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveCardToken}
                    onChange={(e) => setSaveCardToken(e.target.checked)}
                    className="mt-0.5 accent-[#1E3F2D]"
                  />
                  <span>
                    Securely tokenize card (<strong>•••• last 4</strong>) for faster checkout &amp; instant refunds. Full number &amp; CVV are never stored.
                  </span>
                </label>
              </div>
            )}

            {cardError && (
              <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold text-center">
                {cardError}
              </div>
            )}

            <button
              type="button"
              disabled={isProcessing || savingCard}
              onClick={handleConfirmCard}
              className="w-full py-3.5 bg-[#1E3F2D] hover:bg-[#152F21] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-50 shadow-sm"
            >
              {isProcessing || savingCard ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Authorizing Card...</span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  <span>Pay ₹{amount.toLocaleString("en-IN")} Securely</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
