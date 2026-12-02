import React, { useState, useEffect } from "react";
import {
  Sprout,
  ShoppingBag,
  ArrowRight,
  ArrowLeft,
  Check,
  Loader2,
  X,
  Upload,
  FileCheck2,
  Phone,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import { Country, State } from "country-state-city";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "./ui/Select";

export interface GoogleOnboardingData {
  role: "farmer" | "buyer";
  phone: string;
  country: string;
  state: string;
  proofDocument: File;
}

interface GoogleRoleModalProps {
  isOpen: boolean;
  googleName?: string;
  googleEmail?: string;
  initialStep?: 1 | 2;
  initialRole?: "farmer" | "buyer";
  onSelectRole: (data: GoogleOnboardingData) => void;
  onCancel: () => void;
  isLoading: boolean;
}

export const GoogleRoleModal: React.FC<GoogleRoleModalProps> = ({
  isOpen,
  googleName,
  googleEmail,
  initialStep = 1,
  initialRole = "farmer",
  onSelectRole,
  onCancel,
  isLoading,
}) => {
  const [modalStep, setModalStep] = useState<1 | 2>(initialStep);
  const [selectedRole, setSelectedRole] = useState<"farmer" | "buyer">(initialRole);
  const [phone, setPhone] = useState("");
  const [countryCode, setCountryCode] = useState("IN");
  const [stateCode, setStateCode] = useState("");
  const [proofDocument, setProofDocument] = useState<File | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  const countries = Country.getAllCountries();
  const states = countryCode ? State.getStatesOfCountry(countryCode) : [];

  useEffect(() => {
    if (isOpen) {
      setModalStep(initialStep);
      setSelectedRole(initialRole);
      setErrorMsg("");
    }
  }, [isOpen, initialStep, initialRole]);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg("Government ID Proof file size must be 10MB or less.");
      return;
    }
    const allowed = ["image/jpeg", "image/jpg", "image/png", "application/pdf"];
    if (!allowed.includes(file.type)) {
      setErrorMsg("Only JPG, PNG, or PDF files are accepted.");
      return;
    }
    setErrorMsg("");
    setProofDocument(file);
  };

  const handleCompleteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    const cleanPhone = phone.replace(/\s+/g, "");
    if (!cleanPhone || cleanPhone.length < 10) {
      setErrorMsg("Please enter a valid 10-digit phone number.");
      return;
    }
    if (!countryCode) {
      setErrorMsg("Please select your country.");
      return;
    }
    if (states.length > 0 && !stateCode) {
      setErrorMsg("Please select your state.");
      return;
    }
    if (!proofDocument) {
      setErrorMsg("Please upload your Government ID Proof (Aadhar, PAN, or Driving License).");
      return;
    }

    const countryName =
      countries.find((c) => c.isoCode === countryCode)?.name || countryCode;
    const stateName =
      states.find((s) => s.isoCode === stateCode)?.name || stateCode || countryName;

    onSelectRole({
      role: selectedRole,
      phone: cleanPhone,
      country: countryName,
      state: stateName,
      proofDocument,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fadeIn overflow-y-auto">
      <div className="bg-[#FAF8F3] border border-[#E8E4DA] rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl relative text-[#1A261D] my-auto">
        {/* Close button */}
        <button
          type="button"
          onClick={onCancel}
          disabled={isLoading}
          className="absolute top-5 right-5 text-gray-400 hover:text-gray-700 p-1 rounded-full hover:bg-gray-100 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="text-center space-y-2 mb-5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EEF4EF] text-[#1E3F2D] text-xs font-semibold border border-[#D5E4D8]">
            <Sprout className="w-3.5 h-3.5 text-[#1E3F2D]" />
            First-Time Google Setup • Step {modalStep} of 2
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-[#1A261D]">
            {modalStep === 1
              ? `Welcome, ${googleName || "Friend"}! 🎉`
              : "Complete Verification Details"}
          </h2>
          <p className="text-xs sm:text-sm text-[#5C6B5F]">
            {modalStep === 1 ? (
              <>
                Logging in with <strong className="text-[#1A261D]">{googleEmail}</strong>. Select your role to continue:
              </>
            ) : (
              <>
                Provide your contact &amp; Government ID Proof to activate your{" "}
                <strong className="text-[#1E3F2D] capitalize">{selectedRole}</strong> account.
              </>
            )}
          </p>
        </div>

        {/* STEP 1: Role Selection */}
        {modalStep === 1 && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
              {/* Farmer Option */}
              <div
                onClick={() => setSelectedRole("farmer")}
                className={`cursor-pointer rounded-2xl p-4 sm:p-5 border-2 transition-all flex flex-col justify-between ${
                  selectedRole === "farmer"
                    ? "border-[#1E3F2D] bg-[#EEF4EF] shadow-soft-xs"
                    : "border-[#E8E4DA] bg-white hover:border-[#CAD8CD]"
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="w-10 h-10 rounded-xl bg-[#1E3F2D] text-[#FAF8F3] flex items-center justify-center mb-3">
                    <Sprout className="w-5 h-5" />
                  </div>
                  {selectedRole === "farmer" && (
                    <div className="w-5 h-5 rounded-full bg-[#1E3F2D] text-[#FAF8F3] flex items-center justify-center">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </div>
                  )}
                </div>
                <div>
                  <h3 className="font-bold text-sm text-[#1A261D] mb-1">
                    🌾 I am a Farmer
                  </h3>
                  <p className="text-[11px] text-[#5C6B5F] leading-relaxed">
                    List and sell fresh crops directly to verified commercial buyers at transparent prices.
                  </p>
                </div>
              </div>

              {/* Buyer Option */}
              <div
                onClick={() => setSelectedRole("buyer")}
                className={`cursor-pointer rounded-2xl p-4 sm:p-5 border-2 transition-all flex flex-col justify-between ${
                  selectedRole === "buyer"
                    ? "border-[#1E3F2D] bg-[#EEF4EF] shadow-soft-xs"
                    : "border-[#E8E4DA] bg-white hover:border-[#CAD8CD]"
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="w-10 h-10 rounded-xl bg-[#1E3F2D] text-[#FAF8F3] flex items-center justify-center mb-3">
                    <ShoppingBag className="w-5 h-5" />
                  </div>
                  {selectedRole === "buyer" && (
                    <div className="w-5 h-5 rounded-full bg-[#1E3F2D] text-[#FAF8F3] flex items-center justify-center">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </div>
                  )}
                </div>
                <div>
                  <h3 className="font-bold text-sm text-[#1A261D] mb-1">
                    🛒 I am a Buyer
                  </h3>
                  <p className="text-[11px] text-[#5C6B5F] leading-relaxed">
                    Source agricultural produce directly from verified farmers across various regions.
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setErrorMsg("");
                setModalStep(2);
              }}
              className="w-full py-3.5 bg-[#1E3F2D] hover:bg-[#18392B] text-[#FAF8F3] font-semibold text-xs sm:text-sm rounded-xl shadow-soft-xs transition-colors flex items-center justify-center gap-2"
            >
              <span>Continue as {selectedRole === "farmer" ? "Farmer" : "Buyer"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </>
        )}

        {/* STEP 2: Phone, Country, State & Government ID Proof */}
        {modalStep === 2 && (
          <form onSubmit={handleCompleteSubmit} className="space-y-4">
            {/* Phone Number */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#1A261D] mb-1.5">
                Phone Number <span className="text-rose-600">*</span>
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-[#7F8B82] absolute left-3.5 top-3" />
                <input
                  type="tel"
                  required
                  placeholder="e.g. 9876543210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/[^\d+]/g, ""))}
                  className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-[#E8E4DA] rounded-xl focus:border-[#1E3F2D] outline-none text-sm font-medium text-[#1A261D]"
                />
              </div>
            </div>

            {/* Country & State */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#1A261D] mb-1.5">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-[#1E3F2D]" /> Country <span className="text-rose-600">*</span>
                  </span>
                </label>
                <Select
                  value={countryCode}
                  onValueChange={(val) => {
                    setCountryCode(val);
                    setStateCode("");
                  }}
                >
                  <SelectTrigger className="bg-white border-[#E8E4DA] rounded-xl h-10 text-sm">
                    <SelectValue placeholder="Select Country" />
                  </SelectTrigger>
                  <SelectContent
                    position="popper"
                    side="bottom"
                    align="start"
                    className="max-h-[200px] overflow-y-auto bg-white opacity-100 border border-[#E8E4DA] shadow-lg rounded-xl z-[70]"
                  >
                    {countries.map((c) => (
                      <SelectItem key={c.isoCode} value={c.isoCode}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#1A261D] mb-1.5">
                  State <span className="text-rose-600">*</span>
                </label>
                <Select
                  value={stateCode}
                  onValueChange={setStateCode}
                  disabled={!countryCode || states.length === 0}
                >
                  <SelectTrigger className="bg-white border-[#E8E4DA] rounded-xl h-10 text-sm">
                    <SelectValue placeholder="Select State" />
                  </SelectTrigger>
                  <SelectContent
                    position="popper"
                    side="bottom"
                    align="start"
                    className="max-h-[200px] overflow-y-auto bg-white opacity-100 border border-[#E8E4DA] shadow-lg rounded-xl z-[70]"
                  >
                    {states.map((s) => (
                      <SelectItem key={s.isoCode} value={s.isoCode}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Government ID Proof Upload */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#1A261D] mb-1.5">
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#1E3F2D]" />
                  Government ID Proof (like Aadhar card, PAN, Driving license) <span className="text-rose-600">*</span>
                </span>
              </label>
              <label className="flex flex-col items-center justify-center px-4 py-4 bg-white border-2 border-dashed border-[#D8D1C2] hover:border-[#1E3F2D] rounded-2xl cursor-pointer transition-colors text-center">
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.pdf"
                  onChange={handleFileChange}
                  className="hidden"
                />
                {proofDocument ? (
                  <div className="flex items-center gap-2 text-xs font-bold text-[#1E3F2D]">
                    <FileCheck2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                    <span className="truncate max-w-[260px]">{proofDocument.name}</span>
                  </div>
                ) : (
                  <>
                    <Upload className="w-6 h-6 text-[#5C6B5F] mb-1" />
                    <span className="text-xs font-semibold text-[#1E3F2D]">
                      Click to upload Government ID Proof
                    </span>
                    <span className="text-[11px] text-[#7F8B82] mt-0.5">
                      JPG, PNG, or PDF up to 10MB
                    </span>
                  </>
                )}
              </label>
            </div>

            {errorMsg && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold text-center">
                {errorMsg}
              </div>
            )}

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                disabled={isLoading}
                onClick={() => {
                  setErrorMsg("");
                  setModalStep(1);
                }}
                className="px-4 py-3.5 bg-white hover:bg-[#F2EDE2] text-[#1A261D] border border-[#E8E4DA] font-semibold text-xs sm:text-sm rounded-xl transition-colors flex items-center justify-center gap-1.5"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>
              <button
                type="submit"
                disabled={isLoading}
                className="flex-1 py-3.5 bg-[#1E3F2D] hover:bg-[#18392B] text-[#FAF8F3] font-semibold text-xs sm:text-sm rounded-xl shadow-soft-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Creating Account...</span>
                  </>
                ) : (
                  <>
                    <span>Complete Setup</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
