import React, { useState, useRef, useEffect } from "react";
import { ChevronDown, Check } from "lucide-react";

export interface FarmSelectOption {
  value: string;
  label: string;
  description?: string;
  icon?: string;
}

export const APMC_CATEGORY_OPTIONS: FarmSelectOption[] = [
  {
    value: "Grains & Pulses",
    label: "Grains & Pulses",
    description: "Wheat, Paddy, Maize, Chana, Moong, Urad",
    icon: "🌾",
  },
  {
    value: "Cash Crops",
    label: "Cash Crops",
    description: "Desi Cotton (Kapas), Castor, Sugarcane",
    icon: "🌿",
  },
  {
    value: "Oilseeds",
    label: "Oilseeds",
    description: "Groundnut, Sesamum (Til), Mustard, Soybean",
    icon: "🌻",
  },
  {
    value: "Spices",
    label: "Spices",
    description: "Jeera (Cumin), Dhanya, Garlic, Chilli, Haldi, Saunf",
    icon: "🌶️",
  },
  {
    value: "Vegetables",
    label: "Vegetables",
    description: "Red/White Onion, Potato, Tomato, Ginger",
    icon: "🥬",
  },
  {
    value: "Fruits",
    label: "Fruits",
    description: "Alphonso/Kesar Mango, Apple, Citrus",
    icon: "🍎",
  },
];

export const UNIT_OPTIONS: FarmSelectOption[] = [
  { value: "kg", label: "Kilogram (kg)", description: "Standard retail / loose weight" },
  { value: "quintal", label: "Quintal (100 kg)", description: "APMC mandi benchmark unit" },
  { value: "ton", label: "Metric Ton", description: "Bulk wholesale (1,000 kg)" },
  { value: "box", label: "Standard Box / Crate", description: "Packed horticultural crates" },
  { value: "dozen", label: "Dozen", description: "12 pieces per unit" },
];

interface FarmSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: FarmSelectOption[];
  placeholder?: string;
  className?: string;
  triggerClassName?: string;
}

export const FarmSelect: React.FC<FarmSelectProps> = ({
  value,
  onChange,
  options,
  placeholder = "Select an option",
  className = "",
  triggerClassName = "",
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = options.find((opt) => opt.value === value) || options[0];

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 bg-[#FAF8F3] border rounded-xl text-left text-sm font-semibold text-[#1A261D] transition-all cursor-pointer ${
          isOpen
            ? "bg-white border-[#1E3F2D] ring-2 ring-[#1E3F2D]/10"
            : "border-[#E8E4DA] hover:border-[#C9C1B0]"
        } ${triggerClassName}`}
      >
        <span className="flex items-center gap-2 min-w-0 truncate">
          {selected?.icon && <span className="text-base leading-none flex-shrink-0">{selected.icon}</span>}
          <span className="truncate">{selected ? selected.label : placeholder}</span>
        </span>
        <ChevronDown
          className={`w-4 h-4 text-[#5C6B5F] flex-shrink-0 transition-transform duration-200 ${
            isOpen ? "rotate-180 text-[#1E3F2D]" : ""
          }`}
        />
      </button>

      {/* Custom Dropdown Menu */}
      {isOpen && (
        <div className="absolute left-0 right-0 mt-1.5 z-50 bg-[#FBF9F5] border border-[#DDD7C8] rounded-2xl shadow-xl overflow-hidden py-1.5 max-h-72 overflow-y-auto animate-in fade-in zoom-in-95 duration-150">
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setIsOpen(false);
                }}
                className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-[#EBF2EC] text-[#1E3F2D]"
                    : "text-[#1A261D] hover:bg-[#F2EDE2]"
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {opt.icon && (
                    <span className="text-base leading-none mt-0.5 flex-shrink-0">
                      {opt.icon}
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className={`text-xs sm:text-sm truncate ${isSelected ? "font-bold text-[#1E3F2D]" : "font-semibold"}`}>
                      {opt.label}
                    </div>
                    {opt.description && (
                      <div className="text-[11px] text-[#6E7C72] truncate mt-0.5">
                        {opt.description}
                      </div>
                    )}
                  </div>
                </div>
                {isSelected && (
                  <Check className="w-4 h-4 text-[#246A3E] flex-shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
