import React, { useState, useMemo, useEffect } from "react";
import axios from "axios";
import { motion } from "framer-motion";
import {
  MapPin,
  Navigation,
  RefreshCw,
  Search,
  Building2,
  Sparkles,
  Calendar,
  ShieldCheck,
  ChevronRight,
  ArrowRight,
  Clock,
  Loader2,
} from "lucide-react";
import { useLocationContext } from "../contexts/LocationContext";
import { useTranslation } from "../hooks/useTranslation";

interface NearbyApmcPricesProps {
  className?: string;
  showTitle?: boolean;
}

const apmcDict = {
  en: {
    liveBadge: "Real-Time APMC Mandi Prices (Official AGMARKNET)",
    title: "Live Commodity Prices from Nearest APMC",
    location: "Location:",
    gpsActive: "GPS Active",
    market: "Market:",
    detecting: "Detecting...",
    detectLocation: "Detect Location",
    changeMarket: "Change Market",
    refreshRates: "Refresh Rates",
    nearbyRadius: "Nearby APMCs in your radius:",
    searchPlaceholder: "Search crop in this APMC (e.g. Cotton, Groundnut, Wheat, Jeera)...",
    catAll: "All",
    catCash: "Cash Crops",
    catOilseeds: "Oilseeds",
    catSpices: "Spices",
    catGrains: "Grains & Pulses",
    noCommodities: "No commodities found",
    noMatchDesc: "No commodities matched your search in this APMC. Try clearing your search or switching to another nearby APMC market.",
    showAll: "Show All Commodities",
    variety: "Variety:",
    grade: "Grade:",
    liveBhav: "Live Price",
    modalPrice: "Modal / Average Price",
    perQuintal: "/ Quintal",
    man20kg: "20kg (મણ)",
    min: "Min:",
    max: "Max:",
    arrival: "Arrival:",
    agmarknet: "AGMARKNET",
    footerNotice: "Data sourced directly from AGMARKNET / Ministry of Agriculture & Farmers Welfare, Government of India.",
    browseOther: "Browse other mandis",
    notInTodayTitle: "Not listed in today's arrivals for",
    notInTodayDesc: "Showing last recorded rate in this APMC and today's live rates in other nearest APMCs.",
    searchingNearby: "Checking last recorded price & nearby APMCs...",
    lastRecordedSection: "Last Recorded Rate in",
    lastRecordedBadge: "Last Recorded",
    nearbyLiveSection: "Today's Live Rates in Other Nearest APMCs",
    switchToApmc: "Switch to this APMC",
  },
  gu: {
    liveBadge: "રીયલ-ટાઇમ APMC મંડી ભાવ (સત્તાવાર AGMARKNET)",
    title: "નજીકના APMC માંથી જીવંત પાકના બજાર ભાવ",
    location: "સ્થળ:",
    gpsActive: "જીપીએસ સક્રિય",
    market: "માર્કેટ યાર્ડ:",
    detecting: "શોધી રહ્યા છીએ...",
    detectLocation: "મારું લોકેશન શોધો",
    changeMarket: "યાર્ડ બદલો",
    refreshRates: "ભાવ તાજા કરો",
    nearbyRadius: "તમારા વિસ્તારના નજીકના યાર્ડ:",
    searchPlaceholder: "આ યાર્ડમાં પાક શોધો (દા.ત. કપાસ, મગફળી, ઘઉં, જીરું)...",
    catAll: "બધા પાક",
    catCash: "રોકડિયા પાક",
    catOilseeds: "તેલીબિયાં",
    catSpices: "મસાલા",
    catGrains: "અનાજ અને કઠોળ",
    noCommodities: "કોઈ પાક મળ્યો નથી",
    noMatchDesc: "આ યાર્ડમાં તમારી શોધ સાથે મેળ ખાતો કોઈ પાક મળ્યો નથી. શોધ સાફ કરો અથવા નજીકના અન્ય યાર્ડની પસંદગી કરો.",
    showAll: "બધા પાક દર્શાવો",
    variety: "જાત:",
    grade: "ગ્રેડ:",
    liveBhav: "લાઇવ ભાવ",
    modalPrice: "સરેરાશ / મોડલ ભાવ",
    perQuintal: "/ ક્વિન્ટલ",
    man20kg: "૨૦ કિલો (મણ)",
    min: "ન્યૂનતમ:",
    max: "મહત્તમ:",
    arrival: "આવક તારીખ:",
    agmarknet: "AGMARKNET પ્રમાણિત",
    footerNotice: "આ માહિતી સીધી AGMARKNET / કૃષિ અને ખેડૂત કલ્યાણ મંત્રાલય, ભારત સરકાર પાસેથી પ્રાપ્ત થયેલ છે.",
    browseOther: "અન્ય યાર્ડ જુઓ",
    notInTodayTitle: "આજના લિસ્ટમાં ઉપલબ્ધ નથી —",
    notInTodayDesc: "આ યાર્ડનો છેલ્લો નોંધાયેલો ભાવ અને નજીકના અન્ય APMC ના આજના લાઇવ ભાવ નીચે દર્શાવ્યા છે.",
    searchingNearby: "છેલ્લો ભાવ અને નજીકના APMC શોધી રહ્યા છીએ...",
    lastRecordedSection: "છેલ્લો નોંધાયેલો ભાવ —",
    lastRecordedBadge: "છેલ્લો નોંધાયેલો ભાવ",
    nearbyLiveSection: "નજીકના અન્ય APMC ના આજના લાઇવ ભાવ",
    switchToApmc: "આ APMC પસંદ કરો",
  },
  hi: {
    liveBadge: "रियल-टाइम APMC मंडी भाव (आधिकारिक AGMARKNET)",
    title: "निकटतम APMC से फसलों के लाइव मंडी भाव",
    location: "स्थान:",
    gpsActive: "जीपीएस सक्रिय",
    market: "मंडी यार्ड:",
    detecting: "खोज रहे हैं...",
    detectLocation: "मेरा स्थान खोजें",
    changeMarket: "मंडी बदलें",
    refreshRates: "भाव ताज़ा करें",
    nearbyRadius: "आपके क्षेत्र की नजदीकी मंडियां:",
    searchPlaceholder: "इस मंडी में फसल खोजें (उदा. कपास, मूंगफली, गेहूं, जीरा)...",
    catAll: "सभी फसलें",
    catCash: "नकदी फसलें",
    catOilseeds: "तिलहन",
    catSpices: "मसाले",
    catGrains: "अनाज और दलहन",
    noCommodities: "कोई फसल नहीं मिली",
    noMatchDesc: "इस मंडी में आपकी खोज से मेल खाती कोई फसल नहीं मिली। खोज साफ़ करें या किसी अन्य नजदीकी मंडी का चयन करें।",
    showAll: "सभी फसलें दिखाएं",
    variety: "किस्म:",
    grade: "ग्रेड:",
    liveBhav: "लाइव भाव",
    modalPrice: "औसत / मॉडल भाव",
    perQuintal: "/ क्विंटल",
    man20kg: "२० किग्रा (मण)",
    min: "न्यूनतम:",
    max: "अधिकतम:",
    arrival: "आवक तिथि:",
    agmarknet: "AGMARKNET प्रमाणित",
    footerNotice: "यह डेटा सीधे AGMARKNET / कृषि एवं किसान कल्याण मंत्रालय, भारत सरकार से लिया गया है।",
    browseOther: "अन्य मंडियां देखें",
    notInTodayTitle: "आज की सूची में उपलब्ध नहीं —",
    notInTodayDesc: "इस मंडी का पिछला दर्ज भाव और नजदीकी अन्य मंडियों के आज के लाइव भाव नीचे दिए गए हैं।",
    searchingNearby: "पिछला भाव और नजदीकी मंडियां खोज रहे हैं...",
    lastRecordedSection: "पिछला दर्ज भाव —",
    lastRecordedBadge: "पिछला दर्ज भाव",
    nearbyLiveSection: "नजदीकी अन्य मंडियों में आज के लाइव भाव",
    switchToApmc: "यह मंडी चुनें",
  },
};

