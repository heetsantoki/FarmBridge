import React, { useEffect, useRef, useState } from "react";
import axios from "axios";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
import { X, Download, Globe, MapPin, CheckCircle2, Calendar } from "lucide-react";
import logoImg from "../assets/logo.png";

export interface InvoicePaymentEntry {
  label?: string;
  amount?: number;
  paidAt?: string;
  transactionRef?: string;
  method?: string;
}

export interface InvoiceOrder {
  _id: string;
  productName: string;
  quantity: number;
  unit: string;
  pricePerUnit?: number;
  totalAmount: number;
  status: string;
  paymentMethod?: string;
  paymentPlan?: string;
  paymentStatus?: string;
  paidAmount?: number;
  dueAmount?: number;
  transactionRef?: string;
  paymentHistory?: InvoicePaymentEntry[];
  createdAt: string;
  updatedAt?: string;
  buyer?: {
    firstName?: string;
    lastName?: string;
    email?: string;
    phone?: string;
    city?: string;
    state?: string;
  };
  farmer?: {
    firstName?: string;
    lastName?: string;
    email?: string;
    phone?: string;
    state?: string;
  };
  deliveryAddress?: {
    street?: string;
    city?: string;
    state?: string;
    pincode?: string;
    phone?: string;
  };
}

interface InvoiceModalProps {
  order: InvoiceOrder | null;
  onClose: () => void;
  viewerRole?: "buyer" | "farmer";
}

const formatDateDDMMYYYY = (iso?: string) => {
  if (!iso) return new Date().toLocaleDateString("en-GB");
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB");
};

