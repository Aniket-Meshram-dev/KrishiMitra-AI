import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import ts from "typescript";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const i18nPath = path.resolve(__dirname, "../lib/i18n.ts");
const content = fs.readFileSync(i18nPath, "utf-8");

const jsContent = ts.transpileModule(content, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }
}).outputText;

const mod = { exports: {} };
const fn = new Function("module", "exports", jsContent);
fn(mod, mod.exports);
const dicts = mod.exports.dictionaries || mod.exports.translations;

const extensions = {
  mr: {
    soil: {
      schemeBadge: "राष्ट्रीय मृदा आरोग्य पत्रिका योजना",
      uploadPrompt: "पत्रिकेचा फोटो किंवा स्कॅन निवडा",
      selectFile: "फाईल निवडा",
      readingOcr: "पत्रिका वाचत आहे...",
      extractAdvise: "घटक तपासा व सल्ला मिळवा",
      manualTitle: "घटक थेट भरा / नमुना मूल्ये",
      useExample: "नमुना मूल्ये वापरा",
      manualSubtitle: "कार्ड वाचता न आल्यास किंवा पत्रिकेतील आकडे मॅन्युअली भरण्यासाठी खालील फॉर्म वापरा",
      cardRecordType: "कार्ड नोंद / प्रकार:",
      badgeVerified: "सत्यापित OCR वाचन",
      badgeManual: "शेतकऱ्याने भरलेले घटक",
      badgeExample: "नमुना मूल्ये (डेमो मोड)",
      testedNutrients: "तपासलेले घटक:",
      nitrogen: "नत्र",
      phosphorus: "स्फुरद",
      potassium: "पालाश",
      ph: "सामू",
      oc: "सेंद्रिय कर्ब",
      ec: "विद्युत वाहकता",
      normal: "योग्य",
      amendmentsTitle: "जमीन सुधारणा उपाय:",
      suitableCropsTitle: "या जमिनीसाठी अनुकूल पिके:",
      emptyTitle: "पत्रिकेचे विश्लेषण येथे दिसेल",
      emptyDesc: "डावीकडील बॉक्समध्ये मृदा पत्रिकेचा फोटो अपलोड करा किंवा मॅन्युअली घटक भरून विश्लेषण मिळवा.",
    },
    weather: {
      agroGuidance: "कृषी हवामान मार्गदर्शन",
      forecastSubtitle: "हवामानाचा अंदाज पाहून फवारणी व सिंचनाचे नियोजन करा",
      uvLevel: "अतिनील किरण तीव्रता",
      pressure: "हवेचा दाब",
      filterCrop: "पिकानुसार निवडा:",
      allCrops: "सर्व पिके",
      marketSample: "महाराष्ट्र APMC बाजारभाव (नमुना)",
      detailedTitle: "सविस्तर APMC बाजारभाव दरपत्रक",
      detailedSubtitle: "थेट APMC बाजार समितीतील सरासरी दर",
      marketInsightsTitle: "बाजार कल आणि अंदाज",
      nearbyMandisTitle: "नजीकच्या बाजार समित्या",
      statusOpen: "सुरू",
      statusClosed: "बंद",
      away: "अंतरावर",
      colMarket: "बाजार समिती",
      colPrice: "सरासरी भाव",
      colUnit: "एकक",
      colTrend: "कल / बदल",
      insightOnionTitle: "कांदा दरात वाढ संभव",
      insightOnionDesc: "कमी आवक आणि वाढती मागणी यामुळे पुढील आठवड्यात कांद्याचे भाव वाढू शकतात. विक्रीसाठी योग्य वेळ.",
      insightTomatoTitle: "टोमॅटो विक्री काही दिवस थांबवा",
      insightTomatoDesc: "जास्त आवक झाल्यामुळे सध्या दरात घसरण झाली आहे. भाव सुधारण्याची वाट पाहणे योग्य ठरेल.",
    },
    schemes: {
      verifiedBadge: "महाडीबीटी मान्यताप्राप्त",
      searchPrompt: "योजना शोधा...",
      benefitsTitle: "योजनेचे फायदे:",
      eligibilityTitle: "पात्रता निकष:",
      targetCropsTitle: "समाविष्ट पिके:",
      applyPortal: "अधिकृत पोर्टलवर अर्ज करा",
      loading: "सक्रिय शासकीय योजना लोड होत आहेत...",
    },
    chatbot: {
      onlineReady: "मदतीसाठी सज्ज",
      sttUnavailable: "आपल्या ब्राउझरमध्ये व्हॉइस इनपुट उपलब्ध नाही. कृपया Chrome किंवा Edge वापरा.",
      voiceUnavailable: "या भाषेसाठी ऑडिओ व्हॉइस उपलब्ध नाही.",
      listenAudio: "आवाज ऐका",
      stopAudio: "आवाज थांबवा",
      copy: "मजकूर कॉपी करा",
      copied: "कॉपी केले!",
      imageReady: "तपासणीसाठी पानाचे छायाचित्र तयार आहे",
      disclaimer: "कृषी मित्र AI हा मार्गदर्शक सल्ला देतो. महत्त्वाच्या निर्णयांसाठी स्थानिक कृषी अधिकाऱ्यांचा सल्ला घ्या.",
      serverError: "सर्व्हरशी संपर्क होऊ शकला नाही. कृपया बॅकएंड सर्व्हर सुरू असल्याची खात्री करा.",
      officialCitations: "अधिकृत संदर्भ:",
    },
    auth: {
      welcomeBack: "स्मार्ट शेती प्रणालीमध्ये आपले स्वागत",
      welcomeBackDesc: "आपल्या वैयक्तिक डॅशबोर्डवर जा, AI च्या साहाय्याने पिकांचे रोग ओळखा, हवामान आणि थेट बाजारभाव तपासा.",
      signInSubtitle: "आपली भूमिका निवडा आणि खात्यामध्ये प्रवेश करा",
      signInAs: "म्हणून लॉगिन करा",
      verifying: "माहिती तपासत आहे...",
      termsNotice: "लॉगिन करून आपण आमच्या सेवा अटी आणि गोपनीयता धोरणास सहमती दर्शवता.",
      createAccount: "नवीन खाते तयार करा",
      newToKrishi: "कृषी मित्रवर नवीन आहात?",
      registerTitle: "नवीन शेतकरी नोंदणी",
      registerSubtitle: "कृषी मित्र AI सह आधुनिक शेतीकडे पहिले पाऊल टाका",
      fullName: "पूर्ण नाव",
      confirmPassword: "पासवर्डची पुष्टी करा",
      creatingAccount: "खाते तयार करत आहे...",
      errName: "कृपया आपले पूर्ण नाव टाका",
    },
    admin: {
      overview: "प्रणाली आणि वापरकर्त्यांचा आढावा",
      farmersLink: "शेतकरी",
      queriesLink: "प्रश्न",
      advisoriesLink: "सल्ले",
      reportsLink: "अहवाल",
      settingsLink: "सेटिंग्ज",
      overviewDesc: "डॅशबोर्ड आणि विश्लेषण",
      farmersDesc: "नोंदणीकृत शेतकरी व्यवस्थापन",
      queriesDesc: "शेतकऱ्यांचे सर्व प्रश्न",
      advisoriesDesc: "कृषी सल्ले जारी करा",
      reportsDesc: "रोग व पीक अहवाल विश्लेषण",
      settingsDesc: "प्रणाली सेटिंग्ज",
    },
    crops: {
      Rice: "भात",
      Ginger: "आले",
      Grapes: "द्राक्ष",
    },
    districts: {
      Satara: "सातारा",
      Latur: "लातूर",
    }
  },
  hi: {
    soil: {
      schemeBadge: "राष्ट्रीय मृदा स्वास्थ्य कार्ड योजना",
      uploadPrompt: "कार्ड का फोटो या स्कैन चुनें",
      selectFile: "फ़ाइल चुनें",
      readingOcr: "कार्ड पढ़ा जा रहा है...",
      extractAdvise: "पोषक तत्व जाँचें और सलाह लें",
      manualTitle: "पोषक तत्व सीधे भरें / नमूना मान",
      useExample: "नमूना मान उपयोग करें",
      manualSubtitle: "कार्ड न पढ़ा जाने पर या आंकड़े मैन्युअल भरने के लिए नीचे दिया गया फॉर्म उपयोग करें",
      cardRecordType: "कार्ड रिकॉर्ड / प्रकार:",
      badgeVerified: "सत्यापित OCR रीडिंग",
      badgeManual: "किसान द्वारा दर्ज घटक",
      badgeExample: "नमूना मान (डेमो मोड)",
      testedNutrients: "जाँचे गए पोषक तत्व:",
      nitrogen: "नाइट्रोजन",
      phosphorus: "फ़ॉस्फ़ोरस",
      potassium: "पोटैशियम",
      ph: "पीएच",
      oc: "जैविक कार्बन",
      ec: "विद्युत चालकता",
      normal: "सामान्य",
      amendmentsTitle: "मृदा सुधार उपाय:",
      suitableCropsTitle: "इस मिट्टी के लिए अनुकूल फसलें:",
      emptyTitle: "कार्ड का विश्लेषण यहाँ दिखेगा",
      emptyDesc: "बाईं ओर मृदा स्वास्थ्य कार्ड का फोटो अपलोड करें या मैन्युअल पोषक तत्व भरकर विश्लेषण प्राप्त करें।",
    },
    weather: {
      agroGuidance: "कृषि मौसम मार्गदर्शन",
      forecastSubtitle: "मौसम पूर्वानुमान के आधार पर छिड़काव और सिंचाई की योजना बनाएं",
      uvLevel: "यूवी स्तर",
      pressure: "वायुमंडलीय दबाव",
      filterCrop: "फसल अनुसार चुनें:",
      allCrops: "सभी फसलें",
      marketSample: "महाराष्ट्र APMC बाजार भाव (नमूना)",
      detailedTitle: "विस्तृत APMC मंडी भाव तालिका",
      detailedSubtitle: "APMC कृषि उपज मंडी के औसत दर",
      marketInsightsTitle: "बाजार रुझान और विश्लेषण",
      nearbyMandisTitle: "नजदीकी कृषि उपज मंडियां",
      statusOpen: "खुला",
      statusClosed: "बंद",
      away: "दूरी पर",
      colMarket: "मंडी",
      colPrice: "औसत मूल्य",
      colUnit: "इकाई",
      colTrend: "रुझान / बदलाव",
      insightOnionTitle: "प्याज के भाव में तेजी संभव",
      insightOnionDesc: "कम आवक और बढ़ती मांग के कारण अगले सप्ताह प्याज के भाव बढ़ सकते हैं। बिक्री के लिए उपयुक्त समय।",
      insightTomatoTitle: "टमाटर की बिक्री कुछ दिन रोकें",
      insightTomatoDesc: "अधिक आवक के कारण वर्तमान में भाव गिरे हैं। भाव सुधरने तक प्रतीक्षा करना बेहतर होगा।",
    },
    schemes: {
      verifiedBadge: "महाडीबीटी सत्यापित",
      searchPrompt: "योजना खोजें...",
      benefitsTitle: "योजना के लाभ:",
      eligibilityTitle: "पात्रता मानदंड:",
      targetCropsTitle: "शामिल फसलें:",
      applyPortal: "आधिकारिक पोर्टल पर आवेदन करें",
      loading: "सक्रिय सरकारी योजनाएं लोड हो रही हैं...",
    },
    chatbot: {
      onlineReady: "मदद के लिए तैयार",
      sttUnavailable: "आपके ब्राउज़र में वॉयस इनपुट उपलब्ध नहीं है। कृपया Chrome या Edge का उपयोग करें।",
      voiceUnavailable: "इस भाषा के लिए ऑडियो आवाज़ उपलब्ध नहीं है।",
      listenAudio: "आवाज़ सुनें",
      stopAudio: "आवाज़ रोकें",
      copy: "टेक्स्ट कॉपी करें",
      copied: "कॉपी हो गया!",
      imageReady: "जाँच के लिए पत्ती का फोटो तैयार है",
      disclaimer: "कृषि मित्र AI सामान्य मार्गदर्शन प्रदान करता है। महत्वपूर्ण निर्णयों के लिए स्थानीय कृषि अधिकारी से परामर्श करें।",
      serverError: "सर्वर से संपर्क नहीं हो सका। कृपया बैकएंड सर्वर की स्थिति जाँचें।",
      officialCitations: "प्रमाणित संदर्भ:",
    },
    auth: {
      welcomeBack: "स्मार्ट कृषि प्रणाली में आपका स्वागत है",
      welcomeBackDesc: "अपने व्यक्तिगत डैशबोर्ड पर जाएं, AI से फसल रोग पहचानें, मौसम और मंडी भाव देखें।",
      signInSubtitle: "अपनी भूमिका चुनें और खाते में लॉगिन करें",
      signInAs: "के रूप में लॉगिन करें",
      verifying: "क्रेडेंशियल सत्यापित किए जा रहे हैं...",
      termsNotice: "लॉगिन करके आप हमारी सेवा शर्तों और गोपनीयता नीति से सहमत होते हैं।",
      createAccount: "नया खाता बनाएं",
      newToKrishi: "कृषि मित्र पर नए हैं?",
      registerTitle: "नया किसान पंजीकरण",
      registerSubtitle: "कृषि मित्र AI के साथ आधुनिक खेती की शुरुआत करें",
      fullName: "पूरा नाम",
      confirmPassword: "पासवर्ड की पुष्टि करें",
      creatingAccount: "खाता बनाया जा रहा है...",
      errName: "कृपया अपना पूरा नाम दर्ज करें",
    },
    admin: {
      overview: "प्रणाली और उपयोगकर्ताओं का अवलोकन",
      farmersLink: "किसान",
      queriesLink: "प्रश्न",
      advisoriesLink: "सलाह",
      reportsLink: "रिपोर्ट्स",
      settingsLink: "सेटिंग्स",
      overviewDesc: "डैशबोर्ड और विश्लेषण",
      farmersDesc: "पंजीकृत किसान प्रबंधन",
      queriesDesc: "किसानों के सभी प्रश्न",
      advisoriesDesc: "कृषि सलाह जारी करें",
      reportsDesc: "रोग व फसल रिपोर्ट विश्लेषण",
      settingsDesc: "सिस्टम सेटिंग्स",
    },
    crops: {
      Rice: "चावल",
      Ginger: "अदरक",
      Grapes: "अंगूर",
    },
    districts: {
      Satara: "सतारा",
      Latur: "लातूर",
    }
  },
  en: {
    soil: {
      schemeBadge: "National Soil Health Card Scheme",
      uploadPrompt: "Upload card photo or scan",
      selectFile: "Select File",
      readingOcr: "Reading Card with OCR...",
      extractAdvise: "Extract Nutrients & Advise",
      manualTitle: "Manual Entry / Example Values",
      useExample: "Use Example Values",
      manualSubtitle: "Use this form if the card could not be read or to enter values manually",
      cardRecordType: "Card Record / Type:",
      badgeVerified: "Verified OCR Reading",
      badgeManual: "Manual Farmer Entry",
      badgeExample: "Example Values (Demo Mode)",
      testedNutrients: "Tested Nutrients:",
      nitrogen: "Nitrogen",
      phosphorus: "Phosphorus",
      potassium: "Potassium",
      ph: "Soil pH",
      oc: "Organic Carbon",
      ec: "Electrical Conductivity",
      normal: "Normal",
      amendmentsTitle: "Soil Amendments:",
      suitableCropsTitle: "Suitable Crops:",
      emptyTitle: "Card Analysis Will Appear Here",
      emptyDesc: "Upload a soil card photo on the left or enter nutrients manually to get analysis.",
    },
    weather: {
      agroGuidance: "Agro-Meteorological Guidance",
      forecastSubtitle: "Plan spraying and irrigation based on upcoming weather",
      uvLevel: "UV Level",
      pressure: "Atmospheric Pressure",
      filterCrop: "Filter by crop:",
      allCrops: "All Crops",
      marketSample: "Maharashtra APMC Market Prices (Sample)",
      detailedTitle: "Detailed APMC Mandi Prices",
      detailedSubtitle: "Average market modal rates across APMC committees",
      marketInsightsTitle: "Market Trends & Insights",
      nearbyMandisTitle: "Nearby Mandis",
      statusOpen: "Open",
      statusClosed: "Closed",
      away: "away",
      colMarket: "Market",
      colPrice: "Modal Price",
      colUnit: "Unit",
      colTrend: "Trend / Change",
      insightOnionTitle: "Onion prices expected to rise",
      insightOnionDesc: "Due to low arrivals and high demand, onion prices may increase. Good time to sell.",
      insightTomatoTitle: "Hold tomato sales temporarily",
      insightTomatoDesc: "Excess arrivals currently depressing prices. Holding for recovery is advised.",
    },
    schemes: {
      verifiedBadge: "MahaDBT Verified",
      searchPrompt: "Search schemes...",
      benefitsTitle: "Scheme Benefits:",
      eligibilityTitle: "Eligibility Criteria:",
      targetCropsTitle: "Covered Crops:",
      applyPortal: "Apply on Official Portal",
      loading: "Loading active government schemes...",
    },
    chatbot: {
      onlineReady: "Online - Ready to help",
      sttUnavailable: "Voice input is not supported in this browser. Please use Chrome or Edge.",
      voiceUnavailable: "Audio voice for this language is not available in your browser.",
      listenAudio: "Listen Audio",
      stopAudio: "Stop Audio",
      copy: "Copy Text",
      copied: "Copied!",
      imageReady: "Leaf image ready for detection",
      disclaimer: "KrishiMitra AI provides advisory guidance. Always consult local agricultural officers for critical decisions.",
      serverError: "Could not connect to the server. Please ensure the backend is running.",
      officialCitations: "Official Citations:",
    },
    auth: {
      welcomeBack: "Welcome Back to Smart Farming",
      welcomeBackDesc: "Access your dashboard, detect crop diseases with AI, check weather, and monitor mandi rates.",
      signInSubtitle: "Select your role and sign in with credentials",
      signInAs: "Sign in as",
      verifying: "Verifying credentials...",
      termsNotice: "By signing in, you agree to our Terms of Service & Privacy Policy.",
      createAccount: "Create an Account",
      newToKrishi: "New to KrishiMitra?",
      registerTitle: "New Farmer Registration",
      registerSubtitle: "Take the first step toward smart farming with KrishiMitra AI",
      fullName: "Full Name",
      confirmPassword: "Confirm Password",
      creatingAccount: "Creating account...",
      errName: "Please enter your full name",
    },
    admin: {
      overview: "System & user overview",
      farmersLink: "Farmers",
      queriesLink: "Queries",
      advisoriesLink: "Advisories",
      reportsLink: "Reports",
      settingsLink: "Settings",
      overviewDesc: "Overview & analytics",
      farmersDesc: "Manage registered farmers",
      queriesDesc: "All farmer queries",
      advisoriesDesc: "Publish advisories",
      reportsDesc: "Disease & analytics",
      settingsDesc: "System settings",
    },
    crops: {
      Rice: "Rice",
      Ginger: "Ginger",
      Grapes: "Grapes",
    },
    districts: {
      Satara: "Satara",
      Latur: "Latur",
    }
  }
};