export const NearbyApmcPrices: React.FC<NearbyApmcPricesProps> = ({
  className = "",
  showTitle = true,
}) => {
  const { language } = useTranslation();
  const langKey = language === "gu" || language === "hi" ? language : "en";
  const tTxt = apmcDict[langKey];

  const {
    locationConfig,
    selectedMarket,
    nearbyMarkets,
    commodities,
    isLoading,
    isLocating,
    detectLocation,
    selectMarketById,
    setIsSelectorOpen,
    refreshPrices,
  } = useLocationContext();

  const [searchCrop, setSearchCrop] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("All");
  const [crossMarketLoading, setCrossMarketLoading] = useState(false);
  const [crossMarketData, setCrossMarketData] = useState<{
    query: string;
    lastKnownInSelected: any | null;
    nearbyLiveMatches: any[];
  } | null>(null);

  const categories = [
    { id: "All", label: tTxt.catAll },
    { id: "Cash Crops", label: tTxt.catCash },
    { id: "Oilseeds", label: tTxt.catOilseeds },
    { id: "Spices", label: tTxt.catSpices },
    { id: "Grains & Pulses", label: tTxt.catGrains },
  ];

  const filteredCommodities = useMemo(() => {
    return commodities.filter((item) => {
      const query = searchCrop.trim().toLowerCase();
      const matchQuery =
        !query ||
        item.commodity.toLowerCase().includes(query) ||
        (item.variety && item.variety.toLowerCase().includes(query));

      if (!matchQuery) return false;

      if (activeCategory === "All") return true;
      if (activeCategory === "Cash Crops") {
        return /cotton|kapas|castor|tobacco|sugarcane/i.test(item.commodity);
      }
      if (activeCategory === "Oilseeds") {
        return /groundnut|mustard|soybean|sesamum|til|castor/i.test(item.commodity);
      }
      if (activeCategory === "Spices") {
        return /jeera|cumin|saunf|fennel|turmeric|haldi|chilli|coriander|dhanya|garlic/i.test(item.commodity);
      }
      if (activeCategory === "Grains & Pulses") {
        return /wheat|paddy|rice|maize|chana|gram|moong|urad|tur|dal/i.test(item.commodity);
      }
      return true;
    });
  }, [commodities, searchCrop, activeCategory]);

  // When searched crop isn't in today's selected APMC list, search last recorded rate + other nearest APMCs
  useEffect(() => {
    const q = searchCrop.trim();
    if (q.length < 2 || filteredCommodities.length > 0) {
      setCrossMarketData(null);
      setCrossMarketLoading(false);
      return;
    }

    let cancelled = false;
    setCrossMarketLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await axios.get("http://localhost:5000/api/mandi/search-crop", {
          params: {
            query: q,
            marketId: selectedMarket?.id || locationConfig.marketId,
            lat: locationConfig.lat || selectedMarket?.lat || 22.3039,
            lng: locationConfig.lng || selectedMarket?.lng || 70.8022,
          },
        });
        if (!cancelled && res.data?.success) {
          setCrossMarketData(res.data.data);
        }
      } catch {
        if (!cancelled) setCrossMarketData(null);
      } finally {
        if (!cancelled) setCrossMarketLoading(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    searchCrop,
    filteredCommodities.length,
    selectedMarket?.id,
    selectedMarket?.lat,
    selectedMarket?.lng,
    locationConfig.marketId,
    locationConfig.lat,
    locationConfig.lng,
  ]);

  return (
    <div className={`w-full font-sans antialiased ${className}`}>
      <div className="bg-[#FAF8F3] border border-[#E4DFD3] rounded-2xl sm:rounded-3xl shadow-soft-sm overflow-hidden">
        {/* 1. TOP HEADER & LOCATION INDICATOR */}
        <div className="p-4 sm:p-6 md:p-8 bg-gradient-to-b from-[#F3EFE6] to-[#FAF8F3] border-b border-[#E4DFD3]">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-2">
              {/* Live Badge */}
              <div className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 rounded-full bg-[#1E3F2D] text-[#FAF8F3] text-[11px] sm:text-xs font-bold shadow-soft-xs">
                <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#75B98A] inline-block animate-pulse" />
                <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#BCE3C7]" />
                <span>{tTxt.liveBadge}</span>
              </div>

              {showTitle && (
                <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#1A261D] tracking-tight">
                  {tTxt.title}
                </h2>
              )}

              {/* Location & Nearest Market Status */}
              <div className="flex flex-col sm:flex-row sm:flex-wrap items-start sm:items-center gap-2 pt-1 text-xs md:text-sm text-[#46574B]">
                <div className="flex items-center gap-1.5 bg-white border border-[#DDD7C8] px-2.5 sm:px-3 py-1.5 rounded-xl shadow-soft-xs w-full sm:w-auto">
                  <MapPin className="w-3.5 h-3.5 text-[#246A3E] flex-shrink-0" />
                  <span className="truncate">
                    {tTxt.location}{" "}
                    <strong className="text-[#1A261D]">
                      {locationConfig.district || "Rajkot"}, {locationConfig.state || "Gujarat"}
                    </strong>
                  </span>
                  {locationConfig.isAuto && (
                    <span className="text-[10px] font-bold bg-[#E2ECE4] text-[#246A3E] px-1.5 py-0.5 rounded-md ml-auto sm:ml-0 flex-shrink-0">
                      {tTxt.gpsActive}
                    </span>
                  )}
                </div>

                {selectedMarket && (
                  <div className="flex items-center gap-1.5 bg-[#EEF4EF] border border-[#CDE0D2] px-2.5 sm:px-3 py-1.5 rounded-xl text-[#1E3F2D] shadow-soft-xs w-full sm:w-auto">
                    <Building2 className="w-3.5 h-3.5 text-[#246A3E] flex-shrink-0" />
                    <span className="truncate">
                      {tTxt.market} <strong className="font-bold">{selectedMarket.name}</strong>
                    </span>
                    {selectedMarket.distanceKm !== undefined && selectedMarket.distanceKm !== null && (
                      <span className="font-bold text-[10px] sm:text-[11px] text-[#246A3E] bg-white px-2 py-0.5 rounded-md border border-[#CDE0D2] ml-auto sm:ml-0 flex-shrink-0">
                        ~{selectedMarket.distanceKm} km
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Action Buttons: Auto-detect & Change Market */}
            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 pt-2 sm:pt-0">
              <button
                onClick={detectLocation}
                disabled={isLocating}
                className="flex items-center justify-center gap-1.5 px-3 py-2 sm:px-3.5 sm:py-2.5 bg-white hover:bg-[#F2EDE2] text-[#1E3F2D] border border-[#DDD7C8] rounded-xl text-xs font-bold transition-all shadow-soft-xs cursor-pointer disabled:opacity-60"
                title="Detect your current location using device GPS"
              >
                <Navigation className={`w-3.5 h-3.5 text-[#246A3E] ${isLocating ? "animate-spin" : ""}`} />
                <span className="truncate">{isLocating ? tTxt.detecting : tTxt.detectLocation}</span>
              </button>

              <button
                onClick={() => setIsSelectorOpen(true)}
                className="flex items-center justify-center gap-1.5 px-3 py-2 sm:px-4 sm:py-2.5 bg-[#1E3F2D] hover:bg-[#163324] text-white rounded-xl text-xs font-bold transition-all shadow-soft-xs cursor-pointer"
                title="Switch to another district or APMC market"
              >
                <Building2 className="w-3.5 h-3.5 text-[#BCE3C7]" />
                <span>{tTxt.changeMarket}</span>
                <ChevronRight className="w-3 h-3 text-[#BCE3C7] hidden xs:inline" />
              </button>

              <button
                onClick={refreshPrices}
                disabled={isLoading}
                className="col-span-2 sm:col-span-1 flex items-center justify-center p-2 sm:p-2.5 bg-white hover:bg-[#F2EDE2] text-[#5C6B5F] hover:text-[#1A261D] border border-[#DDD7C8] rounded-xl transition-all shadow-soft-xs cursor-pointer"
                title="Refresh latest prices"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin text-[#246A3E]" : ""}`} />
                <span className="sm:hidden text-xs font-semibold ml-1.5">{tTxt.refreshRates}</span>
              </button>
            </div>
          </div>

          {/* 2. NEARBY APMC MARKET SWITCHER CHIPS */}
          {nearbyMarkets.length > 1 && (
            <div className="mt-4 sm:mt-5 pt-3 sm:pt-4 border-t border-[#E8E2D5]">
              <div className="text-[10px] sm:text-[11px] font-bold text-[#7A887E] uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <span>{tTxt.nearbyRadius}</span>
              </div>
              <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-1 scrollbar-none -mx-2 px-2 sm:mx-0 sm:px-0">
                {nearbyMarkets.map((m) => {
                  const isCurrent = selectedMarket?.id === m.id;
                  return (
                    <button
                      key={m.id}
                      onClick={() => selectMarketById(m.id)}
                      className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer flex-shrink-0 ${
                        isCurrent
                          ? "bg-[#1E3F2D] text-white shadow-soft-xs font-bold"
                          : "bg-white hover:bg-[#EFECE3] text-[#46574B] border border-[#E0D9CB]"
                      }`}
                    >
                      <Building2 className={`w-3 h-3 ${isCurrent ? "text-[#BCE3C7]" : "text-[#7A887E]"}`} />
                      <span>{m.name}</span>
                      {m.distanceKm !== undefined && m.distanceKm !== null && (
                        <span
                          className={`text-[10px] px-1.5 py-0.2 rounded-md ${
                            isCurrent ? "bg-white/20 text-[#FAF8F3]" : "bg-[#F3EFE6] text-[#246A3E] font-bold"
                          }`}
                        >
                          {m.distanceKm} km
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* 3. SEARCH & CATEGORY FILTER BAR */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 bg-[#F7F4EC] border-b border-[#E4DFD3] flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative w-full md:max-w-md">
            <Search className="w-4 h-4 text-[#7A887E] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchCrop}
              onChange={(e) => setSearchCrop(e.target.value)}
              placeholder={tTxt.searchPlaceholder}
              className="w-full pl-9 pr-4 py-2 bg-white border border-[#DDD7C8] focus:border-[#246A3E] rounded-xl text-xs text-[#1A261D] placeholder-[#8F9D91] focus:outline-none transition-all shadow-soft-xs"
            />
          </div>

          {/* Category Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none -mx-2 px-2 sm:mx-0 sm:px-0">
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(cat.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer flex-shrink-0 ${
                  activeCategory === cat.id
                    ? "bg-[#1E3F2D] text-white shadow-soft-xs"
                    : "bg-white text-[#5C6B5F] hover:bg-[#EFECE3] border border-[#DDD7C8]"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* 4. COMMODITY PRICE CARDS GRID */}
        <div className="p-4 sm:p-6 md:p-8">
          {isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div
                  key={i}
                  className="p-4 sm:p-5 rounded-2xl bg-white border border-[#E8E2D5] animate-pulse space-y-3"
                >
                  <div className="h-4 bg-[#EFECE3] rounded w-3/4" />
                  <div className="h-7 bg-[#EFECE3] rounded w-1/2" />
                  <div className="h-3 bg-[#EFECE3] rounded w-full" />
                  <div className="h-3 bg-[#EFECE3] rounded w-2/3" />
                </div>
              ))}
            </div>
          ) : filteredCommodities.length === 0 ? (
            crossMarketLoading ? (
              <div className="text-center py-12 space-y-3">
                <Loader2 className="w-7 h-7 animate-spin text-[#246A3E] mx-auto" />
                <p className="text-xs font-semibold text-[#5C6B5F]">{tTxt.searchingNearby}</p>
              </div>
            ) : crossMarketData &&
              (crossMarketData.lastKnownInSelected ||
                crossMarketData.nearbyLiveMatches.length > 0) ? (
              <div className="space-y-6">
                {/* Info Banner */}
                <div className="flex items-start gap-3 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950">
                  <Clock className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                  <div className="text-xs space-y-0.5">
                    <p className="font-bold">
                      &ldquo;{searchCrop.trim()}&rdquo; — {tTxt.notInTodayTitle}{" "}
                      {selectedMarket?.name || "this APMC"}
                    </p>
                    <p className="text-amber-800">{tTxt.notInTodayDesc}</p>
                  </div>
                </div>

                {/* Section 1: Last Recorded Rate in Selected APMC */}
                {crossMarketData.lastKnownInSelected && (() => {
                  const item = crossMarketData.lastKnownInSelected;
                  const min = item.minPrice || 0;
                  const max = item.maxPrice || 0;
                  const modal = item.modalPrice || 0;
                  return (
                    <div className="space-y-3">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#7A887E] flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-amber-600" />
                        <span>
                          {tTxt.lastRecordedSection} {selectedMarket?.name}
                        </span>
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        <div className="bg-amber-50/40 border border-amber-200 p-4 sm:p-5 rounded-2xl shadow-soft-xs flex flex-col justify-between">
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <h4 className="text-base font-bold text-[#1E3F2D] truncate">
                                  {item.commodity}
                                </h4>
                                <div className="text-[11px] text-[#7A887E] mt-0.5">
                                  {tTxt.variety} <strong className="text-[#46574B]">{item.variety}</strong>
                                </div>
                              </div>
                              <span className="text-[10px] font-bold text-amber-900 bg-amber-100 px-2 py-0.5 rounded-md border border-amber-200 flex-shrink-0">
                                {tTxt.lastRecordedBadge}
                              </span>
                            </div>
                            <div className="mt-3 pt-3 border-t border-amber-200/70 flex items-baseline justify-between gap-2">
                              <div>
                                <span className="text-[10px] font-bold text-[#7A887E] uppercase block">
                                  {tTxt.modalPrice}
                                </span>
                                <div className="text-xl sm:text-2xl font-black text-[#1A261D] mt-0.5">
                                  ₹{modal.toLocaleString("en-IN")}{" "}
                                  <span className="text-xs font-semibold text-[#7A887E]">{tTxt.perQuintal}</span>
                                </div>
                              </div>
                              {item.pricePer20kg && (
                                <span className="text-xs font-bold text-amber-900 bg-amber-100 px-2 py-1 rounded-lg border border-amber-200">
                                  {item.pricePer20kg}
                                </span>
                              )}
                            </div>
                            <div className="mt-3 bg-white/80 p-2 rounded-xl border border-amber-200/70 flex items-center justify-between text-[11px] text-[#5C6B5F] font-semibold">
                              <span>{tTxt.min} <strong className="text-[#1A261D]">₹{min.toLocaleString("en-IN")}</strong></span>
                              <span>{tTxt.max} <strong className="text-[#1A261D]">₹{max.toLocaleString("en-IN")}</strong></span>
                            </div>
                          </div>
                          <div className="mt-3 pt-2.5 border-t border-amber-200/60 flex items-center justify-between text-[10px] text-amber-900">
                            <span className="flex items-center gap-1 font-semibold">
                              <Calendar className="w-3 h-3" />
                              <span>{tTxt.arrival} {item.arrivalDate}</span>
                            </span>
                            <span className="font-bold">{selectedMarket?.name}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Section 2: Today's Live Rates in Other Nearest APMCs */}
                {crossMarketData.nearbyLiveMatches.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#246A3E] flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>{tTxt.nearbyLiveSection}</span>
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {crossMarketData.nearbyLiveMatches.map((item, idx) => {
                        const min = item.minPrice || 0;
                        const max = item.maxPrice || 0;
                        const modal = item.modalPrice || 0;
                        return (
                          <div
                            key={`${item.marketId}-${item.commodity}-${idx}`}
                            className="bg-white border border-[#D5E4D8] p-4 sm:p-5 rounded-2xl shadow-soft-xs flex flex-col justify-between"
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2 mb-2 pb-2 border-b border-[#F0EBE0]">
                                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#1E3F2D] truncate">
                                  <Building2 className="w-3.5 h-3.5 text-[#246A3E] flex-shrink-0" />
                                  <span className="truncate">{item.marketName}</span>
                                </span>
                                {item.distanceKm !== undefined && item.distanceKm !== null && (
                                  <span className="text-[10px] font-bold bg-[#EEF4EF] text-[#246A3E] px-2 py-0.5 rounded-md border border-[#CDE0D2] flex-shrink-0">
                                    ~{item.distanceKm} km
                                  </span>
                                )}
                              </div>

                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <h4 className="text-base font-bold text-[#1E3F2D] truncate">
                                    {item.commodity}
                                  </h4>
                                  <div className="text-[11px] text-[#7A887E] mt-0.5">
                                    {tTxt.variety} <strong className="text-[#46574B]">{item.variety}</strong>
                                  </div>
                                </div>
                                <span className="text-[10px] font-bold text-[#246A3E] bg-[#EEF4EF] px-2 py-0.5 rounded-md border border-[#D5E4D8] flex-shrink-0">
                                  {tTxt.liveBhav}
                                </span>
                              </div>

                              <div className="mt-3 pt-3 border-t border-[#F0EBE0] flex items-baseline justify-between gap-2">
                                <div>
                                  <span className="text-[10px] font-bold text-[#7A887E] uppercase block">
                                    {tTxt.modalPrice}
                                  </span>
                                  <div className="text-xl sm:text-2xl font-black text-[#1A261D] mt-0.5">
                                    ₹{modal.toLocaleString("en-IN")}{" "}
                                    <span className="text-xs font-semibold text-[#7A887E]">{tTxt.perQuintal}</span>
                                  </div>
                                </div>
                                {item.pricePer20kg && (
                                  <span className="text-xs font-bold text-[#246A3E] bg-[#EEF4EF] px-2 py-1 rounded-lg border border-[#D5E4D8]">
                                    {item.pricePer20kg}
                                  </span>
                                )}
                              </div>

                              <div className="mt-3 bg-[#F8F5EE] p-2 rounded-xl border border-[#ECE5D8] flex items-center justify-between text-[11px] text-[#5C6B5F] font-semibold">
                                <span>{tTxt.min} <strong className="text-[#1A261D]">₹{min.toLocaleString("en-IN")}</strong></span>
                                <span>{tTxt.max} <strong className="text-[#1A261D]">₹{max.toLocaleString("en-IN")}</strong></span>
                              </div>
                            </div>

                            <div className="mt-3 pt-2.5 border-t border-[#F0EBE0] flex items-center justify-between gap-2 text-[10px]">
                              <span className="flex items-center gap-1 text-[#7A887E]">
                                <Calendar className="w-3 h-3" />
                                <span>{item.arrivalDate}</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => selectMarketById(item.marketId)}
                                className="px-2.5 py-1 rounded-lg bg-[#1E3F2D] hover:bg-[#163324] text-white font-bold transition-colors"
                              >
                                {tTxt.switchToApmc}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-10 sm:py-12 space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-[#EEF4EF] text-[#246A3E] flex items-center justify-center mx-auto">
                  <Search className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-[#1A261D]">{tTxt.noCommodities}</h4>
                <p className="text-xs text-[#7A887E] max-w-sm mx-auto px-4">
                  {tTxt.noMatchDesc}
                </p>
                <button
                  onClick={() => {
                    setSearchCrop("");
                    setActiveCategory("All");
                  }}
                  className="px-4 py-2 bg-[#1E3F2D] text-white rounded-xl text-xs font-bold hover:bg-[#163324] transition-colors"
                >
                  {tTxt.showAll}
                </button>
              </div>
            )
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
              {filteredCommodities.map((item, idx) => {
                const min = item.minPrice || 0;
                const max = item.maxPrice || 0;
                const modal = item.modalPrice || 0;
                const spread = max > min ? max - min : 1;
                const percentPos = max > min ? Math.min(100, Math.max(0, ((modal - min) / spread) * 100)) : 50;

                return (
                  <motion.div
                    key={`${item.commodity}-${idx}`}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, delay: idx * 0.02 }}
                    className="bg-white hover:bg-[#FDFBF7] border border-[#E4DFD3] hover:border-[#CBD6CD] p-4 sm:p-5 rounded-2xl shadow-soft-xs hover:shadow-soft-sm transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-base font-bold text-[#1E3F2D] tracking-tight leading-snug truncate">
                            {item.commodity}
                          </h3>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] text-[#7A887E]">
                            <span>{tTxt.variety} <strong className="text-[#46574B]">{item.variety}</strong></span>
                            <span>•</span>
                            <span>{tTxt.grade} <strong className="text-[#46574B]">{item.grade}</strong></span>
                          </div>
                        </div>

                        <span className="text-[10px] font-bold text-[#246A3E] bg-[#EEF4EF] px-2 py-0.5 rounded-md border border-[#D5E4D8] flex-shrink-0">
                          {tTxt.liveBhav}
                        </span>
                      </div>

                      <div className="mt-3 sm:mt-4 pt-3 border-t border-[#F0EBE0] flex items-baseline justify-between gap-2">
                        <div>
                          <span className="text-[9px] sm:text-[10px] font-bold text-[#7A887E] uppercase tracking-wider block">
                            {tTxt.modalPrice}
                          </span>
                          <div className="text-xl sm:text-2xl font-black text-[#1A261D] tracking-tight mt-0.5">
                            ₹{modal.toLocaleString("en-IN")}{" "}
                            <span className="text-xs font-semibold text-[#7A887E]">{tTxt.perQuintal}</span>
                          </div>
                        </div>

                        {item.pricePer20kg && (
                          <div className="text-right flex-shrink-0">
                            <span className="text-[9px] font-bold text-[#7A887E] uppercase tracking-wider block">
                              {tTxt.man20kg}
                            </span>
                            <span className="text-xs font-bold text-[#246A3E] bg-[#EEF4EF] px-2 py-0.5 sm:py-1 rounded-lg border border-[#D5E4D8] inline-block mt-0.5">
                              {item.pricePer20kg}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="mt-3 sm:mt-4 bg-[#F8F5EE] p-2 sm:p-2.5 rounded-xl border border-[#ECE5D8]">
                        <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-[#5C6B5F] font-semibold mb-1.5">
                          <span>{tTxt.min} <strong className="text-[#1A261D]">₹{min.toLocaleString("en-IN")}</strong></span>
                          <span>{tTxt.max} <strong className="text-[#1A261D]">₹{max.toLocaleString("en-IN")}</strong></span>
                        </div>

                        <div className="relative w-full h-2 bg-[#E2DBD0] rounded-full overflow-hidden">
                          <div
                            className="absolute top-0 bottom-0 left-0 bg-gradient-to-r from-[#75B98A] to-[#246A3E] rounded-full"
                            style={{ width: `${percentPos}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 sm:mt-4 pt-2.5 sm:pt-3 border-t border-[#F0EBE0] flex items-center justify-between text-[10px] text-[#7A887E]">
                      <span className="flex items-center gap-1 font-medium truncate">
                        <Calendar className="w-3 h-3 text-[#7A887E] flex-shrink-0" />
                        <span>{tTxt.arrival} {item.arrivalDate}</span>
                      </span>

                      <span className="flex items-center gap-1 text-[#246A3E] font-bold flex-shrink-0">
                        <ShieldCheck className="w-3 h-3 text-[#246A3E]" />
                        <span>{tTxt.agmarknet}</span>
                      </span>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>

        {/* 5. FOOTER INFO */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 bg-[#F4EFE6] border-t border-[#E4DFD3] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#5C6B5F]">
          <div className="flex items-center gap-2 text-center sm:text-left">
            <ShieldCheck className="w-4 h-4 text-[#246A3E] flex-shrink-0 hidden xs:inline" />
            <span>
              {tTxt.footerNotice}
            </span>
          </div>

          <button
            onClick={() => setIsSelectorOpen(true)}
            className="font-bold text-[#1E3F2D] hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <span>{tTxt.browseOther}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
