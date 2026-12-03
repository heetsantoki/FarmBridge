import React, { useState } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import {
  Truck,
  User,
  Phone,
  Clock,
  Camera,
  X,
  Loader2,
  ShieldCheck,
  KeyRound,
  CheckCircle2,
} from "lucide-react";
import { FarmSelect, FarmSelectOption } from "./ui/FarmSelect";

const VEHICLE_TYPE_OPTIONS: FarmSelectOption[] = [
  { value: "Pickup / Bolero", label: "Pickup / Bolero", icon: "🚐" },
  { value: "Tractor Trolley", label: "Tractor Trolley", icon: "🚜" },
  { value: "Eicher / Mini Truck", label: "Eicher / Mini Truck", icon: "🚚" },
  { value: "Heavy Truck", label: "Heavy Truck", icon: "🚛" },
  { value: "Tempo / Auto", label: "Tempo / Auto", icon: "🛺" },
];

interface DispatchModalProps {
  order: { _id: string; productName: string; quantity: number; unit: string } | null;
  onClose: () => void;
  onDispatched: (updatedOrder: any) => void;
}

export const DispatchModal: React.FC<DispatchModalProps> = ({
  order,
  onClose,
  onDispatched,
}) => {
  const [vehicleNumber, setVehicleNumber] = useState("");
  const [vehicleType, setVehicleType] = useState("Pickup / Bolero");
  const [driverName, setDriverName] = useState("");
  const [driverPhone, setDriverPhone] = useState("");
  const [expectedDelivery, setExpectedDelivery] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!order) return null;

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhoto(file);
    const reader = new FileReader();
    reader.onloadend = () => setPhotoPreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehicleNumber.trim() || !driverName.trim() || !driverPhone.trim()) {
      toast.error("Please enter vehicle number, driver name, and driver phone");
      return;
    }

    setSubmitting(true);
    try {
      const token = localStorage.getItem("token");
      const fd = new FormData();
      fd.append("vehicleNumber", vehicleNumber.trim().toUpperCase());
      fd.append("vehicleType", vehicleType);
      fd.append("driverName", driverName.trim());
      fd.append("driverPhone", driverPhone.trim());
      fd.append("expectedDelivery", expectedDelivery.trim());
      if (photo) {
        fd.append("dispatchPhoto", photo);
      }

      const res = await axios.post(
        `http://localhost:5000/api/orders/${order._id}/dispatch`,
        fd,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "multipart/form-data",
          },
        }
      );

      toast.success(
        res.data?.message || "Dispatched! Delivery OTP has been sent to the buyer."
      );
      onDispatched(res.data.order);
      onClose();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to dispatch order");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] bg-[#142C1F]/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#FAF8F3] border border-[#E8E4DA] rounded-3xl max-w-lg w-full p-6 shadow-2xl relative text-[#1A261D] my-auto">
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          className="absolute top-4 right-4 p-1.5 rounded-full bg-white border border-[#E8E4DA] text-[#5C6B5F] hover:text-[#1A261D]"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="space-y-1 mb-5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EEF4EF] text-[#1E3F2D] text-[11px] font-bold border border-[#D5E4D8]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#246A3E]" />
            <span>Transport Security Verification</span>
          </div>
          <h3 className="text-xl font-extrabold text-[#1A261D]">
            Dispatch: {order.productName}
          </h3>
          <p className="text-xs text-[#5C6B5F]">
            {order.quantity} {order.unit} • Enter vehicle &amp; driver details. A 4-digit Delivery OTP will be sent to the buyer.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-[#5C6B5F] mb-1">
                Vehicle Number <span className="text-rose-600">*</span>
              </label>
              <div className="relative">
                <Truck className="w-4 h-4 text-[#7F8B82] absolute left-3 top-2.5" />
                <input
                  type="text"
                  required
                  placeholder="e.g. GJ-03-BW-4521"
                  value={vehicleNumber}
                  onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
                  className="w-full pl-9 pr-3 py-2 bg-white border border-[#E8E4DA] rounded-xl text-xs font-mono font-bold text-[#1A261D] focus:border-[#1E3F2D] outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-[#5C6B5F] mb-1">
                Vehicle Type
              </label>
              <FarmSelect
                value={vehicleType}
                onChange={setVehicleType}
                options={VEHICLE_TYPE_OPTIONS}
                triggerClassName="px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-[#5C6B5F] mb-1">
                Driver Name <span className="text-rose-600">*</span>
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#7F8B82] absolute left-3 top-2.5" />
                <input
                  type="text"
                  required
                  placeholder="e.g. Rameshbhai Patel"
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-white border border-[#E8E4DA] rounded-xl text-xs font-medium text-[#1A261D] focus:border-[#1E3F2D] outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-[#5C6B5F] mb-1">
                Driver Phone <span className="text-rose-600">*</span>
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-[#7F8B82] absolute left-3 top-2.5" />
                <input
                  type="tel"
                  required
                  placeholder="e.g. 9876543210"
                  value={driverPhone}
                  onChange={(e) => setDriverPhone(e.target.value.replace(/[^\d+]/g, ""))}
                  className="w-full pl-9 pr-3 py-2 bg-white border border-[#E8E4DA] rounded-xl text-xs font-medium text-[#1A261D] focus:border-[#1E3F2D] outline-none"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-[#5C6B5F] mb-1">
              Expected Arrival (Optional)
            </label>
            <div className="relative">
              <Clock className="w-4 h-4 text-[#7F8B82] absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="e.g. Today 6:00 PM / Tomorrow Morning"
                value={expectedDelivery}
                onChange={(e) => setExpectedDelivery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-white border border-[#E8E4DA] rounded-xl text-xs font-medium text-[#1A261D] focus:border-[#1E3F2D] outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-[#5C6B5F] mb-1">
              Loading Proof / Vehicle / Bilty Photo (Recommended)
            </label>
            <label className="flex items-center justify-center gap-3 p-3.5 bg-white border-2 border-dashed border-[#D8D1C2] hover:border-[#1E3F2D] rounded-2xl cursor-pointer transition-colors">
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="hidden"
              />
              {photoPreview ? (
                <div className="flex items-center gap-3 w-full">
                  <img
                    src={photoPreview}
                    alt="Dispatch proof"
                    className="w-14 h-14 rounded-xl object-cover border border-[#E8E4DA]"
                  />
                  <div className="text-xs">
                    <p className="font-bold text-[#1E3F2D]">Loading Proof Attached</p>
                    <p className="text-[#5C6B5F] text-[11px] truncate max-w-[240px]">
                      {photo?.name}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs font-semibold text-[#5C6B5F]">
                  <Camera className="w-4 h-4 text-[#1E3F2D]" />
                  <span>Upload photo of loaded vehicle or number plate</span>
                </div>
              )}
            </label>
          </div>

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-3 bg-white border border-[#E8E4DA] text-[#5C6B5F] rounded-xl text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 py-3 bg-[#1E3F2D] hover:bg-[#152F21] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-50 shadow-sm"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Dispatching...</span>
                </>
              ) : (
                <>
                  <Truck className="w-4 h-4" />
                  <span>Confirm Dispatch &amp; Send OTP to Buyer</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface DeliveryOtpModalProps {
  order: { _id: string; productName: string; quantity: number; unit: string } | null;
  onClose: () => void;
  onDelivered: (updatedOrder: any) => void;
}

export const DeliveryOtpModal: React.FC<DeliveryOtpModalProps> = ({
  order,
  onClose,
  onDelivered,
}) => {
  const [otp, setOtp] = useState("");
  const [verifying, setVerifying] = useState(false);

  if (!order) return null;

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.trim().length < 4) {
      toast.error("Please enter the 4-digit Delivery OTP from the buyer");
      return;
    }

    setVerifying(true);
    try {
      const token = localStorage.getItem("token");
      const res = await axios.post(
        `http://localhost:5000/api/orders/${order._id}/verify-delivery`,
        { otp: otp.trim() },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success(res.data?.message || "Delivery verified & completed!");
      onDelivered(res.data.order);
      onClose();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Invalid Delivery OTP");
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] bg-[#142C1F]/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#FAF8F3] border border-[#E8E4DA] rounded-3xl max-w-sm w-full p-6 shadow-2xl relative text-[#1A261D]">
        <button
          type="button"
          onClick={onClose}
          disabled={verifying}
          className="absolute top-4 right-4 p-1.5 rounded-full bg-white border border-[#E8E4DA] text-[#5C6B5F] hover:text-[#1A261D]"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="text-center space-y-2 mb-5">
          <div className="w-12 h-12 rounded-2xl bg-[#EEF4EF] text-[#1E3F2D] flex items-center justify-center mx-auto border border-[#D5E4D8]">
            <KeyRound className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-extrabold text-[#1A261D]">
            Verify Delivery OTP
          </h3>
          <p className="text-xs text-[#5C6B5F]">
            Ask the buyer for their 4-digit Delivery OTP shown in Order History for{" "}
            <strong className="text-[#1A261D]">{order.productName}</strong>.
          </p>
        </div>

        <form onSubmit={handleVerify} className="space-y-4">
          <input
            type="text"
            maxLength={4}
            required
            placeholder="••••"
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
            className="w-full text-center tracking-[12px] font-mono text-2xl font-black py-3 bg-white border border-[#E8E4DA] rounded-xl focus:border-[#1E3F2D] outline-none text-[#1A261D]"
          />

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={verifying}
              className="px-4 py-2.5 bg-white border border-[#E8E4DA] text-[#5C6B5F] rounded-xl text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={verifying || otp.length < 4}
              className="flex-1 py-2.5 bg-[#1E3F2D] hover:bg-[#152F21] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {verifying ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              <span>{verifying ? "Verifying..." : "Confirm Delivery"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
