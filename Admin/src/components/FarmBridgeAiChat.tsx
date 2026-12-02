import React, { useState, useRef, useEffect, useCallback } from 'react';
import axios from 'axios';
import {
  Bot,
  X,
  Send,
  Sparkles,
  Trash2,
  MapPin,
  Loader2,
  Camera,
  Maximize2,
  Minimize2,
  GripHorizontal,
} from 'lucide-react';
import { useLocationContext } from '../contexts/LocationContext';
import { useTranslation, Language } from '../hooks/useTranslation';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  imagePreview?: string;
  timestamp: string;
}

const UI_STRINGS: Record<
  Language,
  {
    welcome: string;
    quickPrompts: string[];
    buyerQuickPrompts: string[];
    placeholder: string;
    thinking: string;
    photoReady: string;
    photoDefaultPrompt: string;
    photoSizeError: string;
    serverError: string;
    liveSynced: string;
    uploadPhotoTitle: string;
    clearChatTitle: string;
    closeTitle: string;
    expandTitle: string;
    restoreTitle: string;
    botTag: string;
  }
> = {
  en: {
    welcome:
      'Hello! I am **FarmBridge AI (KrushiMitra)** — your personal agricultural assistant! 🌾\n• Upload a **leaf or crop photo** for instant disease diagnosis.\n• Ask me about today\'s **APMC mandi prices**, **5-day weather advice**, or **buying, selling & negotiation**.',
    quickPrompts: [
      'Check my crop stock & orders',
      'Show my sales analytics summary',
      "What are today's APMC prices?",
      'Give me 5-day weather farming advice',
    ],
    buyerQuickPrompts: [
      'Show available crops & stock',
      'Check my orders & negotiation status',
      "What are today's APMC prices?",
      'How do I negotiate fair crop prices?',
    ],
    placeholder: 'Ask in English, Hindi, or Gujarati...',
    thinking: 'KrushiMitra is thinking...',
    photoReady: 'Crop photo ready to analyze',
    photoDefaultPrompt:
      'Please examine this crop photo and share diagnosis and remedies.',
    photoSizeError: 'Please upload a photo smaller than 5MB.',
    serverError:
      '• Unable to connect right now. Please try again in a moment.',
    liveSynced: 'Live Market & Weather Synced',
    uploadPhotoTitle: 'Upload Crop Photo for Disease Check',
    clearChatTitle: 'Clear Chat',
    closeTitle: 'Close',
    expandTitle: 'Expand Size',
    restoreTitle: 'Default Size',
    botTag: 'KrushiMitra',
  },
  hi: {
    welcome:
      'नमस्ते! मैं **FarmBridge AI (KrushiMitra)** हूँ — आपका व्यक्तिगत कृषि सहायक! 🌾\n• फसल के रोग की जांच के लिए **पत्ते या फसल की फोटो** अपलोड करें।\n• आज के **APMC मंडी भाव**, **5 दिन के मौसम की सलाह**, और **खरीद-बिक्री / भावताल** के बारे में कुछ भी पूछें।',
    quickPrompts: [
      'मेरा फसल स्टॉक और ऑर्डर दिखाएं',
      'मेरी सेल्स एनालिटिक्स समरी बताएं',
      'आज के APMC भाव क्या हैं?',
      'अगले 5 दिनों के मौसम के अनुसार सलाह दें',
    ],
    buyerQuickPrompts: [
      'उपलब्ध फसलें और स्टॉक दिखाएं',
      'मेरे ऑर्डर और भावताल का स्टेटस बताएं',
      'आज के APMC भाव क्या हैं?',
      'सही दाम पर भावताल कैसे करें?',
    ],
    placeholder: 'हिंदी, गुजराती या अंग्रेजी में पूछें...',
    thinking: 'कृषिमित्र सोच रहा है...',
    photoReady: 'फसल की फोटो जांच के लिए तैयार है',
    photoDefaultPrompt: 'कृपया इस फसल की फोटो देखकर रोग और उपाय बताएं।',
    photoSizeError: 'कृपया 5MB से कम साइज की फोटो अपलोड करें।',
    serverError:
      '• अभी कनेक्ट करने में समस्या आ रही है। कृपया थोड़ी देर बाद फिर प्रयास करें।',
    liveSynced: 'लाइव मंडी और मौसम जुड़ा हुआ है',
    uploadPhotoTitle: 'रोग जांच के लिए फसल की फोटो अपलोड करें',
    clearChatTitle: 'चैट साफ करें',
    closeTitle: 'बंद करें',
    expandTitle: 'बड़ा करें',
    restoreTitle: 'सामान्य आकार',
    botTag: 'कृषिमित्र',
  },
  gu: {
    welcome:
      'નમસ્તે! હું **FarmBridge AI (KrushiMitra)** છું — તમારો કૃષિ સહાયક! 🌾\n• પાકના રોગની તપાસ માટે **પાન કે પાકનો ફોટો** અપલોડ કરો.\n• આજના **APMC ભાવ**, **૫ દિવસનું હવામાન**, અને **ખરીદ-વેચાણ / ભાવતાલ** વિશે કંઈ પણ પૂછો.',
    quickPrompts: [
      'મારો પાક સ્ટોક અને ઓર્ડર બતાવો',
      'મારી સેલ્સ એનાલિટિક્સ વિગત આપો',
      'આજના APMC ભાવ શું છે?',
      'આવતા 5 દિવસના હવામાન મુજબ સલાહ આપો',
    ],
    buyerQuickPrompts: [
      'ઉપલબ્ધ પાક અને સ્ટોક બતાવો',
      'મારા ઓર્ડર અને ભાવતાલનું સ્ટેટસ બતાવો',
      'આજના APMC ભાવ શું છે?',
      'યોગ્ય ભાવે ભાવતાલ કેવી રીતે કરવો?',
    ],
    placeholder: 'ગુજરાતી, હિન્દી કે અંગ્રેજીમાં પૂછો...',
    thinking: 'કૃષિમિત્ર વિચારી રહ્યો છે...',
    photoReady: 'પાકનો ફોટો તપાસ માટે તૈયાર છે',
    photoDefaultPrompt: 'આ પાકનો ફોટો તપાસીને રોગ અને ઉપાય જણાવો.',
    photoSizeError: 'કૃપા કરીને 5MB થી નાનો ફોટો અપલોડ કરો.',
    serverError:
      '• હાલ કનેક્ટ થવામાં સમસ્યા આવી છે. કૃપા કરીને થોડી વાર પછી ફરી પ્રયાસ કરો.',
    liveSynced: 'લાઈવ માર્કેટ અને હવામાન જોડાયેલ છે',
    uploadPhotoTitle: 'રોગની તપાસ માટે પાકનો ફોટો અપલોડ કરો',
    clearChatTitle: 'ચેટ સાફ કરો',
    closeTitle: 'બંદ કરો',
    expandTitle: 'મોટું કરો',
    restoreTitle: 'સામાન્ય સાઈઝ',
    botTag: 'કૃષિમિત્ર',
  },
};