const getStoredUser = () => {
  try {
    const raw = localStorage.getItem("user");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const InvoiceModal: React.FC<InvoiceModalProps> = ({
  order,
  onClose,
  viewerRole,
}) => {
  const [qrFailed, setQrFailed] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [profileUser, setProfileUser] = useState<{
    firstName?: string;
    lastName?: string;
    phone?: string;
  } | null>(null);

  useEffect(() => {
    if (!order) return;
    const needsFarmer =
      viewerRole === "farmer" &&
      !(order.farmer && typeof order.farmer === "object" && order.farmer.firstName && order.farmer.phone);
    const needsBuyer =
      viewerRole === "buyer" &&
      !(order.buyer && typeof order.buyer === "object" && order.buyer.firstName && order.buyer.phone);

    if (!needsFarmer && !needsBuyer) return;

    const token = localStorage.getItem("token") || localStorage.getItem("authToken");
    if (!token) return;

    axios
      .get("http://localhost:5000/api/user/profile", {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((res) => {
        if (res.data?.user) {
          setProfileUser(res.data.user);
        }
      })
      .catch(() => {
        // ignore fallback lookup error
      });
  }, [order, viewerRole]);

  if (!order) return null;

  const currentUser = getStoredUser() || profileUser;

  const buyerObj =
  order.buyer && typeof order.buyer === "object" && (order.buyer.firstName || order.buyer.phone)
    ? order.buyer
    : viewerRole === "buyer" && currentUser
      ? currentUser
      : undefined;

  const farmerObj =
  order.farmer &&
    typeof order.farmer === "object" &&
    (order.farmer.firstName || (order.farmer.phone && order.farmer.phone !== "N/A"))
    ? order.farmer
      : viewerRole === "farmer" && (profileUser || currentUser)
        ? profileUser || currentUser
        : undefined;

  const buyerName = buyerObj
    ? `${buyerObj.firstName || ""} ${buyerObj.lastName || ""}`.trim() || "Buyer"
    : "Buyer";
  const buyerPhone = buyerObj?.phone || order.deliveryAddress?.phone || "N/A";

  const farmerName = farmerObj
    ? `${farmerObj.firstName || ""} ${farmerObj.lastName || ""}`.trim() || "Farmer"
    : "FarmBridge Farmer";
  const farmerPhone = farmerObj?.phone || "N/A";

  const invoiceNo = `FB-INV-${order._id.slice(-6).toUpperCase()}`;
  const formattedDate = formatDateDDMMYYYY(order.createdAt);

  const addrParts = [
    order.deliveryAddress?.street,
    order.deliveryAddress?.city,
    order.deliveryAddress?.state,
  ].filter(Boolean);
  const fullAddress =
    addrParts.join(", ") +
    (order.deliveryAddress?.pincode ? ` - ${order.deliveryAddress.pincode}` : "");

  const paidAmount =
    typeof order.paidAmount === "number"
      ? order.paidAmount
      : order.paymentStatus === "Paid"
        ? order.totalAmount
        : 0;
  const remainingAmount =
    typeof order.dueAmount === "number"
      ? order.dueAmount
      : Math.max(0, (order.totalAmount || 0) - paidAmount);

  const resolvedPayments: {
    label: string;
    amount: number;
    paidAt: string;
    transactionRef?: string;
  }[] =
    order.paymentHistory && order.paymentHistory.length > 0
      ? order.paymentHistory.map((p, idx) => ({
          label: p.label || `Payment ${idx + 1}`,
          amount: Number(p.amount || 0),
          paidAt: p.paidAt || order.createdAt,
          transactionRef: p.transactionRef,
        }))
      : (() => {
          if (paidAmount <= 0) return [];
          const isSplit50 =
            order.paymentPlan === "SPLIT_50_50" ||
            (order.paymentMethod || "").includes("50-50");
          const isCod20 =
            order.paymentPlan === "COD_20_ADVANCE" ||
            (order.paymentMethod || "").includes("20%");

          if ((isSplit50 || isCod20) && order.paymentStatus === "Paid") {
            const pct = isCod20 ? 0.2 : 0.5;
            const advAmt = Math.round((order.totalAmount || 0) * pct);
            const remAmt = Math.max(0, (order.totalAmount || 0) - advAmt);
            return [
              {
                label: isCod20 ? "20% Advance Token" : "50% Advance Payment",
                amount: advAmt,
                paidAt: order.createdAt,
              },
              {
                label: isCod20 ? "80% Remaining Payment" : "50% Remaining Payment",
                amount: remAmt,
                paidAt: order.updatedAt || order.createdAt,
              },
            ];
          }

          return [
            {
              label:
                isSplit50
                  ? "50% Advance Payment"
                  : isCod20
                    ? "20% Advance Token"
                    : "100% Full Payment",
              amount: paidAmount,
              paidAt: order.createdAt,
              transactionRef: order.transactionRef,
            },
          ];
        })();

  const websiteUrl =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "https://farmbridge.in";
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=110x110&color=18392B&bgcolor=FFFFFF&data=${encodeURIComponent(
    websiteUrl
  )}`;

  const handleDownloadPdf = async () => {
    if (!sheetRef.current || downloading) return;
    setDownloading(true);
    try {
      const canvas = await html2canvas(sheetRef.current, {
        scale: 2,
        useCORS: true,
        allowTaint: false,
        backgroundColor: "#ffffff",
        windowWidth: 1024,
        onclone: (clonedDoc) => {
          const resetStyle = clonedDoc.createElement("style");
          resetStyle.textContent = `
            :root, html, body {
              background: #ffffff !important;
              background-color: #ffffff !important;
              color: #1A261D !important;
            }
            *, *::before, *::after {
              outline-color: transparent !important;
              text-decoration-color: currentColor !important;
            }
          `;
          clonedDoc.head.appendChild(resetStyle);

          const clonedSheet = clonedDoc.getElementById("farmbridge-invoice-sheet");
          if (clonedSheet) {
            clonedSheet.style.width = "794px";
            clonedSheet.style.maxWidth = "794px";
            clonedSheet.style.minHeight = "1122px";
            clonedSheet.style.borderRadius = "0px";
          }

          const win = clonedDoc.defaultView;
          if (!win) return;
          const allEls = clonedDoc.querySelectorAll<HTMLElement>("*");
          allEls.forEach((el) => {
            const cs = win.getComputedStyle(el);
            if (cs.color.includes("oklch")) el.style.color = "#1A261D";
            if (cs.backgroundColor.includes("oklch")) el.style.backgroundColor = "transparent";
            if (cs.borderTopColor.includes("oklch")) el.style.borderTopColor = "#E8E4DA";
            if (cs.borderRightColor.includes("oklch")) el.style.borderRightColor = "#E8E4DA";
            if (cs.borderBottomColor.includes("oklch")) el.style.borderBottomColor = "#E8E4DA";
            if (cs.borderLeftColor.includes("oklch")) el.style.borderLeftColor = "#E8E4DA";
            if (cs.backgroundImage.includes("oklch")) el.style.backgroundImage = "none";
            if (cs.boxShadow.includes("oklch")) el.style.boxShadow = "none";
          });
        },
      });
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = pageWidth;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      const renderHeight = imgHeight > pageHeight ? pageHeight : imgHeight;
      pdf.addImage(imgData, "PNG", 0, 0, imgWidth, renderHeight);
      pdf.save(`${invoiceNo}.pdf`);
    } catch (err) {
      console.error("Invoice PDF download failed:", err);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-start sm:items-center justify-center p-2 sm:p-4 overflow-y-auto invoice-modal-backdrop">
      <style>{`
        @media print {
          @page {
            size: A4;
            margin: 10mm;
          }
          html, body {
            height: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          body * {
            visibility: hidden !important;
          }
          #farmbridge-invoice-sheet,
          #farmbridge-invoice-sheet * {
            visibility: visible !important;
          }
          #farmbridge-invoice-sheet {
            position: fixed !important;
            inset: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            min-height: 277mm !important;
            height: 277mm !important;
            display: flex !important;
            flex-direction: column !important;
            margin: 0 !important;
            box-shadow: none !important;
            border: none !important;
            border-radius: 0 !important;
            background: #ffffff !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .invoice-no-print {
            display: none !important;
          }
        }
      `}</style>

      <div className="w-full max-w-3xl my-2 sm:my-auto">
        {/* Top Action Bar (Hidden in Print) */}
        <div className="invoice-no-print flex items-center justify-between gap-2 mb-2.5 sm:mb-3 px-1">
          <div className="text-white text-xs sm:text-sm font-semibold flex items-center gap-2 min-w-0">
            <span className="px-2 py-0.5 rounded-full bg-white/15 border border-white/25 text-[11px] sm:text-xs shrink-0">
              {invoiceNo}
            </span>
            <span className="truncate">FarmBridge Invoice</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={downloading}
              onClick={handleDownloadPdf}
              className="px-4 py-2 rounded-xl bg-[#1E3F2D] hover:bg-[#152F21] disabled:opacity-60 text-white text-xs font-bold flex items-center gap-2 shadow-md border border-white/20 transition-colors"
            >
              <Download className="w-4 h-4" />
              {downloading ? "Downloading..." : "Download"}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-white/90 hover:bg-white text-[#1A261D] transition-colors shadow-md"
              aria-label="Close invoice"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Invoice Sheet */}
        <div
          ref={sheetRef}
          id="farmbridge-invoice-sheet"
          className="bg-white rounded-xl sm:rounded-2xl shadow-2xl border border-[#E8E4DA] overflow-hidden text-[#1A261D] flex flex-col min-h-0 sm:min-h-[880px]"
        >
          {/* Company Header (Distinct Website Color) */}
          <div className="bg-gradient-to-r from-[#18392B] via-[#1E3F2D] to-[#2E614B] text-[#FAF8F3] px-4 py-4 sm:px-7 sm:py-5 flex items-center justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-[#FAF8F3] p-1 sm:p-1.5 flex items-center justify-center shadow-sm shrink-0">
                <img
                  src={logoImg}
                  alt="FarmBridge Logo"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <h2 className="text-lg sm:text-2xl font-extrabold tracking-tight leading-tight text-white">
                  FarmBridge
                </h2>
                <p className="text-[10px] sm:text-xs text-[#CDE0D2] mt-0.5 font-medium leading-normal whitespace-normal">
                  Direct Farmer-to-Buyer Agricultural Marketplace
                </p>
              </div>
            </div>

            <div className="text-right shrink-0">
              <div className="inline-flex items-center justify-center h-6 sm:h-7 px-3 sm:px-3.5 rounded-lg bg-white/15 border border-white/25 text-[10px] sm:text-xs font-bold tracking-widest uppercase text-white leading-none">
                Invoice
              </div>
              <div className="text-[10px] sm:text-[11px] text-[#CDE0D2] mt-1 font-medium">
                Status: <span className="text-white font-semibold">{order.status}</span>
              </div>
            </div>
          </div>

          {/* Body */}
            <div className="p-4 sm:p-7 flex-1 flex flex-col gap-4 sm:gap-6">
              {/* 3-Column x 2-Row Info Grid (Matching Reference Photo Layout) */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-3 sm:gap-x-6 sm:gap-y-4">
                {/* Row 1 */}
                <div>
                  <div className="text-[11px] sm:text-xs font-bold text-[#18392B]">Buyer Name</div>
                  <div className="text-xs sm:text-sm text-[#3A4A3F] mt-0.5 font-medium break-words">{buyerName}</div>
                </div>
                <div>
                  <div className="text-[11px] sm:text-xs font-bold text-[#18392B]">Phone Number</div>
                  <div className="text-xs sm:text-sm text-[#3A4A3F] mt-0.5 font-medium">{buyerPhone}</div>
                </div>
                <div className="sm:text-right">
                  <div className="text-[11px] sm:text-xs font-bold text-[#18392B]">Date</div>
                  <div className="text-xs sm:text-sm text-[#3A4A3F] mt-0.5 font-medium">{formattedDate}</div>
                </div>

                {/* Row 2 */}
                <div>
                  <div className="text-[11px] sm:text-xs font-bold text-[#18392B]">Farmer Name</div>
                  <div className="text-xs sm:text-sm text-[#3A4A3F] mt-0.5 font-medium break-words">{farmerName}</div>
                </div>
                <div>
                  <div className="text-[11px] sm:text-xs font-bold text-[#18392B]">Phone Number</div>
                  <div className="text-xs sm:text-sm text-[#3A4A3F] mt-0.5 font-medium">{farmerPhone}</div>
                </div>
                <div className="sm:text-right">
                  <div className="text-[11px] sm:text-xs font-bold text-[#18392B]">Invoice no.</div>
                  <div className="text-xs sm:text-sm text-[#3A4A3F] mt-0.5 font-mono font-semibold">
                    {invoiceNo}
                  </div>
                </div>
              </div>

              {/* Delivery Address (Neatly Fitted Below) */}
              <div className="bg-[#FAF8F3] border border-[#E8E4DA] rounded-xl px-4 py-3 flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#1E3F2D] shrink-0 mt-0.5" />
                <div className="text-xs leading-relaxed">
                  <span className="font-bold text-[#18392B]">Delivery Address: </span>
                  <span className="text-[#4A5A4E]">
                    {fullAddress || "Address not specified"}
                  </span>
                </div>
              </div>

              {/* Items & Payment Table (Bordered Grid + Green Total Bar) */}
              <div className="w-full">
                <table className="w-full text-left border-collapse border border-[#4A5A4E] table-auto">
                  <thead>
                    <tr className="bg-[#18392B] text-white text-[10px] sm:text-xs font-bold tracking-wide">
                      <th className="py-2 px-1.5 sm:py-2.5 sm:px-3 w-9 sm:w-14 text-center border border-[#2E5240]">
                        Sr no.
                      </th>
                      <th className="py-2 px-2 sm:py-2.5 sm:px-4 border border-[#2E5240]">
                        Item name
                      </th>
                      <th className="py-2 px-1.5 sm:py-2.5 sm:px-3 sm:w-24 text-center border border-[#2E5240]">
                        Qty
                      </th>
                      <th className="py-2 px-1.5 sm:py-2.5 sm:px-3 sm:w-32 text-right border border-[#2E5240]">
                        Total Rupees
                      </th>
                      <th className="py-2 px-1.5 sm:py-2.5 sm:px-3 sm:w-32 text-right border border-[#2E5240]">
                        Paid
                      </th>
                      <th className="py-2 px-1.5 sm:py-2.5 sm:px-3 sm:w-32 text-right border border-[#2E5240]">
                        Remaining
                      </th>
                    </tr>
                  </thead>
                  <tbody className="text-xs sm:text-sm bg-white">
                    <tr>
                      <td className="py-2.5 px-1.5 sm:py-3 sm:px-3 text-center font-semibold text-[#1A261D] border border-[#4A5A4E]">
                        1
                      </td>
                      <td className="py-2.5 px-2 sm:py-3 sm:px-4 border border-[#4A5A4E]">
                        <div className="font-bold text-[#1A261D]">{order.productName}</div>
                        <div className="text-[10px] sm:text-[11px] text-[#5C6B5F] mt-0.5">
                          Total: ₹{(order.totalAmount || 0).toLocaleString("en-IN")}
                          {order.paymentMethod ? ` • ${order.paymentMethod}` : ""}
                        </div>
                      </td>
                      <td className="py-2.5 px-1.5 sm:py-3 sm:px-3 text-center font-medium text-[#1A261D] border border-[#4A5A4E]">
                        {order.quantity} {order.unit}
                      </td>
                      <td className="py-2.5 px-1.5 sm:py-3 sm:px-3 text-right font-semibold text-[#1A261D] border border-[#4A5A4E] whitespace-nowrap">
                        ₹{(order.totalAmount || 0).toLocaleString("en-IN")}
                      </td>
                      <td className="py-2.5 px-1.5 sm:py-3 sm:px-3 text-right font-semibold text-[#1E3F2D] border border-[#4A5A4E] whitespace-nowrap">
                        ₹{paidAmount.toLocaleString("en-IN")}
                      </td>
                      <td className="py-2.5 px-1.5 sm:py-3 sm:px-3 text-right font-semibold text-[#8A5A19] border border-[#4A5A4E] whitespace-nowrap">
                        ₹{remainingAmount.toLocaleString("en-IN")}
                      </td>
                    </tr>
                    {[2, 3, 4, 5].map((rowIdx) => (
                      <tr key={rowIdx} className="h-9 bg-white">
                        <td className="border border-[#4A5A4E]">&nbsp;</td>
                        <td className="border border-[#4A5A4E]">&nbsp;</td>
                        <td className="border border-[#4A5A4E]">&nbsp;</td>
                        <td className="border border-[#4A5A4E]">&nbsp;</td>
                        <td className="border border-[#4A5A4E]">&nbsp;</td>
                        <td className="border border-[#4A5A4E]">&nbsp;</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td
                        colSpan={4}
                        className="py-2.5 px-4 bg-white border border-[#4A5A4E] text-[11px] text-[#5C6B5F] font-medium"
                      >
                        {remainingAmount === 0 ? (
                          <span className="inline-flex items-center gap-1 text-[#1E3F2D] font-bold">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Payment Status: Fully Paid (₹{paidAmount.toLocaleString("en-IN")})
                          </span>
                        ) : (
                          <span>
                            Paid so far: <strong className="text-[#1E3F2D]">₹{paidAmount.toLocaleString("en-IN")}</strong>
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 bg-[#76D600] text-[#18392B] font-extrabold text-xs uppercase tracking-wide text-center border border-[#4A5A4E]">
                        Total Remaining
                      </td>
                      <td className="py-2.5 px-3 bg-[#76D600] text-[#18392B] font-extrabold text-sm text-right border border-[#4A5A4E]">
                        ₹{remainingAmount.toLocaleString("en-IN")}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Payment Schedule & Paid Dates */}
              {resolvedPayments.length > 0 && (
                <div className="bg-[#FAF8F3] border border-[#E8E4DA] rounded-xl px-3.5 py-2.5 sm:px-4 sm:py-3 space-y-1.5">
                  <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#18392B] flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#1E3F2D]" />
                    <span>Payment Dates &amp; Breakdown</span>
                  </div>
                  <div className="divide-y divide-[#E8E4DA]">
                    {resolvedPayments.map((payItem, idx) => (
                      <div
                        key={idx}
                        className="py-1.5 flex items-center justify-between gap-2 text-[11px] sm:text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-[#1A261D]">
                            {idx + 1}. {payItem.label}
                          </span>
                          {payItem.transactionRef && (
                            <span className="ml-2 text-[10px] text-[#7F8B82] font-mono">
                              ({payItem.transactionRef})
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-[#5C6B5F] font-medium">
                            Paid on <strong className="text-[#18392B]">{formatDateDDMMYYYY(payItem.paidAt)}</strong>
                          </span>
                          <span className="font-bold text-[#1E3F2D] min-w-[70px] text-right">
                            ₹{payItem.amount.toLocaleString("en-IN")}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Breathing Space + Thank You Message */}
              <div className="pt-8 pb-2 text-center space-y-1">
                <p className="text-base font-bold text-[#18392B]">
                  Thank you for choosing FarmBridge!
                </p>
                <p className="text-xs text-[#5C6B5F]">
                  Empowering direct, fair, and transparent trade between Farmers and Buyers.
                </p>
              </div>

                {/* Footer: Website Link + QR Code (Single Row on Mobile & Desktop, Pinned to End of Page) */}
                <div className="mt-auto pt-4 border-t border-dashed border-[#D5E4D8] flex flex-row items-center justify-between gap-3 sm:gap-4">
                  <div className="space-y-1 text-left min-w-0 flex-1">
                    <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#7F8B82]">
                      Official Website
                    </div>
                    <a
                      href={websiteUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#1E3F2D] hover:underline break-all"
                    >
                      <Globe className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                      <span>{websiteUrl}</span>
                    </a>
                    {order.transactionRef && (
                      <div className="text-[9px] sm:text-[10px] text-[#7F8B82] font-mono break-all">
                        Ref: {order.transactionRef}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 sm:gap-3 bg-[#FAF8F3] border border-[#E8E4DA] rounded-xl p-1.5 sm:p-2 shrink-0">
                    {!qrFailed ? (
                      <img
                        src={qrUrl}
                        crossOrigin="anonymous"
                        alt="FarmBridge Website QR"
                        onError={() => setQrFailed(true)}
                        className="w-12 h-12 sm:w-16 sm:h-16 rounded-lg bg-white p-1 border border-[#E8E4DA]"
                      />
                    ) : (
                      <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-lg bg-white border border-[#E8E4DA] flex items-center justify-center text-[9px] sm:text-[10px] font-bold text-[#18392B] text-center p-1">
                        QR
                        <br />
                        FarmBridge
                      </div>
                    )}
                    <div className="pr-2 text-[11px] leading-tight">
                      <div className="font-bold text-[#18392B]">Scan QR</div>
                      <div className="text-[#5C6B5F]">Visit FarmBridge</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        );
};
