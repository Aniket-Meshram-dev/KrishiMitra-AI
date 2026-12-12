from fastapi import APIRouter, Depends, Header, Query
from sqlalchemy.orm import Session
from typing import Optional, Dict, Any, List
from server.app.api.v1.auth import get_current_user
from server.app.core.database import get_db
from server.app.models.user import User
from server.app.models.system_setting import SystemSetting
from server.app.core.config import settings
from server.app.core.maharashtra_districts import MAHARASHTRA_DISTRICTS, get_district_meta, resolve_district_key
from server.app.core.maharashtra_agro_zones import get_district_agronomy
from server.ml_engine.crop_recommender.dataset import SUPPORTED_CROPS

router = APIRouter(prefix="/help", tags=["Farmer App Guide & Help Center"])


def _resolve_lang(lang: Optional[str] = None, accept_language: Optional[str] = None) -> str:
    if lang and lang.strip().lower() in ("mr", "hi", "en"):
        return lang.strip().lower()
    if accept_language:
        al = accept_language.lower()
        if "mr" in al:
            return "mr"
        if "hi" in al:
            return "hi"
        if "en" in al:
            return "en"
    return "en"


def _pick(obj: Dict[str, Any], lang: str) -> Any:
    return obj.get(lang) or obj.get("en") or ""


