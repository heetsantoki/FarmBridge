import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { TrendingUp, MapPin, CheckCircle2, Sparkles, Loader2 } from 'lucide-react';
import { useLocationContext } from '../contexts/LocationContext';

interface SuggestionMatch {
  commodity: string;
  variety?: string;
  market: string;
  district?: string;
  minQuintal: number;
  maxQuintal: number;
  modalQuintal: number;
  pricePer20kg: number;
  suggestedMin: number;
  suggestedMax: number;
  suggestedModal: number;
  unit: string;
  source: string;
  isRegional: boolean;
}

interface ApmcPriceSuggestionBoxProps {
  cropName: string;
  unit: string;
  onApplyPrice: (minPrice: string, maxPrice: string) => void;
}

export const ApmcPriceSuggestionBox: React.FC<ApmcPriceSuggestionBoxProps> = ({
  cropName,
  unit,
  onApplyPrice,
}) => {
  const { selectedMarket, locationConfig } = useLocationContext();
  const [suggestion, setSuggestion] = useState<SuggestionMatch | null>(null);
  const [loading, setLoading] = useState(false);
  const [applied, setApplied] = useState(false);

  useEffect(() => {
    setApplied(false);
    const trimmed = cropName.trim();
    if (trimmed.length < 2) {
      setSuggestion(null);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          crop: trimmed,
          unit: unit || 'kg',
        });
        if (selectedMarket?.id) params.append('marketId', selectedMarket.id);
        if (locationConfig.lat) params.append('lat', String(locationConfig.lat));
        if (locationConfig.lng) params.append('lng', String(locationConfig.lng));

        const res = await axios.get(`http://localhost:5000/api/mandi/suggest?${params.toString()}`);
        if (res.data?.success && res.data?.match) {
          setSuggestion(res.data.match);
        } else {
          setSuggestion(null);
        }
      } catch (err) {
        console.warn('APMC price suggestion failed:', err);
        setSuggestion(null);
      } finally {
        setLoading(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [cropName, unit, selectedMarket?.id, locationConfig.lat, locationConfig.lng]);

  if (!cropName.trim() || (cropName.trim().length < 2)) return null;

  if (loading) {
    return (
      <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-[#EEF4EF]/60 border border-[#D5E4D8] text-xs text-[#2E6845] font-medium">
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
        <span>Checking live APMC mandi prices for "{cropName}"...</span>
      </div>
    );
  }

  if (!suggestion) return null;

  const handleApply = () => {
    onApplyPrice(String(suggestion.suggestedMin), String(suggestion.suggestedMax));
    setApplied(true);
    setTimeout(() => setApplied(false), 2500);
  };

  return (
    <div className="rounded-2xl bg-gradient-to-r from-[#EEF4EF] via-[#F4F8F4] to-[#FAF8F3] border border-[#C6DFCA] p-4 shadow-soft-xs transition-all">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#1E3F2D] text-white text-[10px] font-bold uppercase tracking-wider">
              <Sparkles className="w-3 h-3" />
              Live APMC Price Suggestion
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3F2D]">
              <MapPin className="w-3.5 h-3.5 text-[#2E6845]" />
              {suggestion.market}
            </span>
          </div>

          <div className="text-sm font-bold text-[#1A261D] flex flex-wrap items-center gap-x-2 gap-y-0.5 pt-0.5">
            <span>{suggestion.commodity}</span>
            <span className="text-xs font-normal text-[#5C6B5F]">
              (Modal Rate: <strong className="text-[#1E3F2D]">₹{suggestion.modalQuintal.toLocaleString('en-IN')}/Qtl</strong> • ₹{suggestion.pricePer20kg.toLocaleString('en-IN')}/20kg)
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs text-[#3D5A45]">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-700" />
            <span>
              Recommended for <strong>1 {unit}</strong>:{' '}
              <strong className="text-[#18392B] text-sm">
                ₹{suggestion.suggestedMin.toLocaleString('en-IN')} – ₹{suggestion.suggestedMax.toLocaleString('en-IN')}
              </strong>{' '}
              (Modal: ₹{suggestion.suggestedModal.toLocaleString('en-IN')})
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleApply}
          className={`flex-shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold transition-all shadow-soft-xs active:scale-95 ${
            applied
              ? 'bg-emerald-600 text-white'
              : 'bg-[#1E3F2D] hover:bg-[#152F21] text-[#FAF8F3]'
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          {applied ? 'Applied to Price Fields!' : 'Apply Suggested Price'}
        </button>
      </div>
    </div>
  );
};