// Deep merge
for (const lang of ["mr", "hi", "en"]) {
  const ext = extensions[lang];
  for (const section of Object.keys(ext)) {
    if (!dicts[lang][section]) dicts[lang][section] = {};
    for (const k of Object.keys(ext[section])) {
      dicts[lang][section][k] = ext[section][k];
    }
  }
}

// Generate new i18n.ts
const newCode = `/**
 * KrishiMitra AI - Unified Multilingual Translation System (Single Source of Truth)
 * Supported Locales:
 *  - 'mr' : Marathi (मराठी) - Primary focus for Maharashtra
 *  - 'hi' : Hindi (हिंदी)
 *  - 'en' : English (en-IN)
 */

export type Language = "mr" | "hi" | "en";

export interface LocaleConfig {
  code: Language;
  name: string;
  intlLocale: string;
  fontClass: string;
}

export const LOCALES: Record<Language, LocaleConfig> = {
  mr: { code: "mr", name: "मराठी", intlLocale: "mr-IN", fontClass: "font-devanagari" },
  hi: { code: "hi", name: "हिंदी", intlLocale: "hi-IN", fontClass: "font-devanagari" },
  en: { code: "en", name: "English", intlLocale: "en-IN", fontClass: "font-sans" },
};

export const dictionaries = ${JSON.stringify(dicts, null, 2)};

/**
 * Localized formatters utilizing standard Intl
 */
export function formatNumber(val: number, lang: Language): string {
  const locale = LOCALES[lang]?.intlLocale || "en-IN";
  return new Intl.NumberFormat(locale).format(val);
}

export function formatCurrency(val: number, lang: Language): string {
  const locale = LOCALES[lang]?.intlLocale || "en-IN";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(val);
}

export function formatDate(date: Date | string | number, lang: Language): string {
  const locale = LOCALES[lang]?.intlLocale || "en-IN";
  const d = typeof date === "string" || typeof date === "number" ? new Date(date) : date;
  if (isNaN(d.getTime())) return String(date);
  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(d);
}

/**
 * Translates a dot-notated key with fallback
 */
export function translate(lang: Language, key: string, fallback?: string): string {
  const dict = dictionaries[lang] || dictionaries.mr;
  const parts = key.split(".");
  let cur: any = dict;
  for (const part of parts) {
    if (cur && typeof cur === "object" && part in cur) {
      cur = cur[part];
    } else {
      // Fallback to English dictionary
      let enCur: any = dictionaries.en;
      for (const enPart of parts) {
        if (enCur && typeof enCur === "object" && enPart in enCur) {
          enCur = enCur[enPart];
        } else {
          return fallback || key;
        }
      }
      return typeof enCur === "string" ? enCur : fallback || key;
    }
  }
  return typeof cur === "string" ? cur : fallback || key;
}

export const translations = dictionaries;
`;

fs.writeFileSync(i18nPath, newCode, "utf-8");
console.log("Successfully enriched client/lib/i18n.ts with new keys!");