function renderFormattedText(text: string) {
  return text.split('\n').map((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={idx} className="h-1.5" />;

    const parts = trimmed.split(/(\*\*.*?\*\*)/g).map((part, pIdx) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <strong key={pIdx} className="font-bold text-[#143322]">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return <span key={pIdx}>{part}</span>;
    });

    const isBullet =
      trimmed.startsWith('•') ||
      trimmed.startsWith('- ') ||
      trimmed.startsWith('* ') ||
      /^\d+\./.test(trimmed);

    return (
      <div
        key={idx}
        className={`leading-relaxed ${isBullet ? 'pl-1.5 my-0.5' : 'my-0.5'}`}
      >
        {parts}
      </div>
    );
  });
}

export const openFarmBridgeAi = () => {
  window.dispatchEvent(new CustomEvent('open-farmbridge-ai'));
};

const MIN_WIDTH = 320;
const MIN_HEIGHT = 400;
const DEFAULT_WIDTH = 420;
const DEFAULT_HEIGHT = 600;

export const FarmBridgeAiChat: React.FC = () => {
  const { locationConfig } = useLocationContext();
  const { language } = useTranslation();
  const ui = UI_STRINGS[language] || UI_STRINGS.en;
  const userRole = (localStorage.getItem('role') || 'farmer').toLowerCase();
  const activePrompts = userRole === 'buyer' ? ui.buyerQuickPrompts : ui.quickPrompts;

  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [selectedImage, setSelectedImage] = useState<{
    dataUrl: string;
    mimeType: string;
    name: string;
  } | null>(null);
  const [contextBadge, setContextBadge] = useState<{
    apmc?: string | null;
    city?: string;
  }>({});

  // Position & Size state for dragging & resizing
  const getInitialGeometry = useCallback(() => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const w = Math.min(DEFAULT_WIDTH, vw - 24);
    const h = Math.min(DEFAULT_HEIGHT, vh - 24);
    return {
      x: Math.max(12, vw - w - 16),
      y: Math.max(12, vh - h - 16),
      w,
      h,
    };
  }, []);

  const [box, setBox] = useState(getInitialGeometry);

  const dragRef = useRef<{
    type: 'move' | 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw' | null;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  }>({
    type: null,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
    origW: DEFAULT_WIDTH,
    origH: DEFAULT_HEIGHT,
  });

  const createWelcomeMessage = (lang: Language): ChatMessage => ({
    id: 'welcome',
    role: 'assistant',
    text: (UI_STRINGS[lang] || UI_STRINGS.en).welcome,
    timestamp: new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    }),
  });

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    createWelcomeMessage(language),
  ]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync welcome message language when user switches website language before chatting
  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id === 'welcome') {
        return [createWelcomeMessage(language)];
      }
      return prev;
    });
  }, [language]);

  useEffect(() => {
    const handleOpen = () => {
      setIsOpen(true);
      // Ensure box stays inside viewport when opened
      setBox((prev) => {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const w = Math.min(prev.w, vw - 16);
        const h = Math.min(prev.h, vh - 16);
        const x = Math.min(Math.max(8, prev.x), Math.max(8, vw - w - 8));
        const y = Math.min(Math.max(8, prev.y), Math.max(8, vh - h - 8));
        return { x, y, w, h };
      });
    };
    window.addEventListener('open-farmbridge-ai', handleOpen);
    return () => window.removeEventListener('open-farmbridge-ai', handleOpen);
  }, []);

  // Clamp box on browser window resize
  useEffect(() => {
    const handleResize = () => {
      setBox((prev) => {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const w = Math.min(prev.w, vw - 16);
        const h = Math.min(prev.h, vh - 16);
        const x = Math.min(Math.max(8, prev.x), Math.max(8, vw - w - 8));
        const y = Math.min(Math.max(8, prev.y), Math.max(8, vh - h - 8));
        return { x, y, w, h };
      });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Global mouse/touch drag & resize listeners
  useEffect(() => {
    const handlePointerMove = (clientX: number, clientY: number) => {
      const d = dragRef.current;
      if (!d.type) return;

      const dx = clientX - d.startX;
      const dy = clientY - d.startY;
      const vw = window.innerWidth;
      const vh = window.innerHeight;

      if (d.type === 'move') {
        const nextX = Math.min(Math.max(8, d.origX + dx), Math.max(8, vw - d.origW - 8));
        const nextY = Math.min(Math.max(8, d.origY + dy), Math.max(8, vh - d.origH - 8));
        setBox((prev) => ({ ...prev, x: nextX, y: nextY }));
        return;
      }

      let newX = d.origX;
      let newY = d.origY;
      let newW = d.origW;
      let newH = d.origH;

      const maxW = vw - 16;
      const maxH = vh - 16;

      if (d.type.includes('e')) {
        newW = Math.min(Math.max(MIN_WIDTH, d.origW + dx), vw - d.origX - 8);
      }
      if (d.type.includes('s')) {
        newH = Math.min(Math.max(MIN_HEIGHT, d.origH + dy), vh - d.origY - 8);
      }
      if (d.type.includes('w')) {
        const proposedW = d.origW - dx;
        const clampedW = Math.min(Math.max(MIN_WIDTH, proposedW), Math.min(maxW, d.origX + d.origW - 8));
        newX = d.origX + (d.origW - clampedW);
        newW = clampedW;
      }
      if (d.type.includes('n')) {
        const proposedH = d.origH - dy;
        const clampedH = Math.min(Math.max(MIN_HEIGHT, proposedH), Math.min(maxH, d.origY + d.origH - 8));
        newY = d.origY + (d.origH - clampedH);
        newH = clampedH;
      }

      setBox({ x: newX, y: newY, w: newW, h: newH });
      setIsExpanded(false);
    };

    const onMouseMove = (e: MouseEvent) => handlePointerMove(e.clientX, e.clientY);
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches[0] && dragRef.current.type) {
        handlePointerMove(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    const stopDrag = () => {
      dragRef.current.type = null;
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', stopDrag);
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', stopDrag);

    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', stopDrag);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', stopDrag);
    };
  }, []);

  const startInteraction = (
    type: 'move' | 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw',
    clientX: number,
    clientY: number
  ) => {
    dragRef.current = {
      type,
      startX: clientX,
      startY: clientY,
      origX: box.x,
      origY: box.y,
      origW: box.w,
      origH: box.h,
    };
  };

  const toggleExpand = () => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (!isExpanded) {
      const targetW = Math.min(700, vw - 32);
      const targetH = Math.min(760, vh - 32);
      setBox({
        x: Math.max(16, Math.round((vw - targetW) / 2)),
        y: Math.max(16, Math.round((vh - targetH) / 2)),
        w: targetW,
        h: targetH,
      });
      setIsExpanded(true);
    } else {
      setBox(getInitialGeometry());
      setIsExpanded(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, isLoading]);

  useEffect(() => {
    if (!isOpen) return;
    const token = localStorage.getItem('token');
    axios
      .get('http://localhost:5000/api/ai/context', {
        params: {
          lat: locationConfig.lat || 22.3039,
          lng: locationConfig.lng || 70.8022,
          city: locationConfig.district || locationConfig.state || 'Gujarat',
        },
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      .then((res) => {
        if (res.data?.context) {
          setContextBadge({
            apmc: res.data.context.nearestApmc?.name,
            city: res.data.context.user?.city,
          });
        }
      })
      .catch(() => {});
  }, [
    isOpen,
    locationConfig.lat,
    locationConfig.lng,
    locationConfig.district,
    locationConfig.state,
  ]);

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      alert(ui.photoSizeError);
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      setSelectedImage({
        dataUrl: reader.result as string,
        mimeType: file.type || 'image/jpeg',
        name: file.name,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSend = async (overrideText?: string) => {
    const textToSend = (overrideText ?? input).trim();
    if (!textToSend && !selectedImage) return;
    if (isLoading) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      text: textToSend || ui.photoDefaultPrompt,
      imagePreview: selectedImage?.dataUrl,
      timestamp: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    const currentHistory = messages
      .filter((m) => m.id !== 'welcome')
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    const imgPayload = selectedImage;
    setSelectedImage(null);
    setIsLoading(true);

    try {
      const token = localStorage.getItem('token');
      const res = await axios.post(
        'http://localhost:5000/api/ai/chat',
        {
          message: userMsg.text,
          history: currentHistory,
          language,
          imageBase64: imgPayload?.dataUrl || null,
          imageMimeType: imgPayload?.mimeType || null,
          location: {
            lat: locationConfig.lat || 22.3039,
            lng: locationConfig.lng || 70.8022,
            city: locationConfig.district || locationConfig.state || 'Gujarat',
            marketId: locationConfig.marketId || null,
          },
        },
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }
      );

      const replyText = res.data?.reply || ui.serverError;

      if (res.data?.contextSummary) {
        setContextBadge(res.data.contextSummary);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          text: replyText,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          text: ui.serverError,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setMessages([createWelcomeMessage(language)]);
    setSelectedImage(null);
    setInput('');
  };

  return (
    <>
      {/* Draggable & Resizable Chat Drawer */}
      {isOpen && (
        <div
          style={{
            left: `${box.x}px`,
            top: `${box.y}px`,
            width: `${box.w}px`,
            height: `${box.h}px`,
          }}
          className="fixed z-[60] bg-[#FBF9F5] rounded-3xl shadow-2xl border border-[#DFD9CC] flex flex-col overflow-hidden"
        >
          {/* Edge & Corner Resize Handles */}
          <div
            onMouseDown={(e) => {
              e.preventDefault();
              startInteraction('n', e.clientX, e.clientY);
            }}
            className="absolute top-0 left-3 right-3 h-1.5 cursor-ns-resize z-20"
          />
          <div
            onMouseDown={(e) => {
              e.preventDefault();
              startInteraction('s', e.clientX, e.clientY);
            }}
            className="absolute bottom-0 left-3 right-3 h-1.5 cursor-ns-resize z-20"
          />
          <div
            onMouseDown={(e) => {
              e.preventDefault();
              startInteraction('w', e.clientX, e.clientY);
            }}
            className="absolute left-0 top-3 bottom-3 w-1.5 cursor-ew-resize z-20"
          />
          <div
            onMouseDown={(e) => {
              e.preventDefault();
              startInteraction('e', e.clientX, e.clientY);
            }}
            className="absolute right-0 top-3 bottom-3 w-1.5 cursor-ew-resize z-20"
          />
          <div
            onMouseDown={(e) => {
              e.preventDefault();
              startInteraction('nw', e.clientX, e.clientY);
            }}
            className="absolute top-0 left-0 w-3.5 h-3.5 cursor-nwse-resize z-30"
          />
          <div
            onMouseDown={(e) => {
              e.preventDefault();
              startInteraction('ne', e.clientX, e.clientY);
            }}
            className="absolute top-0 right-0 w-3.5 h-3.5 cursor-nesw-resize z-30"
          />
          <div
            onMouseDown={(e) => {
              e.preventDefault();
              startInteraction('sw', e.clientX, e.clientY);
            }}
            className="absolute bottom-0 left-0 w-3.5 h-3.5 cursor-nesw-resize z-30"
          />
          <div
            onMouseDown={(e) => {
              e.preventDefault();
              startInteraction('se', e.clientX, e.clientY);
            }}
            className="absolute bottom-0 right-0 w-3.5 h-3.5 cursor-nwse-resize z-30"
          />

          {/* Draggable Header */}
          <div
            onMouseDown={(e) => {
              e.preventDefault();
              startInteraction('move', e.clientX, e.clientY);
            }}
            onTouchStart={(e) => {
              if (e.touches[0]) {
                startInteraction('move', e.touches[0].clientX, e.touches[0].clientY);
              }
            }}
            className="bg-[#1E3F2D] text-[#FAF8F3] px-4 py-3 flex items-center justify-between border-b border-[#2E6845] cursor-grab active:cursor-grabbing select-none shrink-0"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-2xl bg-[#2E6845] flex items-center justify-center border border-emerald-400/30 shadow-inner shrink-0">
                <Bot className="w-5 h-5 text-emerald-200" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-sm font-extrabold tracking-tight truncate">
                    FarmBridge AI
                  </h3>
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 shrink-0">
                    <Sparkles className="w-2.5 h-2.5" />
                    {ui.botTag}
                  </span>
                </div>
                <div className="flex items-center gap-1 text-[10px] text-emerald-100/80 mt-0.5">
                  <MapPin className="w-2.5 h-2.5 shrink-0" />
                  <span className="truncate">
                    {contextBadge.apmc ||
                      locationConfig.marketName ||
                      contextBadge.city ||
                      ui.liveSynced}
                  </span>
                </div>
              </div>
            </div>

            <div
              className="flex items-center gap-1 shrink-0"
              onMouseDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
            >
              <span
                title="Drag header to move"
                className="p-1 text-emerald-200/50 hidden sm:inline-flex"
              >
                <GripHorizontal className="w-3.5 h-3.5" />
              </span>
              <button
                type="button"
                onClick={toggleExpand}
                title={isExpanded ? ui.restoreTitle : ui.expandTitle}
                className="p-1.5 rounded-xl text-emerald-100/80 hover:text-white hover:bg-white/10 transition-colors"
              >
                {isExpanded ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={handleReset}
                title={ui.clearChatTitle}
                className="p-1.5 rounded-xl text-emerald-100/80 hover:text-white hover:bg-white/10 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title={ui.closeTitle}
                className="p-1.5 rounded-xl text-emerald-100/80 hover:text-white hover:bg-white/10 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F7F4EC]">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === 'user' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs shadow-sm ${
                    msg.role === 'user'
                      ? 'bg-[#1E3F2D] text-[#FAF8F3] rounded-br-sm'
                      : 'bg-white text-[#1E2E24] border border-[#E6E0D4] rounded-bl-sm'
                  }`}
                >
                  {msg.imagePreview && (
                    <img
                      src={msg.imagePreview}
                      alt="Uploaded crop"
                      className="w-full max-h-44 object-cover rounded-xl mb-2 border border-white/20"
                    />
                  )}
                  {msg.role === 'assistant' ? (
                    <div className="space-y-0.5">
                      {renderFormattedText(msg.text)}
                    </div>
                  ) : (
                    <p className="leading-relaxed whitespace-pre-wrap">
                      {msg.text}
                    </p>
                  )}
                </div>
                <span className="text-[9px] text-[#7A887F] mt-1 px-1">
                  {msg.timestamp}
                </span>
              </div>
            ))}

            {isLoading && (
              <div className="flex items-start">
                <div className="bg-white border border-[#E6E0D4] rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-xs text-[#3C5647] flex items-center gap-2 shadow-sm">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                  <span>{ui.thinking}</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick Prompt Chips (Always visible) */}
          <div className="px-3 py-2 bg-[#F7F4EC] border-t border-[#EAE4D8] flex gap-1.5 overflow-x-auto no-scrollbar shrink-0">
            {activePrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={isLoading}
                onClick={() => handleSend(prompt)}
                className="shrink-0 text-[10px] font-semibold px-2.5 py-1.5 rounded-full bg-white hover:bg-emerald-50 disabled:opacity-50 text-[#1E3F2D] border border-[#D8D1C2] transition-colors"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Selected Image Preview */}
          {selectedImage && (
            <div className="px-3 py-2 bg-[#EFECE3] border-t border-[#DFD9CC] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <img
                  src={selectedImage.dataUrl}
                  alt="Preview"
                  className="w-10 h-10 rounded-lg object-cover border border-[#C9C1B0]"
                />
                <div className="text-[11px]">
                  <p className="font-bold text-[#1E3F2D] truncate max-w-[210px]">
                    {selectedImage.name}
                  </p>
                  <p className="text-[#55695E]">{ui.photoReady}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedImage(null)}
                className="p-1 rounded-full hover:bg-black/10 text-gray-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-3 bg-white border-t border-[#E6E0D4] flex items-center gap-2 shrink-0"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageSelect}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title={ui.uploadPhotoTitle}
              className="p-2.5 rounded-xl bg-[#F2EDE2] hover:bg-[#E5DEC9] text-[#1E3F2D] transition-colors shrink-0"
            >
              <Camera className="w-4 h-4" />
            </button>

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={ui.placeholder}
              className="flex-1 bg-[#F7F4EC] border border-[#E2DDD0] rounded-xl px-3 py-2 text-xs text-[#1A261D] placeholder:text-[#7E8C83] focus:outline-none focus:border-[#2E6845] min-w-0"
            />

            <button
              type="submit"
              disabled={isLoading || (!input.trim() && !selectedImage)}
              className="p-2.5 rounded-xl bg-[#1E3F2D] hover:bg-[#163324] disabled:opacity-40 text-white transition-colors shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
