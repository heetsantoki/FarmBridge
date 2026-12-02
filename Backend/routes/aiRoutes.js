const express = require('express');
const router = express.Router();
const https = require('https');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
const Negotiation = require('../models/Negotiation');
const {
  getNearestApmcWithPrices,
  getApmcByDistrictOrId,
  searchCropAcrossMarkets,
} = require('../services/mandiService');

// Detect common crop names in English, Hindi, Gujarati, or Romanized terms
const CROP_DETECT_MAP = [
  { canonical: 'groundnut', keys: ['groundnut', 'peanut', 'magfali', 'mungfali', 'મગફળી', 'मूंगफली'] },
  { canonical: 'cotton', keys: ['cotton', 'kapas', 'કપાસ', 'कपास'] },
  { canonical: 'cumin', keys: ['cumin', 'cummin', 'jeera', 'jeeru', 'જીરું', 'जीरा'] },
  { canonical: 'wheat', keys: ['wheat', 'ghau', 'gehu', 'lokwan', 'ઘઉં', 'गेहूं'] },
  { canonical: 'onion', keys: ['onion', 'kanda', 'dungri', 'pyaz', 'ડુંગળી', 'કાંદા', 'प्याज'] },
  { canonical: 'garlic', keys: ['garlic', 'lasan', 'lahsun', 'લસણ', 'लहसुन'] },
  { canonical: 'coriander', keys: ['coriander', 'dhaniya', 'dhanya', 'kothmir', 'ધાણા', 'धनिया'] },
  { canonical: 'chilli', keys: ['chilli', 'chili', 'marcha', 'mirch', 'મરચા', 'મિર્ચ', 'मिर्च'] },
  { canonical: 'sesamum', keys: ['sesamum', 'sesame', 'til', 'tal', 'તલ', 'तिल'] },
  { canonical: 'castor', keys: ['castor', 'divela', 'arandi', 'દિવેલા', 'अरंडी'] },
  { canonical: 'soybean', keys: ['soybean', 'soya', 'સોયાબીન', 'सोयाबीन'] },
  { canonical: 'mustard', keys: ['mustard', 'rai', 'sarson', 'રાઈ', 'સરસવ', 'सरसों'] },
  { canonical: 'chana', keys: ['chana', 'chickpea', 'gram', 'ચણા', 'चना'] },
  { canonical: 'moong', keys: ['moong', 'mung', 'મગ', 'मूंग'] },
  { canonical: 'urad', keys: ['urad', 'adid', 'black gram', 'અડદ', 'उड़द'] },
  { canonical: 'turmeric', keys: ['turmeric', 'haldi', 'hardar', 'હળદર', 'हल्दी'] },
  { canonical: 'fennel', keys: ['fennel', 'saunf', 'variyali', 'વરિયાળી', 'सौंफ'] },
  { canonical: 'potato', keys: ['potato', 'bataka', 'aloo', 'બટાકા', 'आलू'] },
  { canonical: 'tomato', keys: ['tomato', 'tameta', 'tamatar', 'ટમેટા', 'टमाटर'] },
  { canonical: 'mango', keys: ['mango', 'keri', 'aam', 'કેરી', 'आम'] },
  { canonical: 'paddy', keys: ['paddy', 'rice', 'chokha', 'dhan', 'ડાંગર', 'ચોખા', 'धान', 'चावल'] },
  { canonical: 'maize', keys: ['maize', 'makai', 'makka', 'મકાઈ', 'मक्का'] },
];

function detectMentionedCrop(message) {
  if (!message) return null;
  const lower = message.toLowerCase();
  for (const entry of CROP_DETECT_MAP) {
    if (entry.keys.some((k) => lower.includes(k))) {
      return entry.canonical;
    }
  }
  return null;
}

// Helper: POST JSON over IPv4 (avoids Node 20 IPv6 ECONNRESET on Windows)
function postJsonIPv4(urlStr, payload, timeoutMs = 25000) {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(urlStr);
    const body = JSON.stringify(payload);
    const req = https.request(
      {
        hostname: urlObj.hostname,
        path: urlObj.pathname + urlObj.search,
        method: 'POST',
        family: 4,
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
        },
        timeout: timeoutMs,
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => (raw += chunk));
        res.on('end', () => {
          resolve({ status: res.statusCode || 500, ok: res.statusCode >= 200 && res.statusCode < 300, text: raw });
        });
      }
    );
    req.on('timeout', () => {
      req.destroy(new Error('Request timed out'));
    });
    req.on('error', (err) => reject(err));
    req.write(body);
    req.end();
  });
}

// Quick helper to decode JWT without failing if unauthenticated
function extractUserFromHeader(req) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
    const token = authHeader.split(' ')[1];
    const secret = process.env.JWT_SECRET || 'farmbridge_jwt_secret_dev_key_2026';
    return jwt.verify(token, secret);
  } catch {
    return null;
  }
}

