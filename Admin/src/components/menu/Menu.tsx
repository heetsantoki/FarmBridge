import React from 'react';
import { getMenu } from './data';
import MenuItem from './MenuItem';
import { Bot } from 'lucide-react';
import { openFarmBridgeAi } from '../FarmBridgeAiChat';
import { useTranslation, Language } from '../../hooks/useTranslation';

const CARD_COPY: Record<
  Language,
  { title: string; badge: string; desc: string; cta: string }
> = {
  en: {
    title: 'FarmBridge AI',
    badge: 'Active',
    desc: 'Ask KrushiMitra about crop diseases (with photo), APMC rates & 5-day weather advice.',
    cta: 'Chat with AI',
  },
  hi: {
    title: 'FarmBridge AI',
    badge: 'सक्रिय',
    desc: 'फसल रोग (फोटो के साथ), APMC भाव और 5 दिन के मौसम की सलाह के लिए कृषिमित्र से पूछें।',
    cta: 'AI से बात करें',
  },
  gu: {
    title: 'FarmBridge AI',
    badge: 'સક્રિય',
    desc: 'પાકના રોગ (ફોટો સાથે), APMC ભાવ અને ૫ દિવસના હવામાનની સલાહ માટે કૃષિમિત્રને પૂછો.',
    cta: 'AI સાથે વાત કરો',
  },
};

const Menu = () => {
  const { language } = useTranslation();
  const card = CARD_COPY[language] || CARD_COPY.en;
  const role = localStorage.getItem('role') || 'farmer';

  const translatedMenu = getMenu();

  const filteredMenu = translatedMenu.map((item) => ({
    ...item,
    listItems: item.listItems.filter((listItem) => listItem.role === role),
  }));

  return (
    <div className="w-full flex flex-col justify-between h-full space-y-6">
      <div className="w-full flex flex-col gap-4">
        {filteredMenu.map((item, index) => (
          <MenuItem
            key={index}
            catalog={item.catalog}
            listItems={item.listItems}
          />
        ))}
      </div>

      {/* Active FarmBridge AI (KrushiMitra) Sidebar Card */}
      <div className="mt-auto p-4 rounded-2xl bg-[#F2EDE2] border border-[#E3DDD1] shadow-soft-xs">
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-1.5 text-[#1E3F2D] font-bold text-xs">
            <Bot className="w-4 h-4 text-[#2E6845]" />
            <span>{card.title}</span>
          </div>
          <span className="inline-flex items-center gap-1 text-[9px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full border border-emerald-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            {card.badge}
          </span>
        </div>

        <p className="text-[11px] text-[#55695E] leading-relaxed mb-3">
          {card.desc}
        </p>

        <button
          type="button"
          onClick={openFarmBridgeAi}
          className="inline-flex items-center justify-center gap-1.5 w-full py-2 bg-[#1E3F2D] hover:bg-[#163324] text-[#FAF8F3] rounded-xl text-xs font-bold shadow-soft-xs transition-all hover:scale-[1.02] active:scale-95"
        >
          <Bot className="w-3.5 h-3.5" />
          {card.cta}
        </button>
      </div>
    </div>
  );
};

export default Menu;