@router.get("/guide")
def get_help_guide(
    lang: Optional[str] = Query(None, description="mr, hi, or en"),
    category: Optional[str] = Query("all"),
    q: Optional[str] = Query(""),
    accept_language: Optional[str] = Header(None, alias="Accept-Language"),
    current_user: Optional[User] = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    """Returns dynamic multilingual beginner guide, visual step-by-step manuals, photo rules, and searchable FAQs."""
    from server.ml_engine.disease_detector.predictor import disease_predictor

    resolved_lang = _resolve_lang(lang, accept_language)
    crops_count = len(SUPPORTED_CROPS)
    districts_count = len(MAHARASHTRA_DISTRICTS)
    disease_classes_count = len(
        set(disease_predictor.class_names or []) | set(disease_predictor.orange_classes or [])
    )
    sys_map = {s.key: s.value for s in db.query(SystemSetting).all()}
    saved_thresh = sys_map.get("disease_confidence_threshold")
    try:
        thresh_val = float(saved_thresh) if saved_thresh else settings.DISEASE_CONFIDENCE_THRESHOLD
    except Exception:
        thresh_val = settings.DISEASE_CONFIDENCE_THRESHOLD
    confidence_pct = int(round(thresh_val * 100))
    kisan_helpline = sys_map.get("kisan_helpline") or "1800-180-1551"

    raw_district = (current_user.district if current_user and current_user.district else "Amravati")
    d_key = resolve_district_key(raw_district) or "amravati"
    _, d_meta = get_district_meta(raw_district)
    agro = get_district_agronomy(d_key)

    district_display = d_meta.get(f"name_{resolved_lang}") or d_meta.get("name", raw_district)
    agro_zone_display = (agro.get("agro_zone") or {}).get(resolved_lang) or (agro.get("agro_zone") or {}).get("en", "")
    dominant_soil_display = (agro.get("dominant_soil") or {}).get(resolved_lang) or (agro.get("dominant_soil") or {}).get("en", "")

    quick_start_raw: List[Dict[str, Any]] = [
        {
            "step": 1,
            "icon": "globe",
            "route": "/dashboard/profile",
            "title": {
                "en": "Choose Language & Listen",
                "hi": "भाषा चुनें और सुनें",
                "mr": "भाषा निवडा आणि ऐका",
            },
            "desc": {
                "en": "Pick English, Hindi, or Marathi from top-left. Tap the Speaker icon anywhere to hear advice aloud.",
                "hi": "ऊपर बाईं ओर से हिंदी, मराठी या अंग्रेजी चुनें। कहीं भी स्पीकर बटन दबाकर सलाह आवाज में सुनें।",
                "mr": "वर डावीकडे मराठी, हिंदी किंवा इंग्रजी निवडा. कुठेही स्पीकर बटण दाबून सल्ला आवाजात ऐका.",
            },
            "cta": {
                "en": "Open Profile",
                "hi": "प्रोफ़ाइल खोलें",
                "mr": "प्रोफाइल उघडा",
            },
        },
        {
            "step": 2,
            "icon": "user",
            "route": "/dashboard/profile",
            "title": {
                "en": "Save Your Village & Crops Once",
                "hi": "अपना गांव व फसल एक बार सेव करें",
                "mr": "तुमचे गाव व पिके एकदा सेव्ह करा",
            },
            "desc": {
                "en": "Enter your District, Taluka, Village, Acres, and up to 6 crops. Every page updates automatically.",
                "hi": "अपना जिला, तहसील, गांव, एकड़ और 6 तक फसलें सेव करें। पूरा पोर्टल अपने-आप सेट हो जाएगा।",
                "mr": "तुमचा जिल्हा, तालुका, गाव, एकर व ६ पिके सेव्ह करा. संपूर्ण पोर्टल आपोआप तुमच्या शेतानुसार दिसेल.",
            },
            "cta": {
                "en": "Setup My Farm",
                "hi": "मेरा खेत सेट करें",
                "mr": "माझे शेत सेट करा",
            },
        },
        {
            "step": 3,
            "icon": "camera",
            "route": "/dashboard/disease-detection?camera=1",
            "title": {
                "en": "Scan Leaf or Ask by Voice",
                "hi": "पत्ती की फोटो लें या बोलकर पूछें",
                "mr": "पानाचा फोटो काढा किंवा बोलून विचारा",
            },
            "desc": {
                "en": "No typing needed! Take a leaf photo to detect crop diseases or tap the Microphone in AI Chat to speak.",
                "hi": "लिखने की जरूरत नहीं! पत्ती की फोटो से रोग पहचानें या AI चैट में माइक दबाकर सीधे बोलें।",
                "mr": "टाईप करायची गरज नाही! पानाचा फोटो काढून रोग तपासा किंवा AI चॅटमध्ये माइक दाबून थेट बोला.",
            },
            "cta": {
                "en": "Scan Leaf Now",
                "hi": "पत्ती स्कैन करें",
                "mr": "पान स्कॅन करा",
            },
        },
        {
            "step": 4,
            "icon": "trending-up",
            "route": "/dashboard/weather",
            "title": {
                "en": "Check Safe Spray & Mandi Rates",
                "hi": "छिड़काव समय और मंडी भाव देखें",
                "mr": "फवारणी वेळ व मंडी भाव पहा",
            },
            "desc": {
                "en": "Check rain/wind safe spray timings before spraying pesticides, and compare live APMC Mandi rates nearby.",
                "hi": "दवा छिड़कने से पहले बारिश-हवा का सही समय देखें और नजदीकी मंडी के ताजा भाव जानें।",
                "mr": "फवारणीपूर्वी पाऊस व वाऱ्याची अचूक माहिती पहा आणि जवळच्या APMC बाजाराचे थेट भाव तपासा.",
            },
            "cta": {
                "en": "Check Weather",
                "hi": "मौसम देखें",
                "mr": "हवामान पहा",
            },
        },
    ]

    manuals_raw: List[Dict[str, Any]] = [
        {
            "id": "disease_scanner",
            "category": "disease",
            "icon": "camera",
            "route": "/dashboard/disease-detection",
            "title": {
                "en": "Crop Disease Scanner",
                "hi": "फसल रोग स्कैनर",
                "mr": "पीक रोग स्कॅनर",
            },
            "tagline": {
                "en": f"Covers {crops_count} crops & {disease_classes_count} trained disease classes with {confidence_pct}% safety check.",
                "hi": f"{crops_count} फसलें और {disease_classes_count} प्रशिक्षित रोग श्रेणियों की {confidence_pct}% सुरक्षा जांच के साथ पहचान।",
                "mr": f"{crops_count} पिके व {disease_classes_count} प्रशिक्षित रोग प्रकारांची {confidence_pct}% अचूक तपासणी.",
            },
            "steps": {
                "en": [
                    "Tap 'Crop Disease Scanner' from the menu and select your crop (or leave on Auto Detect).",
                    "Take a bright, sharp photo of 1–2 affected leaves showing spots clearly against a plain background.",
                    "Wait 2–3 seconds for diagnosis, tap the Speaker icon to hear organic + chemical spray dosages aloud.",
                ],
                "hi": [
                    "मेनू से 'फसल रोग स्कैनर' खोलें और अपनी फसल चुनें (या 'स्वतः पहचानें' पर छोड़ दें)।",
                    "रोशनी में 1–2 रोगग्रस्त पत्तियों की साफ फोटो लें ताकि धब्बे स्पष्ट दिखें।",
                    "2–3 सेकंड में रिपोर्ट आने पर स्पीकर बटन दबाकर जैविक व रासायनिक दवा की मात्रा सुनें।",
                ],
                "mr": [
                    "मेनूमधून 'पीक रोग स्कॅनर' उघडा आणि तुमचे पीक निवडा (किंवा 'स्वयंचलित ओळख' ठेवा).",
                    "चांगल्या उजेडात १–२ बाधित पानांचा स्पष्ट फोटो काढा जेणेकरून डाग नीट दिसतील.",
                    "२–३ सेकंदांत निदान आल्यावर स्पीकर दाबून सेंद्रिय व रासायनिक फवारणीचे प्रमाण ऐका.",
                ],
            },
            "cta": {"en": "Open Disease Scanner", "hi": "रोग स्कैनर खोलें", "mr": "रोग स्कॅनर उघडा"},
        },
        {
            "id": "ai_voice_chat",
            "category": "voice_offline",
            "icon": "bot",
            "route": "/dashboard/chatbot",
            "title": {
                "en": "KrishiMitra AI Voice Assistant",
                "hi": "कृषि मित्र AI बोलकर पूछने वाला सहायक",
                "mr": "कृषी मित्र AI बोलून विचारण्याचा सहाय्यक",
            },
            "tagline": {
                "en": "Best for farmers who prefer speaking instead of typing — supports voice input & voice read-aloud.",
                "hi": "बिना टाइप किए सीधे बोलकर सवाल पूछने वाले किसानों के लिए सबसे आसान तरीका।",
                "mr": "टाईप न करता थेट बोलून प्रश्न विचारणाऱ्या शेतकऱ्यांसाठी सर्वात सोपी सुविधा.",
            },
            "steps": {
                "en": [
                    "Open 'KrishiMitra AI' from the left menu (works on mobile & computer).",
                    "Tap the Microphone button, speak your farming question in Marathi, Hindi, or English, or attach a crop photo.",
                    "Tap the Speaker button below the reply to listen to step-by-step advice.",
                ],
                "hi": [
                    "बाईं ओर के मेनू से 'कृषि मित्र AI' खोलें।",
                    "माइक बटन दबाएं और मराठी, हिंदी या अंग्रेजी में अपना सवाल बोलें (साथ में फोटो भी जोड़ सकते हैं)।",
                    "जवाब के नीचे दिए गए स्पीकर बटन को दबाकर पूरी सलाह आराम से सुनें।",
                ],
                "mr": [
                    "डावीकडील मेनूमधून 'कृषी मित्र AI' उघडा.",
                    "माइक बटण दाबा आणि मराठी, हिंदी किंवा इंग्रजीत तुमचा प्रश्न बोला (फोटोही जोडू शकता).",
                    "उत्तराखालील स्पीकर बटण दाबून संपूर्ण सल्ला आवाजात ऐका.",
                ],
            },
            "cta": {"en": "Ask AI by Voice", "hi": "बोलकर पूछें", "mr": "बोलून विचारा"},
        },
        {
            "id": "weather_spray",
            "category": "weather",
            "icon": "cloud",
            "route": "/dashboard/weather",
            "title": {
                "en": "Live Weather & Spray Window",
                "hi": "सटीक मौसम और छिड़काव समय",
                "mr": "अचूक हवामान आणि फवारणी सल्ला",
            },
            "tagline": {
                "en": f"Hyper-local 7-day forecast across all {districts_count} Maharashtra districts with wind & rain spray safety.",
                "hi": f"महाराष्ट्र के सभी {districts_count} जिलों के लिए 7-दिन का मौसम और हवा-बारिश के अनुसार छिड़काव सलाह।",
                "mr": f"महाराष्ट्रातील सर्व {districts_count} जिल्ह्यांसाठी ७ दिवसांचा अंदाज व पाऊस-वाऱ्यानुसार फवारणी सल्ला.",
            },
            "steps": {
                "en": [
                    "Open 'Weather Forecast'. On mobile, tap 'Auto-Detect GPS' for exact farm pin; on PC/laptop, pick District, Taluka & Village.",
                    "Check Today's Spray Window badge (Green Safe / Caution / Avoid) so medicine doesn't wash off in rain or wind.",
                    "Check fungal disease risk alerts during humid cloudy weeks.",
                ],
                "hi": [
                    "'मौसम पूर्वानुमान' खोलें। मोबाइल पर सटीक लोकेशन के लिए 'Auto-Detect GPS' दबाएं, या कंप्यूटर पर जिला-तहसील-गांव चुनें।",
                    "आज का छिड़काव बैज (सुरक्षित / सावधानी / टालें) देखें ताकि बारिश या तेज हवा में दवा बर्बाद न हो।",
                    "बदली या नमी वाले दिनों में फफूंद रोग चेतावनी भी जरूर देखें।",
                ],
                "mr": [
                    "'हवामान अंदाज' उघडा. मोबाईलवर अचूक लोकेशनसाठी 'Auto-Detect GPS' दाबा किंवा जिल्हा-तालुका-गाव निवडा.",
                    "आजची फवारणी खिडकी (सुरक्षित / सावधान / टाळा) तपासा जेणेकरून पावसाने औषध वाया जाणार नाही.",
                    "ढगाळ व दमट हवामानात बुरशीजन्य रोगाची सूचना अवश्य पहा.",
                ],
            },
            "cta": {"en": "Check Live Weather", "hi": "ताजा मौसम देखें", "mr": "थेट हवामान पहा"},
        },
        {
            "id": "mandi_rates",
            "category": "mandi",
            "icon": "trending-up",
            "route": "/dashboard/mandi",
            "title": {
                "en": "Live APMC Mandi Rates",
                "hi": "ताजा APMC मंडी भाव व रुझान",
                "mr": "थेट APMC बाजारभाव व चढ-उतार",
            },
            "tagline": {
                "en": "Official daily Agmarknet arrivals with Min, Modal & Max prices per quintal and 7-day price trends.",
                "hi": "सरकारी Agmarknet से रोज़ाना के न्यूनतम, मॉडल और अधिकतम प्रति क्विंटल मंडी भाव व रुझान।",
                "mr": "अधिकृत Agmarknet वरून दररोजचे किमान, सर्वसाधारण आणि कमाल प्रतिक्विंटल दर व ७ दिवसांचा कल.",
            },
            "steps": {
                "en": [
                    "Open 'Mandi Prices'. Your district and saved profile crops are automatically highlighted at the top.",
                    "Filter by your preferred local APMC market or type a crop name in the search box.",
                    "Click 'Show All' or 'Export CSV' to compare rates before taking produce to market.",
                ],
                "hi": [
                    "'APMC मंडी भाव' खोलें। आपका जिला और प्रोफ़ाइल में सेव की गई फसलें सबसे ऊपर हाइलाइट दिखेंगी।",
                    "अपनी नजदीकी मंडी चुनें या खोज बॉक्स में फसल का नाम लिखकर भाव देखें।",
                    "फसल बेचने से पहले अलग-अलग मंडियों के मॉडल भाव और 7-दिन का ग्राफ तुलना करें।",
                ],
                "mr": [
                    "'APMC बाजारभाव' उघडा. तुमचा जिल्हा व प्रोफाइलमधील पिके वरती हायलाइट दिसतील.",
                    "तुमची जवळची बाजार समिती निवडा किंवा शोध बॉक्समध्ये पिकाचे नाव टाका.",
                    "माल विकण्यापूर्वी वेगवेगळ्या मंड्यांमधील दर आणि ७ दिवसांचा आलेख तपासा.",
                ],
            },
            "cta": {"en": "View Mandi Rates", "hi": "मंडी भाव देखें", "mr": "बाजारभाव पहा"},
        },
        {
            "id": "soil_health",
            "category": "soil",
            "icon": "file-spreadsheet",
            "route": "/dashboard/soil-health",
            "title": {
                "en": "Soil Health Card OCR & Fertilizer Plan",
                "hi": "मृदा स्वास्थ्य कार्ड रीडर व खाद गणना",
                "mr": "मृदा आरोग्य पत्रिका OCR व खत प्रमाण",
            },
            "tagline": {
                "en": "Upload your government Soil Health Card photo or type N-P-K and pH to get exact Urea/DAP/MOP doses.",
                "hi": "सरकारी मृदा स्वास्थ्य कार्ड की फोटो अपलोड करें या N-P-K व pH भरकर यूरिया-डीपीए-पोटाश की सटीक मात्रा पाएं।",
                "mr": "तुमच्या शासकीय मृदा आरोग्य पत्रिकेचा फोटो अपलोड करा किंवा N-P-K व pH भरून युरिया-DAP-पोटाशचे प्रमाण मिळवा.",
            },
            "steps": {
                "en": [
                    "Upload a clear photo of your Soil Health Card (or switch to Manual Entry and type N, P, K, pH values).",
                    "Tap Analyze to get Soil Health Score (0–100), deficiency warnings, and ICAR amendment advice.",
                    "Tap the Speaker icon to listen to advice or click 'Find Best Crops & Fertilizer Plan' to transfer values directly.",
                ],
                "hi": [
                    "मृदा स्वास्थ्य कार्ड की साफ फोटो अपलोड करें (या मैनुअल फॉर्म में N, P, K, pH अंक डालें)।",
                    "जांच बटन दबाएं और मिट्टी स्कोर (0–100), कमी की चेतावनी तथा सुधार के उपाय देखें।",
                    "स्पीकर बटन से सलाह सुनें या 'फसल और उर्वरक योजना देखें' पर क्लिक करके सीधे खाद गणना करें।",
                ],
                "mr": [
                    "मृदा आरोग्य पत्रिकेचा स्पष्ट फोटो अपलोड करा (किंवा मॅन्युअल फॉर्ममध्ये N, P, K, pH भरा).",
                    "तपासणी करा वर क्लिक करून मातीचा गुणांक (०–१००), कमतरता व उपाय पहा.",
                    "स्पीकरवरून माहिती ऐका किंवा 'अचूक पीक व खत योजना पहा' बटणावर दाबा.",
                ],
            },
            "cta": {"en": "Scan Soil Card", "hi": "मृदा कार्ड स्कैन करें", "mr": "मृदा कार्ड तपासा"},
        },
        {
            "id": "crop_advisory",
            "category": "soil",
            "icon": "sprout",
            "route": "/dashboard/crop-recommendation",
            "title": {
                "en": "Crop Advisory & Fertilizer Calculator",
                "hi": "फसल अनुशंसा और खाद कैलकुलेटर",
                "mr": "पीक शिफारस व खत कॅल्क्युलेटर",
            },
            "tagline": {
                "en": "Matches soil nutrients, weather, irrigation, and your saved farm acreage for exact bag/kg calculations.",
                "hi": "आपकी मिट्टी, मौसम, सिंचाई और सेव की गई जमीन (एकड़) के अनुसार सही फसल व कुल खाद किलोग्राम बताता है।",
                "mr": "तुमची जमीन, हवामान, सिंचन आणि सेव्ह केलेल्या एकरनुसार योग्य पीक व एकूण खताचे प्रमाण सांगते.",
            },
            "steps": {
                "en": [
                    "Open 'Crop Advisory' — your saved Soil Type, Season, Irrigation & Acres auto-fill from Profile.",
                    "Adjust N-P-K / pH sliders if known, then tap 'Get Crop Recommendations'.",
                    "Review top suitable crops, expected market alignment, and total fertilizer kg for your whole farm.",
                ],
                "hi": [
                    "'फसल अनुशंसा' खोलें — प्रोफ़ाइल से आपकी मिट्टी, मौसम, सिंचाई और एकड़ अपने-आप भर जाएंगे।",
                    "अगर N-P-K / pH पता हो तो सेट करें और 'अनुशंसा प्राप्त करें' दबाएं।",
                    "सबसे उपयुक्त फसलें और पूरे खेत के लिए कुल खाद (किग्रा में) देखें।",
                ],
                "mr": [
                    "'पीक शिफारस' उघडा — तुमच्या प्रोफाइलमधून माती, हंगाम, सिंचन आणि एकर आपोआप भरले जातील.",
                    "N-P-K / pH माहित असल्यास निवडून 'पीक शिफारस मिळवा' दाबा.",
                    "योग्य पिके आणि संपूर्ण शेतासाठी एकूण खताचे प्रमाण (किलोमध्ये) पहा.",
                ],
            },
            "cta": {"en": "Open Crop Advisory", "hi": "फसल अनुशंसा खोलें", "mr": "पीक शिफारस पहा"},
        },
        {
            "id": "expert_consult",
            "category": "getting_started",
            "icon": "stethoscope",
            "route": "/dashboard/expert-consult",
            "title": {
                "en": "Consult Agricultural Officer (KVK)",
                "hi": "कृषि अधिकारी से सीधी सलाह",
                "mr": "कृषी अधिकाऱ्यांशी थेट सल्ला",
            },
            "tagline": {
                "en": "Need human verification? Send your crop photo and field notes to accredited agricultural extension officers.",
                "hi": "गंभीर समस्या होने पर अपनी फसल की फोटो और जानकारी सीधे कृषि विस्तार अधिकारी को भेजें।",
                "mr": "गंभीर अडचण असल्यास तुमच्या पिकाचा फोटो आणि लक्षणे थेट कृषी अधिकाऱ्यांना पाठवा.",
            },
            "steps": {
                "en": [
                    "Open 'Expert Consultation', select Crop and confirm District.",
                    "Describe symptoms clearly (or attach an uncertain scan image) and tap 'Submit to Extension Officer'.",
                    "Track officer replies in 'Query History & Prescriptions' and Dashboard notifications.",
                ],
                "hi": [
                    "'विशेषज्ञ सलाह' खोलें, फसल चुनें और जिला जांचें।",
                    "लक्षण स्पष्ट लिखें और 'कृषि अधिकारी को भेजें' बटन दबाएं।",
                    "अधिकारी का जवाब 'प्रश्नों का इतिहास' और डैशबोर्ड बेल आइकन में देखें।",
                ],
                "mr": [
                    "'तज्ज्ञांचा सल्ला' उघडा, पीक निवडा आणि जिल्हा तपासा.",
                    "रोगाची लक्षणे लिहून 'कृषी अधिकाऱ्याकडे पाठवा' दाबा.",
                    "अधिकाऱ्यांचे उत्तर 'सर्व प्रश्न व इतिहास' आणि डॅशबोर्ड बेल आयकॉनमध्ये पहा.",
                ],
            },
            "cta": {"en": "Contact Agri Officer", "hi": "अधिकारी से पूछें", "mr": "अधिकाऱ्याशी बोला"},
        },
        {
            "id": "govt_schemes",
            "category": "getting_started",
            "icon": "award",
            "route": "/dashboard/schemes",
            "title": {
                "en": "Maharashtra Government Schemes",
                "hi": "सरकारी योजनाएं व सब्सिडी पात्रता",
                "mr": "शासकीय योजना आणि अनुदान पात्रता",
            },
            "tagline": {
                "en": "Automatic eligibility hints based on your saved hectares & crops for Namo Shetkari, Crop Insurance & MahaDBT.",
                "hi": "आपकी जमीन (हेक्टेयर) और फसलों के अनुसार नमो शेतकारी, फसल बीमा और सिंचाई सब्सिडी की जानकारी।",
                "mr": "तुमच्या हेक्टर क्षेत्र व पिकांनुसार नमो शेतकरी, पीक विमा व ठिबक सिंचन अनुदानाची पात्रता माहिती.",
            },
            "steps": {
                "en": [
                    "Save your Land Area (Acres) and Crops in 'My Farm Profile'.",
                    "Open 'Government Schemes' to see matching schemes & land-size eligibility notes.",
                    "Tap 'Apply on Official Portal' to visit MahaDBT / PM-KISAN official site.",
                ],
                "hi": [
                    "'मेरा खेत व प्रोफ़ाइल' में अपनी जमीन (एकड़) और फसलें सेव करें।",
                    "'सरकारी योजनाएं' खोलें और अपनी जमीन के अनुसार पात्रता देखें।",
                    "आवेदन करने के लिए 'आधिकारिक पोर्टल पर आवेदन करें' दबाएं।",
                ],
                "mr": [
                    "'माझे शेत व प्रोफाइल' मध्ये तुमचे क्षेत्र (एकर) व पिके सेव्ह करा.",
                    "'शासकीय योजना' उघडून तुमच्या जमिनीनुसार पात्रता पहा.",
                    "अर्ज करण्यासाठी 'अधिकृत पोर्टलवर अर्ज करा' वर क्लिक करा.",
                ],
            },
            "cta": {"en": "Browse Schemes", "hi": "योजनाएं देखें", "mr": "योजना पहा"},
        },
        {
            "id": "history_logs",
            "category": "getting_started",
            "icon": "history",
            "route": "/dashboard/queries",
            "title": {
                "en": "All Queries & Saved Farm History",
                "hi": "सभी पुराने स्कैन व सलाह इतिहास",
                "mr": "सर्व मागील स्कॅन आणि सल्ला इतिहास",
            },
            "tagline": {
                "en": "Every Disease Scan, Soil Card, AI Chat, Advisory & Officer ticket is saved in your account automatically.",
                "hi": "आपकी हर रोग जांच, मृदा कार्ड रिपोर्ट, AI चैट और अधिकारी की सलाह सुरक्षित सेव रहती है।",
                "mr": "तुमची प्रत्येक रोग तपासणी, मृदा कार्ड, AI प्रश्न व अधिकाऱ्याचा सल्ला कायम सेव्ह राहतो.",
            },
            "steps": {
                "en": [
                    "Open 'All Queries & History' from the sidebar or click 'View All Queries' on Dashboard.",
                    "Filter by Disease Scans, Soil Reports, AI Queries, or Consultations.",
                    "Tap any item to reopen full treatment details and listen again anytime.",
                ],
                "hi": [
                    "मेनू से 'सभी प्रश्न व इतिहास' खोलें।",
                    "रोग स्कैन, मृदा कार्ड, AI प्रश्न या अधिकारी सलाह के हिसाब से फ़िल्टर करें।",
                    "किसी भी रिकॉर्ड पर क्लिक करके पुराना पूरा उपचार दोबारा पढ़ें या सुनें।",
                ],
                "mr": [
                    "मेनूमधून 'सर्व प्रश्न व इतिहास' उघडा.",
                    "रोग स्कॅन, मृदा कार्ड, AI प्रश्न किंवा तज्ज्ञ सल्ला यानुसार फिल्टर करा.",
                    "कोणत्याही नोंदीवर क्लिक करून संपूर्ण उपचार पुन्हा वाचा किंवा ऐका.",
                ],
            },
            "cta": {"en": "Open Saved History", "hi": "इतिहास देखें", "mr": "इतिहास पहा"},
        },
        {
            "id": "farm_profile",
            "category": "getting_started",
            "icon": "user",
            "route": "/dashboard/profile",
            "title": {
                "en": "My Farm Profile & Language Setup",
                "hi": "मेरा खेत, प्रोफ़ाइल और भाषा सेटअप",
                "mr": "माझे शेत, प्रोफाइल आणि भाषा सेटअप",
            },
            "tagline": {
                "en": "Save your Village, Acres, Soil, Irrigation, Preferred APMC & up to 6 Crops once to sync every page.",
                "hi": "अपना गांव, एकड़, मिट्टी, सिंचाई, पसंदीदा मंडी और 6 फसलें एक बार सेव करें और पूरा पोर्टल ऑटो-सिंक करें।",
                "mr": "तुमचे गाव, एकर, माती, सिंचन, आवडती मंडी आणि ६ पिके एकदा सेव्ह करून सर्व पाने आपोआप सिंक करा.",
            },
            "steps": {
                "en": [
                    "Open 'My Farm Profile', confirm your District, Taluka, Village, and preferred Marathi/Hindi/English language.",
                    "Fill Land Area (Acres), Soil Type, Irrigation Source, and Preferred APMC Market.",
                    "Tap up to 6 crops you grow and click 'Save Profile' — Mandi, Advisory, Schemes & Scanner update immediately.",
                ],
                "hi": [
                    "'मेरा खेत व प्रोफ़ाइल' खोलें और अपना जिला, तहसील, गांव और पसंदीदा भाषा चुनें।",
                    "जमीन (एकड़), मिट्टी का प्रकार, सिंचाई और पसंदीदा मंडी भरें।",
                    "अपनी 6 तक फसलें चुनकर 'प्रोफ़ाइल सहेजें' दबाएं — मंडी, सलाह, योजनाएं व स्कैनर तुरंत अपडेट हो जाएंगे।",
                ],
                "mr": [
                    "'माझे शेत व प्रोफाइल' उघडून तुमचा जिल्हा, तालुका, गाव आणि भाषा निवडा.",
                    "जमिनीचे क्षेत्र (एकर), मातीचा प्रकार, सिंचन व आवडती मंडी भरा.",
                    "तुमची ६ पिके निवडून 'प्रोफाइल जतन करा' दाबा — मंडी, सल्ला, योजना व स्कॅनर लगेच अपडेट होतील.",
                ],
            },
            "cta": {"en": "Open My Farm Profile", "hi": "मेरा खेत व प्रोफ़ाइल खोलें", "mr": "माझे शेत व प्रोफाइल उघडा"},
        },
    ]

    faqs_raw: List[Dict[str, Any]] = [
        {
            "id": "faq_illiterate_use",
            "category": "voice_offline",
            "question": {
                "en": "Can a farmer who cannot read or type use KrishiMitra?",
                "hi": "जो किसान भाई पढ़ या टाइप नहीं कर सकते, वे कृषि मित्र कैसे चलाएं?",
                "mr": "ज्या शेतकरी बांधवांना वाचता किंवा टाईप करता येत नाही, ते कृषी मित्र कसे वापरू शकतात?",
            },
            "answer": {
                "en": "Yes! Almost everything works by Camera and Voice: 1) Take a leaf photo in Crop Disease Scanner and tap the Speaker button to hear symptoms and medicine in clear Hindi voice. 2) Open KrishiMitra AI Chat, tap the Microphone icon, and speak your question aloud. 3) Tap the Speaker button on Soil Health, Weather, and Help Guide to listen without reading.",
                "hi": "हाँ, बिल्कुल! लगभग हर काम कैमरा और आवाज़ से हो जाता है: 1) रोग स्कैनर में पत्ती की फोटो खींचें और स्पीकर बटन दबाकर हिंदी में लक्षण व दवा सुनें। 2) AI चैट में माइक दबाकर सीधे बोलकर सवाल पूछें। 3) मृदा स्वास्थ्य कार्ड, मौसम और इस गाइड पेज पर भी स्पीकर से सबकुछ सुना जा सकता है।",
                "mr": "होय, नक्कीच! जवळपास सर्व कामे कॅमेरा आणि आवाजाने होतात: १) रोग स्कॅनरमध्ये पानाचा फोटो काढा आणि स्पीकर बटण दाबून लक्षणे व औषधे आवाजात ऐका. २) AI चॅटमध्ये माइक दाबून थेट बोलून प्रश्न विचारा. ३) मृदा कार्ड, हवामान आणि या मार्गदर्शक पानावरही स्पीकरने सर्व ऐकता येते.",
            },
        },
        {
            "id": "faq_language_switch",
            "category": "getting_started",
            "question": {
                "en": "How do I change the app language to Marathi, Hindi, or English?",
                "hi": "ऐप की भाषा मराठी, हिंदी या अंग्रेजी में कैसे बदलें?",
                "mr": "ॲपची भाषा मराठी, हिंदी किंवा इंग्रजीमध्ये कशी बदलावी?",
            },
            "answer": {
                "en": "Tap the Globe button (English / हिंदी / मराठी) at the top-left of the sidebar (or top-right on mobile). You can also save your Preferred App Language inside My Farm Profile so it stays selected every time you log in.",
                "hi": "ऊपर बाईं ओर (या मोबाइल में ऊपर दाईं ओर) दिए गए ग्लोब बटन (हिंदी / मराठी / English) को दबाकर कभी भी भाषा बदलें। आप 'मेरा खेत व प्रोफ़ाइल' में भी अपनी पसंदीदा भाषा स्थायी रूप से सेव कर सकते हैं।",
                "mr": "वर डावीकडे (किंवा मोबाईलवर वर उजवीकडे) असलेल्या ग्लोब बटणावर (मराठी / हिंदी / English) दाबून कधीही भाषा बदला. 'माझे शेत व प्रोफाइल' मध्येही तुमची पसंतीची भाषा कायम सेव्ह करू शकता.",
            },
        },
        {
            "id": "faq_voice_audio",
            "category": "voice_offline",
            "question": {
                "en": "Why does audio playback read in Google Hindi voice, and what if sound is silent?",
                "hi": "आवाज़ में सलाह कैसे बजती है और अगर आवाज़ न आए तो क्या करें?",
                "mr": "आवाजात सल्ला कसा ऐकू येतो आणि आवाज न आल्यास काय करावे?",
            },
            "answer": {
                "en": "KrishiMitra automatically locks the clear Google हिन्दी (hi-IN) voice across all pages for reliable pronunciation. If you don't hear audio, check that phone/PC media volume is up and use Google Chrome or Edge browser (some offline browsers don't include built-in speech voices).",
                "hi": "कृषि मित्र पूरे पोर्टल पर स्पष्ट Google हिन्दी (hi-IN) आवाज़ अपने-आप चुनता है। अगर आवाज़ न सुनाई दे, तो मोबाइल/कंप्यूटर का मीडिया वॉल्यूम बढ़ाएं और Google Chrome या Microsoft Edge ब्राउज़र में खोलें।",
                "mr": "कृषी मित्र सर्व पानांवर स्पष्ट Google हिन्दी (hi-IN) आवाज आपोआप निवडतो. आवाज येत नसल्यास फोनचा मीडिया व्हॉल्यूम तपासा आणि Google Chrome किंवा Edge ब्राउझर वापरा.",
            },
        },
        {
            "id": "faq_cost",
            "category": "getting_started",
            "question": {
                "en": "Is KrishiMitra free to use for farmers?",
                "hi": "क्या कृषि मित्र किसानों के लिए बिल्कुल मुफ्त है?",
                "mr": "कृषी मित्र शेतकऱ्यांसाठी पूर्णपणे मोफत आहे का?",
            },
            "answer": {
                "en": "Yes. Farmer registration, Disease Scanning, Live Weather, APMC Mandi Prices, Soil Card OCR, Crop Advisory, AI Chat, Schemes Guide, and Profile Sync are 100% free for farmers.",
                "hi": "हाँ। किसानों के लिए पंजीकरण, फसल रोग जांच, ताजा मौसम, APMC मंडी भाव, मृदा कार्ड स्कैन, फसल सलाह, AI चैट और सरकारी योजनाओं की जानकारी 100% मुफ्त है।",
                "mr": "होय. शेतकऱ्यांसाठी नोंदणी, रोग तपासणी, थेट हवामान, APMC बाजारभाव, मृदा कार्ड OCR, पीक सल्ला, AI चॅट आणि योजनांची माहिती १००% मोफत आहे.",
            },
        },
        {
            "id": "faq_uncertain_scan",
            "category": "disease",
            "question": {
                "en": f"Why did Crop Disease Scanner say 'Uncertain' instead of giving a random disease name?",
                "hi": "रोग स्कैनर ने गलत नाम बताने के बजाय 'अनिश्चित (Uncertain)' क्यों दिखाया?",
                "mr": "रोग स्कॅनरने अंदाजे नाव देण्याऐवजी 'अनिश्चित (Uncertain)' का दाखवले?",
            },
            "answer": {
                "en": f"For farmer safety, KrishiMitra enforces a strict {confidence_pct}% confidence gate. If a photo is blurry, too dark, shows multiple overlapping backgrounds, or is not a leaf/plant symptom, the system refuses to guess wrong medicine. Simply click a sharper close-up photo in daylight, select your Crop name from the top bar, or escalate to an Agricultural Officer.",
                "hi": f"किसान की सुरक्षा के लिए कृषि मित्र में {confidence_pct}% सटीकता का कड़ा नियम है। यदि फोटो धुंधली हो, अंधेरा हो, या पत्ती साफ न दिख रही हो, तो सिस्टम गलत दवा का अंदाजा नहीं लगाता। दिन के उजाले में पत्ती की साफ पास से फोटो लें या ऊपर फसल का नाम चुनकर दोबारा स्कैन करें।",
                "mr": f"शेतकऱ्यांच्या सुरक्षिततेसाठी कृषी मित्रमध्ये {confidence_pct}% खात्रीचा नियम आहे. फोटो धूसर असल्यास, अंधार असल्यास किंवा पान स्पष्ट नसल्यास चुकीच्या औषधाचा अंदाज दिला जात नाही. उजेडात पानाचा जवळून स्पष्ट फोटो काढा किंवा पिकाचे नाव निवडून पुन्हा तपासा.",
            },
        },
        {
            "id": "faq_supported_crops",
            "category": "disease",
            "question": {
                "en": f"Which {crops_count} crops are supported in Disease Scanner & Crop Advisory?",
                "hi": f"रोग स्कैनर और फसल सलाह में कौन-सी {crops_count} फसलें शामिल हैं?",
                "mr": f"रोग स्कॅनर आणि पीक सल्ल्यामध्ये कोणती {crops_count} पिके उपलब्ध आहेत?",
            },
            "answer": {
                "en": "Major Maharashtra horticulture & field crops including Orange (Nagpur Santra), Mosambi, Lemon, Grape, Banana, Pomegranate, Mango, Guava, Custard Apple, Papaya, Chikoo, Cotton, Soybean, Sugarcane, Onion, Tomato, Potato, Chilli, Turmeric, Ginger, Jowar, Bajra, Wheat, Rice, Maize, Groundnut, Chickpea, Tur (Pigeonpea), Moong, Urad, and more. You can search all 39 crops in Profile and Disease Scanner.",
                "hi": "इसमें संतरा, मौसंबी, नींबू, अंगूर, केला, अनार, आम, अमरूद, सीताफल, पपीता, चीकू, कपास, सोयाबीन, गन्ना, प्याज, टमाटर, आलू, मिर्च, हल्दी, अदरक, ज्वार, बाजरा, गेहूं, धान, मक्का, मूंगफली, चना, अरहर (तूर), मूंग, उड़द आदि सभी 39 प्रमुख फसलें शामिल हैं।",
                "mr": "यात संत्रा, मोसंबी, लिंबू, द्राक्ष, केळी, डाळिंब, आंबा, पेरू, सीताफळ, पपई, चिकू, कापूस, सोयाबीन, ऊस, कांदा, टोमॅटो, बटाटा, मिरची, हळद, आले, ज्वारी, बाजरी, गहू, भात, मका, भुईमूग, हरभरा, तूर, मूग, उडीद अशी ३९ प्रमुख पिके समाविष्ट आहेत.",
            },
        },
        {
            "id": "faq_gps_pc_vs_mobile",
            "category": "weather",
            "question": {
                "en": "Why is GPS location super accurate on Mobile, while PC/Laptop sometimes shows another city?",
                "hi": "मोबाइल पर लोकेशन एकदम सही आती है, लेकिन लैपटॉप/PC पर कभी-कभी अलग शहर क्यों दिखता है?",
                "mr": "मोबाईलवर लोकेशन अचूक येते, पण लॅपटॉप/PC वर कधीकधी वेगळे शहर का दिसते?",
            },
            "answer": {
                "en": "Mobile phones have a hardware GPS chip accurate within 10–50 meters. Desktop PCs and laptops without GPS estimate location using internet ISP towers, which can point to a nearby city. On PC, simply save your District, Taluka, and Village once in 'My Farm Profile' or select them on Weather page — KrishiMitra locks exact village coordinates automatically!",
                "hi": "मोबाइल फोन में असली GPS चिप होती है जो 10–50 मीटर तक सही स्थान पकड़ती है। PC/लैपटॉप में GPS नहीं होने से इंटरनेट टावर के कारण शहर बदल सकता है। PC पर बस 'मेरा खेत व प्रोफ़ाइल' में अपना जिला, तहसील और गांव सेव कर दें — मौसम हमेशा आपके सही गांव का ही दिखेगा!",
                "mr": "मोबाईलमध्ये GPS चिप असल्यामुळे १०–५० मीटरपर्यंत अचूक ठिकाण मिळते. PC/लॅपटॉपवर GPS नसल्याने इंटरनेट नेटवर्कनुसार जवळचे शहर दिसू शकते. PC वर 'माझे शेत व प्रोफाइल' मध्ये तुमचा जिल्हा, तालुका व गाव एकदा सेव्ह करा — त्यानंतर हवामान नेहमी तुमच्या अचूक गावाचेच दिसेल!",
            },
        },
        {
            "id": "faq_spray_window",
            "category": "weather",
            "question": {
                "en": "What does 'Safe Spray Window' mean in Weather Forecast?",
                "hi": "मौसम पेज पर 'सुरक्षित छिड़काव समय (Spray Window)' का क्या मतलब है?",
                "mr": "हवामान पानावर 'सुरक्षित फवारणी वेळ (Spray Window)' म्हणजे काय?",
            },
            "answer": {
                "en": "Spraying pesticides or foliar fertilizers during high wind (>15 km/h), upcoming rain, or harsh midday heat wastes costly chemicals and reduces effectiveness. Safe Spray Window checks live hourly rain probability, wind speed, and humidity to tell you the best morning/evening hours to spray.",
                "hi": "तेज हवा, आने वाली बारिश या कड़ी धूप में कीटनाशक छिड़कने से दवा बह जाती है या उड़ जाती है। 'सुरक्षित छिड़काव समय' बारिश, हवा की गति और नमी देखकर बताता है कि सुबह या शाम कब दवा छिड़कना सबसे असरदार होगा।",
                "mr": "जोरदार वारा, पावसाची शक्यता किंवा कडक उन्हात फवारणी केल्यास महागडे औषध वाया जाते. 'सुरक्षित फवारणी वेळ' पाऊस, वाऱ्याचा वेग व आर्द्रता तपासून सकाळी किंवा संध्याकाळी कधी फवारणी करावी हे सांगते.",
            },
        },
        {
            "id": "faq_mandi_markets",
            "category": "mandi",
            "question": {
                "en": "Why do only active APMC markets appear for today's date in Mandi Prices?",
                "hi": "मंडी भाव में कुछ ही बाजार या तारीखें क्यों दिखती हैं?",
                "mr": "बाजारभावामध्ये काही ठराविक बाजार समित्यांचेच दर का दिसतात?",
            },
            "answer": {
                "en": "KrishiMitra shows ONLY genuine, verified Agmarknet / govt APMC arrivals — zero fake or estimated numbers. If an APMC market had a holiday or no lot arrival reported on govt servers today, only markets with real recorded transactions and latest available arrivals are shown.",
                "hi": "कृषि मित्र केवल असली और सत्यापित सरकारी Agmarknet मंडी भाव ही दिखाता है — कोई भी नकली या अनुमानित भाव नहीं। जिस दिन किसी मंडी में छुट्टी हो या आवक दर्ज न हुई हो, उस दिन केवल उन्हीं मंडियों के रेट दिखते हैं जहाँ असली खरीद-बिक्री हुई हो।",
                "mr": "कृषी मित्र फक्त खरी आणि अधिकृत Agmarknet बाजारभावाचीच माहिती दाखवतो — कोणतेही खोटे किंवा अंदाजे दर नाहीत. ज्या दिवशी एखाद्या बाजाराला सुट्टी असते किंवा आवक नसते, तेव्हा फक्त व्यवहार झालेल्याच बाजारांचे भाव दिसतात.",
            },
        },
        {
            "id": "faq_profile_sync",
            "category": "soil",
            "question": {
                "en": "How does saving 'My Farm Profile' help the other pages automatically?",
                "hi": "'मेरा खेत व प्रोफ़ाइल' भरने से बाकी सभी पेज कैसे स्मार्ट हो जाते हैं?",
                "mr": "'माझे शेत व प्रोफाइल' भरल्यावर इतर सर्व पाने आपोआप कशी अपडेट होतात?",
            },
            "answer": {
                "en": "Once you save your District/Village, Acres, Soil Type, Irrigation, Preferred APMC, and up to 6 Crops: Crop Advisory computes total fertilizer kg for your exact acreage; Schemes checks land eligibility; Mandi highlights your crops & preferred market; Disease Scanner pins your crops on top; and Weather locks your village forecast.",
                "hi": "जब आप अपना गांव, एकड़ जमीन, मिट्टी का प्रकार, सिंचाई, पसंदीदा मंडी और 6 फसलें सेव करते हैं: तो फसल अनुशंसा पूरे खेत के कुल खाद किग्रा जोड़ती है, योजनाएं जमीन की पात्रता दिखाती हैं, मंडी में आपकी फसलें ऊपर आती हैं और मौसम आपके गांव का सेट रहता है।",
                "mr": "तुम्ही गाव, एकर क्षेत्र, मातीचा प्रकार, सिंचन, आवडती मंडी आणि ६ पिके सेव्ह केल्यावर: पीक सल्ला एकूण शेताचे खत मोजतो; योजना जमिनीनुसार पात्रता दाखवतात; मंडीत तुमची पिके वर दिसतात आणि हवामान तुमच्या गावाचे राहते.",
            },
        },
        {
            "id": "faq_install_pwa",
            "category": "voice_offline",
            "question": {
                "en": "How do I install KrishiMitra like a mobile app on Android or iPhone?",
                "hi": "एंड्रॉइड या आईफोन में कृषि मित्र को मोबाइल ऐप की तरह कैसे इंस्टॉल करें?",
                "mr": "अँड्रॉइड किंवा आयफोनवर कृषी मित्र मोबाईल ॲपसारखे कसे इंस्टॉल करावे?",
            },
            "answer": {
                "en": "On Android Chrome: tap the 3 dots (⋮) at top-right -> tap 'Add to Home screen' / 'Install app'. On iPhone Safari: tap the Share button -> 'Add to Home Screen'. An icon will appear on your phone home screen just like a Play Store app.",
                "hi": "Android Chrome में ऊपर दाईं ओर 3 बिंदु (⋮) दबाएं -> 'Add to Home screen' या 'Install app' चुनें। iPhone Safari में Share बटन -> 'Add to Home Screen' दबाएं। आपके फोन की स्क्रीन पर सीधा ऐप आइकन बन जाएगा।",
                "mr": "Android Chrome मध्ये वर उजवीकडे ३ टिंब (⋮) दाबा -> 'Add to Home screen' किंवा 'Install app' निवडा. iPhone Safari मध्ये Share -> 'Add to Home Screen' दाबा. तुमच्या फोनवर थेट ॲप आयकॉन तयार होईल.",
            },
        },
        {
            "id": "faq_helpline",
            "category": "getting_started",
            "question": {
                "en": "What is the official Kisan Helpline number if I want to talk by phone call?",
                "hi": "अगर मुझे फोन कॉल पर बात करके मदद चाहिए तो सरकारी किसान हेल्पलाइन नंबर क्या है?",
                "mr": "फोन कॉलद्वारे शेतीबाबत मदत हवी असल्यास अधिकृत किसान हेल्पलाइन नंबर कोणता आहे?",
            },
            "answer": {
                "en": "You can call the Government of India Toll-Free Kisan Call Centre at 1800-180-1551 (6 AM to 10 PM daily, 7 days a week) in Marathi or Hindi, or submit a ticket inside KrishiMitra's 'Expert Consultation' desk.",
                "hi": "आप भारत सरकार के टोल-फ्री किसान कॉल सेंटर नंबर 1800-180-1551 पर रोजाना सुबह 6 से रात 10 बजे तक मुफ्त कॉल करके मराठी या हिंदी में बात कर सकते हैं, या ऐप में 'विशेषज्ञ सलाह' से प्रश्न भेज सकते हैं।",
                "mr": "तुम्ही भारत सरकारच्या टोल-फ्री किसान कॉल सेंटर १८००-१८०-१५५१ वर दररोज सकाळी ६ ते रात्री १० पर्यंत मोफत कॉल करून मराठी किंवा हिंदीत बोलू शकता, किंवा ॲपमधील 'तज्ज्ञांचा सल्ला' मध्ये प्रश्न पाठवू शकता.",
            },
        },
    ]

    photo_tips_raw = {
        "do": {
            "en": [
                "Click photos in natural outdoor daylight (avoid dark evening shadows).",
                "Hold phone 15–25 cm away so the leaf spots or Soil Card table fill the frame clearly.",
                "Keep hands steady for 1 second before tapping capture so text/spots aren't blurry.",
                "For best leaf diagnosis accuracy, include 1–2 symptomatic leaves against a plain background.",
            ],
            "hi": [
                "फोटो हमेशा दिन के साफ उजाले में लें (रात या छाया में नहीं)।",
                "फोन को पत्ती या मृदा कार्ड से 15–25 सेमी दूर रखकर साफ फोकस करें।",
                "फोटो खींचते समय हाथ स्थिर रखें ताकि अक्षर या धब्बे धुंधले न हों।",
                "पत्ती के रोग की सटीक पहचान के लिए 1–2 प्रभावित पत्तियां पास से दिखाएं।",
            ],
            "mr": [
                "फोटो नेहमी दिवसाच्या स्वच्छ उजेडात काढा (सावली किंवा अंधारात टाळा).",
                "फोन पान किंवा मृदा कार्डापासून १५–२५ सेंमी अंतरावर धरून स्पष्ट फोकस करा.",
                "फोटो काढताना हात स्थिर ठेवा जेणेकरून डाग किंवा अक्षरे धूसर होणार नाहीत.",
                "अचूक निदानासाठी १–२ बाधित पाने साध्या पार्श्वभूमीवर जवळून दाखवा.",
            ],
        },
        "dont": {
            "en": [
                "Do not upload blurry, shaken, or far-away whole-field landscape photos for leaf scanning.",
                "Avoid strong camera flash glare directly over shiny wet leaves or laminated Soil Cards.",
                "Do not cover Soil Health Card N-P-K numbers with fingers while capturing.",
            ],
            "hi": [
                "पत्ती जांच के लिए दूर से पूरे खेत की धुंधली फोटो न डालें।",
                "लैमिनेटेड मृदा कार्ड या गीली पत्ती पर सीधी फ्लैश चमक न पड़ने दें।",
                "मृदा कार्ड की फोटो लेते समय N-P-K वाले अंक उंगलियों से न ढकें।",
            ],
            "mr": [
                "पान तपासणीसाठी दुरून पूर्ण शेताचा धूसर फोटो टाकू नका.",
                "लॅमिनेटेड मृदा कार्ड किंवा ओल्या पानांवर थेट फ्लॅशची चमक पडू देऊ नका.",
                "मृदा कार्डाचा फोटो घेताना N-P-K चे आकडे बोटांखाली झाकले जाणार नाहीत याची काळजी घ्या.",
            ],
        },
    }

    category_clean = (category or "all").strip().lower()
    query_clean = (q or "").strip().lower()

    quick_start = []
    for item in quick_start_raw:
        title = _pick(item["title"], resolved_lang)
        desc = _pick(item["desc"], resolved_lang)
        quick_start.append({
            "step": item["step"],
            "icon": item["icon"],
            "route": item["route"],
            "title": title,
            "desc": desc,
            "cta": _pick(item["cta"], resolved_lang),
            "audio_script": f"{title}. {desc}",
        })

    feature_manuals = []
    for item in manuals_raw:
        if category_clean != "all" and item["category"] != category_clean:
            continue
        title = _pick(item["title"], resolved_lang)
        tagline = _pick(item["tagline"], resolved_lang)
        steps = item["steps"].get(resolved_lang) or item["steps"]["en"]
        searchable = f"{title} {tagline} {' '.join(steps)}".lower()
        if query_clean and query_clean not in searchable:
            continue
        feature_manuals.append({
            "id": item["id"],
            "category": item["category"],
            "icon": item["icon"],
            "route": item["route"],
            "title": title,
            "tagline": tagline,
            "steps": steps,
            "cta": _pick(item["cta"], resolved_lang),
            "audio_script": f"{title}. {tagline} " + " ".join(
                f"{idx + 1}: {st}" for idx, st in enumerate(steps)
            ),
        })

    faqs = []
    for item in faqs_raw:
        if category_clean != "all" and item["category"] != category_clean:
            continue
        question = _pick(item["question"], resolved_lang)
        answer = _pick(item["answer"], resolved_lang)
        if query_clean and query_clean not in f"{question} {answer}".lower():
            continue
        faqs.append({
            "id": item["id"],
            "category": item["category"],
            "question": question,
            "answer": answer,
            "audio_script": f"{question} {answer}",
        })

    categories = [
        {"id": "all", "label": {"mr": "सर्व विषय", "hi": "सभी विषय", "en": "All Topics"}[resolved_lang]},
        {"id": "getting_started", "label": {"mr": "सुरुवात व प्रोफाइल", "hi": "शुरुआत व प्रोफ़ाइल", "en": "Getting Started"}[resolved_lang]},
        {"id": "voice_offline", "label": {"mr": "आवाज व मोबाईल ॲप", "hi": "आवाज़ व मोबाइल ऐप", "en": "Voice & Mobile App"}[resolved_lang]},
        {"id": "disease", "label": {"mr": "पीक रोग स्कॅनर", "hi": "रोग स्कैनर", "en": "Disease Scanner"}[resolved_lang]},
        {"id": "weather", "label": {"mr": "हवामान व GPS", "hi": "मौसम व GPS", "en": "Weather & GPS"}[resolved_lang]},
        {"id": "mandi", "label": {"mr": "APMC बाजारभाव", "hi": "मंडी भाव", "en": "Mandi Prices"}[resolved_lang]},
        {"id": "soil", "label": {"mr": "माती व पीक सल्ला", "hi": "मिट्टी व फसल सलाह", "en": "Soil & Advisory"}[resolved_lang]},
    ]

    full_intro_audio = " ".join(q["audio_script"] for q in quick_start)

    return {
        "lang": resolved_lang,
        "platform_specs": {
            "districts_covered": districts_count,
            "supported_crops": crops_count,
            "disease_classes": disease_classes_count,
            "confidence_threshold_pct": confidence_pct,
            "kisan_call_centre": kisan_helpline,
            "user_district": district_display,
            "agro_zone": agro_zone_display,
            "dominant_soil": dominant_soil_display,
        },
        "full_intro_audio": full_intro_audio,
        "quick_start_steps": quick_start,
        "categories": categories,
        "feature_manuals": feature_manuals,
        "faqs": faqs,
        "photo_tips": {
            "do": photo_tips_raw["do"].get(resolved_lang) or photo_tips_raw["do"]["en"],
            "dont": photo_tips_raw["dont"].get(resolved_lang) or photo_tips_raw["dont"]["en"],
        },
    }