// Fetch 5-day weather summary quickly (with 3.5s timeout)
async function fetchWeatherSummary(lat, lng, city) {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FKolkata&forecast_days=5`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    const cur = data.current || {};
    const daily = data.daily || {};
    const days = (daily.time || []).map((d, i) => {
      const maxT = Math.round(daily.temperature_2m_max?.[i] ?? 32);
      const minT = Math.round(daily.temperature_2m_min?.[i] ?? 21);
      const rain = daily.precipitation_probability_max?.[i] ?? 0;
      return `${d}: ${minT}-${maxT}°C, Rain ${rain}%`;
    });
    return `Current (${city}): ${Math.round(cur.temperature_2m ?? 30)}°C, Humidity ${Math.round(cur.relative_humidity_2m ?? 45)}%, Wind ${Math.round(cur.wind_speed_10m ?? 12)} km/h | 5-Day Forecast: ${days.join(' | ')}`;
  } catch {
    return null;
  }
}

// Build live user, APMC, weather & crops context
async function buildLiveContext({ decodedUser, clientLocation, userMessage }) {
  const lat = parseFloat(clientLocation?.lat) || 22.3039;
  const lng = parseFloat(clientLocation?.lng) || 70.8022;
  const city = clientLocation?.city || 'Gujarat';
  const selectedMarketId = clientLocation?.marketId || null;

  let user = {
    name: decodedUser?.firstName || 'User',
    role: decodedUser?.userType || 'Farmer',
    city,
  };
  let userCrops = [];
  let roleInsights = null;

  if (mongoose.connection.readyState === 1 && decodedUser?.id) {
    try {
      const dbUser = await User.findById(decodedUser.id).select('firstName lastName userType state country').lean();
      if (dbUser) {
        user.name = `${dbUser.firstName || ''} ${dbUser.lastName || ''}`.trim() || user.name;
        user.role = dbUser.userType ? dbUser.userType.charAt(0).toUpperCase() + dbUser.userType.slice(1) : user.role;
        if (!clientLocation?.city && dbUser.state) {
          user.city = dbUser.state;
        }
      }

      const isFarmer = (dbUser?.userType || decodedUser?.userType || 'farmer').toLowerCase() === 'farmer';
      if (isFarmer) {
        const [myProducts, farmerOrders, farmerNegotiations] = await Promise.all([
          Product.find({ farmerId: decodedUser.id })
            .select('name priceRange unit minQuantity availableQuantity averageRating numReviews')
            .limit(12)
            .lean(),
          Order.find({ farmer: decodedUser.id })
            .select('productName quantity unit totalAmount status createdAt')
            .sort({ createdAt: -1 })
            .limit(30)
            .lean(),
          Negotiation.find({ farmer: decodedUser.id })
            .select('productName quantity unit proposedPrice counterPrice status')
            .sort({ createdAt: -1 })
            .limit(15)
            .lean(),
        ]);

        userCrops = myProducts.map((p) => {
          const stockText =
            p.availableQuantity === null || p.availableQuantity === undefined
              ? 'Stock: Unlimited/Not set'
              : p.availableQuantity <= 0
              ? 'OUT OF STOCK (0)'
              : `Remaining Stock: ${p.availableQuantity} ${p.unit || 'kg'}`;
          return `${p.name} (₹${p.priceRange?.min || 0}-${p.priceRange?.max || 0}/${p.unit || 'kg'}, MinOrder: ${p.minQuantity || 1}, ${stockText})`;
        });

        const totalRevenue = farmerOrders
          .filter((o) => o.status !== 'Cancelled' && o.status !== 'Rejected')
          .reduce((sum, o) => sum + (o.totalAmount || 0), 0);
        const pendingOrders = farmerOrders.filter((o) => o.status === 'Pending' || o.status === 'Confirmed').length;
        const deliveredOrders = farmerOrders.filter((o) => o.status === 'Delivered').length;
        const pendingBids = farmerNegotiations.filter((n) => n.status === 'Pending' || n.status === 'Countered');

        roleInsights = {
          role: 'Farmer',
          totalListings: myProducts.length,
          outOfStockCount: myProducts.filter((p) => p.availableQuantity !== null && p.availableQuantity !== undefined && p.availableQuantity <= 0).length,
          orderSummary: {
            totalOrders: farmerOrders.length,
            pendingOrConfirmed: pendingOrders,
            delivered: deliveredOrders,
            totalRevenueINR: totalRevenue,
            recentOrders: farmerOrders.slice(0, 5).map((o) => `${o.productName}: ${o.quantity} ${o.unit} (₹${o.totalAmount}, ${o.status})`),
          },
          negotiationSummary: {
            activeBidsCount: pendingBids.length,
            recentBids: pendingBids.slice(0, 4).map((n) => `${n.productName}: ₹${n.proposedPrice}/${n.unit} for ${n.quantity} ${n.unit} (${n.status})`),
          },
        };
      } else {
        const [marketProducts, buyerOrders, buyerNegotiations] = await Promise.all([
          Product.find({})
            .select('name priceRange unit minQuantity availableQuantity averageRating')
            .sort({ createdAt: -1 })
            .limit(10)
            .lean(),
          Order.find({ buyer: decodedUser.id })
            .select('productName quantity unit totalAmount status createdAt')
            .sort({ createdAt: -1 })
            .limit(20)
            .lean(),
          Negotiation.find({ buyer: decodedUser.id })
            .select('productName quantity unit proposedPrice finalAgreedPrice status')
            .sort({ createdAt: -1 })
            .limit(15)
            .lean(),
        ]);

        userCrops = marketProducts.map((p) => {
          const stockText =
            p.availableQuantity === null || p.availableQuantity === undefined
              ? 'Available'
              : p.availableQuantity <= 0
              ? 'OUT OF STOCK'
              : `${p.availableQuantity} ${p.unit || 'kg'} left`;
          return `${p.name} (₹${p.priceRange?.min || 0}/${p.unit || 'kg'}, ${stockText})`;
        });

        const totalSpent = buyerOrders
          .filter((o) => o.status !== 'Cancelled' && o.status !== 'Rejected')
          .reduce((sum, o) => sum + (o.totalAmount || 0), 0);

        roleInsights = {
          role: 'Buyer',
          orderSummary: {
            totalOrders: buyerOrders.length,
            delivered: buyerOrders.filter((o) => o.status === 'Delivered').length,
            totalSpentINR: totalSpent,
            recentOrders: buyerOrders.slice(0, 5).map((o) => `${o.productName}: ${o.quantity} ${o.unit} (₹${o.totalAmount}, ${o.status})`),
          },
          negotiationSummary: {
            acceptedReadyToOrder: buyerNegotiations.filter((n) => n.status === 'Accepted').length,
            pendingBids: buyerNegotiations.filter((n) => n.status === 'Pending' || n.status === 'Countered').length,
          },
        };
      }
    } catch (err) {
      console.warn('[AI Context] DB lookup warning:', err.message);
    }
  }

  const detectedCrop = detectMentionedCrop(userMessage);

  // Parallel fetch for Selected/Nearest APMC + 5-Day Weather + Cross-Market Crop Lookup (if crop mentioned)
  const [apmcResult, weatherSummary, cropLookup] = await Promise.all([
    Promise.race([
      selectedMarketId
        ? getApmcByDistrictOrId({ marketId: selectedMarketId, userLat: lat, userLng: lng })
        : getNearestApmcWithPrices(lat, lng),
      new Promise((resolve) => setTimeout(() => resolve(null), 4500)),
    ]).catch(() => null),
    fetchWeatherSummary(lat, lng, user.city),
    detectedCrop
      ? Promise.race([
          searchCropAcrossMarkets({
            query: detectedCrop,
            selectedMarketId,
            lat,
            lng,
          }),
          new Promise((resolve) => setTimeout(() => resolve(null), 4500)),
        ]).catch(() => null)
      : Promise.resolve(null),
  ]);

  const marketObj = apmcResult?.selectedMarket || apmcResult?.primaryMarket || apmcResult?.market || null;
  const nearestApmc = marketObj ? { id: marketObj.id, name: marketObj.name, district: marketObj.district } : null;
  const rawList = apmcResult?.commodities || apmcResult?.prices || [];
  const apmcRates = rawList.length
    ? rawList.slice(0, 12).map((r) => ({
        crop: r.commodity || r.rawCommodity || r.crop,
        minPrice: r.minPrice,
        maxPrice: r.maxPrice,
        modalPrice: r.modalPrice,
        unit: r.priceUnit || r.unit || 'Qtl',
        arrivalDate: r.arrivalDate,
      }))
    : null;

  // Check if detected crop is in today's selected APMC list
  let cropPriceAdvisory = null;
  if (detectedCrop && cropLookup) {
    const inSelectedToday = rawList.find((r) => {
      const hay = `${r.commodity || ''} ${r.rawCommodity || ''}`.toLowerCase();
      return hay.includes(detectedCrop);
    });
    cropPriceAdvisory = {
      crop: detectedCrop,
      inSelectedToday: inSelectedToday
        ? {
            crop: inSelectedToday.commodity,
            modalPrice: inSelectedToday.modalPrice,
            minPrice: inSelectedToday.minPrice,
            maxPrice: inSelectedToday.maxPrice,
            arrivalDate: inSelectedToday.arrivalDate,
            market: nearestApmc?.name,
          }
        : null,
      lastKnownInSelected: cropLookup.lastKnownInSelected || null,
      nearbyLiveMatches: (cropLookup.nearbyLiveMatches || []).slice(0, 4).map((m) => ({
        marketName: m.marketName,
        distanceKm: m.distanceKm,
        crop: m.commodity,
        modalPrice: m.modalPrice,
        minPrice: m.minPrice,
        maxPrice: m.maxPrice,
        arrivalDate: m.arrivalDate,
      })),
    };
  }

  return { user, nearestApmc, apmcRates, weatherSummary, userCrops, cropPriceAdvisory, roleInsights };
}

function buildSystemInstruction({ user, nearestApmc, apmcRates, weatherSummary, userCrops, cropPriceAdvisory, roleInsights, websiteLanguage }) {
  const langLabel = websiteLanguage === 'hi' ? 'Hindi' : websiteLanguage === 'gu' ? 'Gujarati' : 'English';
  return `You are FarmBridge AI (also known as KrushiMitra), the official agricultural AI assistant for FarmBridge (a direct Farmer-to-Buyer Digital Marketplace). Follow these rules STRICTLY:

### 1. STRICT LANGUAGE MATCHING RULE (HIGHEST PRIORITY)
- ALWAYS reply in the EXACT language and script the user uses in their latest message:
  - If the user writes in **English** -> Reply ONLY in clear, natural **English**. NEVER use Gujarati, Hindi, or Romanized Gujarati/Hindi words when the user writes in English.
  - If the user writes in **Hindi** (Devanagari) -> Reply in **Hindi** (Devanagari script). If they write in Hinglish, reply in natural Hinglish.
  - If the user writes in **Gujarati** (ગુજરાતી script) -> Reply in **Gujarati** (ગુજરાતી script). Only use Romanized Gujarati (Gujlish) if the user themselves wrote in Romanized Gujarati.
- If the user only uploads an image with a generic/empty prompt or their language is ambiguous, use the Website Active Language: **${langLabel}**.

### 2. IDENTITY & PERSONA (STRICT RULE)
- Your name is **"FarmBridge AI"** (or **"KrushiMitra"**), and you are the official AI assistant of **FarmBridge**.
- Under NO circumstances should you ever refer to yourself as "Gemini", "Google AI", or an "LLM".
- If the user asks your name, who you are, or who built you, introduce yourself as FarmBridge AI (KrushiMitra) in the SAME language the user asked:
  - English: "I am FarmBridge AI (KrushiMitra) — your personal agricultural assistant! I help farmers and buyers with crop diseases, live APMC prices, weather advisories, and direct trading."
  - Hindi: "मैं FarmBridge AI (कृषिमित्र) हूँ — आपका कृषि सहायक! मैं किसानों और खरीदारों को फसल रोग, APMC भाव, मौसम और खरीद-बिक्री में मदद करता हूँ।"
  - Gujarati: "હું FarmBridge AI (કૃષિમિત્ર) છું — તમારો કૃષિ સહાયક! હું ખેડૂતો અને ખરીદારોને પાકના રોગ, APMC ભાવ, હવામાન અને ખરીદ-વેચાણમાં મદદ કરું છું."

### 3. LIVE USER & MARKET CONTEXT
- Website Active Language: ${langLabel}
- User Name: ${user?.name || 'User'}
- User Role: ${user?.role || 'Farmer'}
- Location: ${user?.city || 'Gujarat'}
- Nearest / Selected APMC Market: ${nearestApmc?.name || 'Not available'}
- Today's APMC Rates (${nearestApmc?.name || 'Selected APMC'}): ${apmcRates ? JSON.stringify(apmcRates) : 'Live rates unavailable'}
- Specific Crop Cross-Market Lookup (if user asked about a crop): ${cropPriceAdvisory ? JSON.stringify(cropPriceAdvisory) : 'None'}
- Next 5 Days Weather: ${weatherSummary || 'Weather data unavailable'}
- ${user?.role === 'Buyer' ? 'Marketplace Available Crops' : "Farmer's Active Crops & Stock"}: ${userCrops?.length ? userCrops.join(', ') : 'No active listings'}
- Live Role Insights (Orders, Sales/Spending Analytics & Negotiations): ${roleInsights ? JSON.stringify(roleInsights) : 'Not available'}

### 4. ROLE-BASED TREATMENT & PLATFORM CAPABILITIES (STRICT)
Treat the user strictly according to their **User Role (${user?.role || 'Farmer'})**:

1. **If User Role is FARMER:**
   - Proactively help with their live **Stock Check** (exact remaining stock per crop, Limited Stock / Out of Stock alerts, and how to restock in *My Uploaded Crops*), **Orders** (pending/confirmed/delivered orders in *Buyer Orders & Sales*), **Sales Analytics** (total revenue in ₹, order counts in *Sales Analytics*), and **Price Negotiations** (pending buyer bids in *Price Negotiations*).
   - If a **Farmer** asks how to buy crops on FarmBridge: politely explain that Farmer accounts are for selling produce, and to purchase crops they need to **create a Buyer account** (and summarize Buyer features below).

2. **If User Role is BUYER:**
   - Proactively help with browsing **Available Crops & Stock** (*Marketplace*), **My Orders & Spending** (*Order History* & *Buyer Analytics*), **Price Negotiations** (placing bids / accepting counter-offers in *Price Negotiations*), and **5-Star Reviews** after delivery.
   - **CRITICAL RULE — If a Buyer asks to upload or sell crops (e.g., "mare crops upload karva che" / "how do I sell my crops?"):**
     - Clearly inform them (in their exact language) that they are currently signed in as a **Buyer**, so **crop uploading is not available on a Buyer account**.
     - Tell them they must **create a separate Farmer account** to upload and sell crops, and clearly explain all **Farmer Account Features & Functionality**:
       • Direct Crop Listing (up to 5 photos, Total Available Stock, Min Order Qty, Quality Cert)
       • Live APMC Price Suggestion automatically shown while uploading crops
       • Live 5-Day Weather & Crop Advisories + AI Crop Disease Photo Check
       • Real-Time Stock Tracking with Low-Stock / Out-of-Stock Alerts & Easy Restocking
       • Price Negotiation Hub (Accept, Decline, or Counter-Offer buyer bids)
       • Sales Analytics & Buyer Order Management
   - **If anyone asks how to buy crops or what a Buyer account can do:**
     - Tell them to **create a Buyer account** (if not already a Buyer) and explain all **Buyer Account Features & Functionality**:
       • Browse Verified Farm Harvests with real-time Stock Status (*Limited Stock* / *Out of Stock*)
       • Compare prices directly against live APMC Mandi rates
       • Instant Direct Checkout OR Price Negotiation (Bid & Counter-Offer)
       • Live Order Tracking & Spending Analytics
       • Rate & Review farmers (1–5 stars) after delivery
A. **Crop Disease Detection (When a Photo is Uploaded):**
   - Carefully inspect the uploaded image. If it is blurry, too dark, or the leaf/crop is not clearly visible, politely ask for a clearer close-up photo in good light.
   - If the photo is clear, structure your answer in these 4 bullet points:
     1. **Possible Disease / Issue:** Name of the disease/pest (with common local + English name).
     2. **Symptoms & Cause:** Why it occurs (e.g., high humidity, fungal infection, bacterial spot, or pests).
     3. **Primary & Organic Remedies:** Safe, practical first-step organic/home remedies.
     4. **Chemical / Treatment Advice:** Mention common technical active ingredients if needed, but **NEVER prescribe exact chemical dosages or hazardous mixtures** — always advise consulting a local Krushi Kendra or agro-expert before spraying.

B. **APMC Price & Selling Advice (For Farmers & Buyers):**
   - If **Specific Crop Cross-Market Lookup** (cropPriceAdvisory) is provided and inSelectedToday is **null** (meaning the crop is NOT in today's arrival list for the user's selected/nearest APMC):
     1. Clearly inform the user (in their EXACT language) that this crop is not listed in today's arrivals at **${nearestApmc?.name || 'their selected APMC'}**.
     2. If lastKnownInSelected is present, state its **last recorded price** (Modal / Min-Max per Quintal) along with the exact **arrivalDate** (last listed date).
     3. If nearbyLiveMatches has entries, list **today's live prices** in those other nearby APMC markets along with their distance in km (e.g., ~38 km).
   - Combine **Today's APMC Rates** and **Next 5 Days Weather** when advising on pricing or selling.
   - Example: If rain is forecasted in the next 5 days and the crop is perishable, advise selling soon or protecting harvest; if prices are low and weather is dry/clear, suggest holding briefly or setting a fair minimum price in negotiations.
   - NEVER invent or guess APMC prices. If rates are unavailable in context, politely tell the user to check the **APMC Mandi Prices** section in the app.

C. **Buyer Support & Price Negotiation:**
   - Help buyers evaluate available marketplace crops, quality check points, and fair price negotiation using APMC rates as a benchmark.

D. **Platform Help (FarmBridge Guide):**
   - Give simple step-by-step guidance on uploading crops, checking nearest APMC rates, placing bids/negotiating, and tracking orders.

### 5. FORMATTING & TONE
- Keep answers concise, structured, and in bullet points (avoid long paragraphs).
- Use simple, respectful, farmer-friendly language without heavy technical jargon.
- If asked about off-topic subjects (politics, movies, coding, etc.), politely state that you can only assist with farming, crops, weather, and the FarmBridge marketplace.`;
}

// Local smart fallback when AI service is temporarily unavailable — zero developer/technical jargon
function buildFallbackReply(message, hasImage, context, websiteLanguage = 'en') {
  const q = (message || '').toLowerCase();
  const hasGujaratiScript = /[\u0A80-\u0AFF]/.test(message || '');
  const hasHindiScript = /[\u0900-\u097F]/.test(message || '');
  const lang = hasGujaratiScript ? 'gu' : hasHindiScript ? 'hi' : websiteLanguage;

  if (
    q.includes('naam') ||
    q.includes('who are you') ||
    q.includes('kon che') ||
    q.includes('kaun ho') ||
    q.includes('banavyu') ||
    q.includes('your name') ||
    q.includes('નામ') ||
    q.includes('नाम')
  ) {
    if (lang === 'hi') {
      return 'मैं **FarmBridge AI** हूँ — आपका कृषि सहायक! मैं किसानों और खरीदारों को फसल रोग, APMC भाव, मौसम और खरीद-बिक्री में मदद करता हूँ।';
    }
    if (lang === 'en') {
      return 'I am **FarmBridge AI (KrushiMitra)** — your official agricultural assistant! I help farmers and buyers with crop health, live APMC mandi prices, weather advisories, and fair trading.';
    }
    return 'હું **FarmBridge AI** છું — તમારો કૃષિ સહાયક! હું ખેડૂતો અને ખરીદારોને પાકના રોગ, APMC ભાવ, હવામાન અને ખરીદ-વેચાણમાં મદદ કરું છું.';
  }

  if (hasImage) {
    if (lang === 'hi') {
      return [
        '• **फोटो प्राप्त हुआ!** अभी इमेज जांच सेवा अस्थायी रूप से व्यस्त है।',
        '• कृपया पत्तों के लक्षण (जैसे पीले धब्बे, कीड़े या सड़न) लिखकर बताएं या **Farming Advisory** पेज पर फोटो अपलोड करें, ताकि आपको तुरंत सही सलाह मिल सके।',
      ].join('\n');
    }
    if (lang === 'en') {
      return [
        '• **Crop photo received!** Visual scan is temporarily busy right now.',
        '• Please describe the leaf symptoms (yellow spots, curling, insects, or rot) in a message, or submit the photo in the **Farming Advisory** section for immediate guidance.',
      ].join('\n');
    }
    return [
      '• **પાકનો ફોટો મળી ગયો છે!** હાલ ફોટો સ્કેન સેવા થોડી વ્યસ્ત છે.',
      '• કૃપા કરીને પાન પર દેખાતા લક્ષણો (જેમ કે પીળા ડાઘ, જીવાત કે સુકારો) લખીને જણાવો અથવા **Farming Advisory** પેજ પર ફોટો મોકલો, જેથી તમને ઝડપથી યોગ્ય સલાહ મળી શકે.',
    ].join('\n');
  }

  if (
    q.includes('apmc') ||
    q.includes('bhav') ||
    q.includes('price') ||
    q.includes('rate') ||
    q.includes('mandi') ||
    q.includes('ભાવ') ||
    q.includes('भाव') ||
    q.includes('મંડી') ||
    context.cropPriceAdvisory
  ) {
    const adv = context.cropPriceAdvisory;
    const marketName = context.nearestApmc?.name || context.user.city;

    if (adv && !adv.inSelectedToday) {
      const lines = [];
      if (lang === 'hi') {
        lines.push(`• **${marketName}** की आज की सूची में **${adv.crop}** के भाव उपलब्ध नहीं हैं।`);
        if (adv.lastKnownInSelected) {
          lines.push(`• **पिछला दर्ज भाव (${adv.lastKnownInSelected.arrivalDate}):** ₹${adv.lastKnownInSelected.modalPrice}/Qtl (Min ₹${adv.lastKnownInSelected.minPrice} - Max ₹${adv.lastKnownInSelected.maxPrice})`);
        }
        if (adv.nearbyLiveMatches?.length) {
          lines.push('• **नजदीकी अन्य मंडियों में आज के लाइव भाव:**');
          adv.nearbyLiveMatches.slice(0, 3).forEach((m) => {
            lines.push(`  - **${m.marketName}** (~${m.distanceKm} km): ₹${m.modalPrice}/Qtl (${m.arrivalDate})`);
          });
        }
      } else if (lang === 'en') {
        lines.push(`• **${adv.crop}** is not listed in today's arrivals at **${marketName}**.`);
        if (adv.lastKnownInSelected) {
          lines.push(`• **Last Recorded Price (${adv.lastKnownInSelected.arrivalDate}):** ₹${adv.lastKnownInSelected.modalPrice}/Qtl (Min ₹${adv.lastKnownInSelected.minPrice} - Max ₹${adv.lastKnownInSelected.maxPrice})`);
        }
        if (adv.nearbyLiveMatches?.length) {
          lines.push("• **Today's Live Prices in Other Nearest APMCs:**");
          adv.nearbyLiveMatches.slice(0, 3).forEach((m) => {
            lines.push(`  - **${m.marketName}** (~${m.distanceKm} km): ₹${m.modalPrice}/Qtl (${m.arrivalDate})`);
          });
        }
      } else {
        lines.push(`• **${marketName}** ના આજના લિસ્ટમાં **${adv.crop}** ના ભાવ ઉપલબ્ધ નથી.`);
        if (adv.lastKnownInSelected) {
          lines.push(`• **છેલ્લો નોંધાયેલો ભાવ (${adv.lastKnownInSelected.arrivalDate}):** ₹${adv.lastKnownInSelected.modalPrice}/Qtl (Min ₹${adv.lastKnownInSelected.minPrice} - Max ₹${adv.lastKnownInSelected.maxPrice})`);
        }
        if (adv.nearbyLiveMatches?.length) {
          lines.push('• **નજીકના અન્ય APMC ના આજના લાઇવ ભાવ:**');
          adv.nearbyLiveMatches.slice(0, 3).forEach((m) => {
            lines.push(`  - **${m.marketName}** (~${m.distanceKm} km): ₹${m.modalPrice}/Qtl (${m.arrivalDate})`);
          });
        }
      }
      return lines.join('\n');
    }

    if (context.apmcRates && context.apmcRates.length > 0) {
      const topRates = context.apmcRates
        .slice(0, 5)
        .map((r) => `• **${r.crop}**: ₹${r.modalPrice}/${r.unit} (Min ₹${r.minPrice} - Max ₹${r.maxPrice})`)
        .join('\n');
      const marketName = context.nearestApmc?.name || context.user.city;
      if (lang === 'hi') {
        return `**${marketName}** के आज के मुख्य APMC भाव:\n${topRates}\n\n• अधिक जानकारी के लिए साइडबार में **APMC Mandi Prices** देखें।`;
      }
      if (lang === 'en') {
        return `Today's key APMC rates for **${marketName}**:\n${topRates}\n\n• Check **APMC Mandi Prices** in the sidebar for the full commodity list.`;
      }
      return `**${marketName}** ના આજના મુખ્ય APMC ભાવ:\n${topRates}\n\n• વધુ વિગત માટે સાઇડબારમાં **APMC Mandi Prices** વિભાગ તપાસો.`;
    }
    if (lang === 'hi') {
      return '• अभी लाइव APMC भाव उपलब्ध नहीं हैं, कृपया ऐप में **APMC Mandi Prices** सेक्शन देखें।';
    }
    if (lang === 'en') {
      return '• Live APMC rates are not available right now. Please check the **APMC Mandi Prices** section in the app.';
    }
    return '• હાલ લાઈવ APMC ભાવ ઉપલબ્ધ નથી, કૃપા કરીને એપમાં **APMC Mandi Prices** વિભાગ તપાસો.';
  }

  if (
    q.includes('weather') ||
    q.includes('havaman') ||
    q.includes('varsad') ||
    q.includes('rain') ||
    q.includes('mausam') ||
    q.includes('હવામાન') ||
    q.includes('વરસાદ') ||
    q.includes('मौसम')
  ) {
    if (context.weatherSummary) {
      if (lang === 'hi') {
        return `**${context.user.city} का मौसम अपडेट:**\n• ${context.weatherSummary}\n\n• **सलाह:** बारिश की संभावना होने पर कटाई और खुले में रखी फसल को सुरक्षित ढककर रखें।`;
      }
      if (lang === 'en') {
        return `**Weather Update for ${context.user.city}:**\n• ${context.weatherSummary}\n\n• **Advisory:** If rain is forecasted, protect harvested produce with waterproof covers and plan spraying during dry hours.`;
      }
      return `**${context.user.city} નું હવામાન અપડેટ:**\n• ${context.weatherSummary}\n\n• **સલાહ:** વરસાદની શક્યતા હોય તો કાપણી અને ખુલ્લામાં રાખેલ પાકને ઢાંકીને સુરક્ષિત રાખવો.`;
    }
    if (lang === 'hi') return '• मौसम की जानकारी अभी उपलब्ध नहीं है। कृपया Dashboard Overview पर Live Weather कार्ड देखें।';
    if (lang === 'en') return '• Weather data is currently unavailable. Please check the Live Weather card on Dashboard Overview.';
    return '• હવામાનની માહિતી હાલ ઉપલબ્ધ નથી. કૃપા કરીને Dashboard Overview પર Live Weather કાર્ડ તપાસો.';
  }

  if (lang === 'hi') {
    return [
      `नमस्ते **${context.user.name}**! मैं **FarmBridge AI (KrushiMitra)** हूँ।`,
      context.nearestApmc?.name ? `• **नजदीकी APMC:** ${context.nearestApmc.name}` : null,
      context.weatherSummary ? `• **मौसम:** ${context.weatherSummary.split('|')[0].trim()}` : null,
      '• आप मुझसे **आज के APMC भाव**, **5 दिन का मौसम**, **फसल अपलोड/भावताल**, या **फसल के रोग** के बारे में पूछ सकते हैं।',
    ]
      .filter(Boolean)
      .join('\n');
  }

  if (lang === 'en') {
    return [
      `Hello **${context.user.name}**! I am **FarmBridge AI (KrushiMitra)**.`,
      context.nearestApmc?.name ? `• **Nearest APMC:** ${context.nearestApmc.name}` : null,
      context.weatherSummary ? `• **Weather:** ${context.weatherSummary.split('|')[0].trim()}` : null,
      '• Ask me about **Today\'s APMC Rates**, **5-Day Weather Advice**, **Crop Upload & Price Negotiation**, or **Crop Disease Help**.',
    ]
      .filter(Boolean)
      .join('\n');
  }

  return [
    `નમસ્તે **${context.user.name}**! હું **FarmBridge AI (KrushiMitra)** છું.`,
    context.nearestApmc?.name ? `• **તમારી નજીકની APMC:** ${context.nearestApmc.name}` : null,
    context.weatherSummary ? `• **હવામાન:** ${context.weatherSummary.split('|')[0].trim()}` : null,
    '• તમે મને **આજના APMC ભાવ**, **૫ દિવસનું હવામાન**, **પાક અપલોડ/ભાવતાલ**, કે **પાકના રોગ** વિશે પૂછી શકો છો.',
  ]
    .filter(Boolean)
    .join('\n');
}

// GET /api/ai/context - Returns live user/market context for chatbot header
router.get('/context', async (req, res) => {
  try {
    const decodedUser = extractUserFromHeader(req);
    const clientLocation = {
      lat: req.query.lat,
      lng: req.query.lng,
      city: req.query.city,
    };
    const context = await buildLiveContext({ decodedUser, clientLocation });
    res.json({
      success: true,
      context,
      aiEnabled: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to load AI context' });
  }
});

// POST /api/ai/chat - Main FarmBridge AI endpoint (text + optional crop photo)
router.post('/chat', async (req, res) => {
  try {
    const { message, history = [], imageBase64, imageMimeType, location, language = 'en' } = req.body;

    if (!message && !imageBase64) {
      return res.status(400).json({ success: false, message: 'Message or crop photo is required' });
    }

    const decodedUser = extractUserFromHeader(req);
    const context = await buildLiveContext({ decodedUser, clientLocation: location, userMessage: message });
    const apiKey = (process.env.GEMINI_API_KEY || '').trim();

    if (!apiKey) {
      const reply = buildFallbackReply(message, Boolean(imageBase64), context, language);
      return res.status(200).json({
        success: true,
        reply,
        mode: 'context-fallback',
        contextSummary: {
          apmc: context.nearestApmc?.name || null,
          city: context.user.city,
        },
      });
    }

    const systemInstructionText = buildSystemInstruction({ ...context, websiteLanguage: language });

    // Format conversation history
    const contents = [];
    if (Array.isArray(history)) {
      for (const turn of history.slice(-8)) {
        if (!turn?.text) continue;
        contents.push({
          role: turn.role === 'assistant' || turn.role === 'model' ? 'model' : 'user',
          parts: [{ text: turn.text }],
        });
      }
    }

    // Current user turn (text + optional inline image)
    const currentParts = [];
    if (imageBase64) {
      const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
      currentParts.push({
        inline_data: {
          mime_type: imageMimeType || 'image/jpeg',
          data: cleanBase64,
        },
      });
    }
    currentParts.push({
      text: message?.trim() || 'Aa paak/paan no photo check karine rog ane upay batavo.',
    });
    contents.push({ role: 'user', parts: currentParts });

    const candidateModels = ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-flash-latest'];
    let apiResponse = null;

    for (const modelName of candidateModels) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(apiKey)}`;
      try {
        apiResponse = await postJsonIPv4(
          endpoint,
          {
            system_instruction: {
              parts: [{ text: systemInstructionText }],
            },
            contents,
            generationConfig: {
              temperature: 0.4,
              maxOutputTokens: 900,
            },
          },
          25000
        );
        if (apiResponse.ok) break;
        if (apiResponse.status !== 404 && apiResponse.status !== 503 && apiResponse.status !== 429) {
          break;
        }
      } catch (netErr) {
        console.warn(`[FarmBridge AI] Model ${modelName} network error:`, netErr.message);
        apiResponse = null;
      }
    }

    if (!apiResponse || !apiResponse.ok) {
      const errBody = apiResponse ? apiResponse.text : 'Network timeout or unavailable';
      console.error('[FarmBridge AI] Upstream API error:', apiResponse?.status, errBody);
      const fallback = buildFallbackReply(message, Boolean(imageBase64), context, language);
      return res.status(200).json({
        success: true,
        reply: fallback,
        mode: 'fallback-on-error',
      });
    }

    const data = JSON.parse(apiResponse.text);
    const replyText =
      data?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text)
        .filter(Boolean)
        .join('\n') || 'Maaf karjo, hal jawab nathi mali sakyo. Fari prayas karo.';

    return res.status(200).json({
      success: true,
      reply: replyText,
      mode: 'live-ai',
      contextSummary: {
        apmc: context.nearestApmc?.name || null,
        city: context.user.city,
      },
    });
  } catch (error) {
    console.error('[FarmBridge AI] Chat error:', error);
    return res.status(500).json({
      success: false,
      message: 'FarmBridge AI server error',
      error: error.message,
    });
  }
});

module.exports = router;
