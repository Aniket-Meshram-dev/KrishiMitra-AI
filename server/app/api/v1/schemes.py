from fastapi import APIRouter, Header, Query
from typing import Optional, List
from server.app.schemas.schemes import SchemesResponse, SchemeItem

router = APIRouter(prefix="/schemes", tags=["Agricultural Government Schemes"])

def _resolve_lang(accept_language: Optional[str] = None, lang: Optional[str] = None) -> str:
    if lang in ("mr", "hi", "en"):
        return lang
    if accept_language:
        al = accept_language.lower().strip()
        if al.startswith("mr"):
            return "mr"
        if al.startswith("hi"):
            return "hi"
        if al.startswith("en"):
            return "en"
    return "en"

SCHEMES_RAW = [
    {
        "id": "namo_shetkari",
        "category": "income",
        "name_en": "Namo Shetkari Mahasanman Nidhi Yojana",
        "name_mr": "नमो शेतकरी महासन्मान निधी योजना",
        "name_hi": "नमो शेतकारी महासम्मान निधि योजना",
        "department": {
            "mr": "कृषी विभाग, महाराष्ट्र शासन",
            "hi": "कृषि विभाग, महाराष्ट्र सरकार",
            "en": "Department of Agriculture, Govt. of Maharashtra"
        },
        "benefits": {
            "mr": "शेतकऱ्यांच्या बँक खात्यात दरवर्षी ६,००० रुपयांचे थेट अर्थसहाय्य तीन हप्त्यांमध्ये (प्रत्येकी २,००० रुपये). पीएम-किसान योजनेसह एकूण १२,००० रुपये वार्षिक लाभ.",
            "hi": "किसानों के बैंक खातों में प्रति वर्ष ६,००० रुपये की प्रत्यक्ष वित्तीय सहायता तीन किस्तों में। पीएम-किसान के साथ कुल १२,००० रुपये वार्षिक लाभ।",
            "en": "Financial assistance of ₹6,000 per year directly into farmer bank accounts in three equal installments of ₹2,000, added over PM-Kisan (Total ₹12,000/yr)."
        },
        "eligibility": {
            "mr": "महाराष्ट्रातील पीएम-किसान योजनेसाठी पात्र असलेले सर्व जमीनधारक शेतकरी.",
            "hi": "महाराष्ट्र में पीएम-किसान योजना के पात्र सभी भूमिधारक किसान।",
            "en": "All landholding farmers eligible under PM-Kisan residing in Maharashtra."
        },
        "target_crops": {
            "mr": ["सर्व पिके", "अन्नधान्य", "कडधान्ये", "फळबागा", "नगदी पिके"],
            "hi": ["सभी फसलें", "खाद्यान्न", "दलहन", "बागवानी", "नकदी फसलें"],
            "en": ["All Crops", "Food grains", "Pulses", "Horticulture", "Cash crops"]
        },
        "subsidy_amount": {
            "mr": "₹६,००० / वर्ष (राज्य शासन)",
            "hi": "₹६,००० / वर्ष (राज्य सरकार)",
            "en": "₹6,000 / year (State contribution)"
        },
        "application_portal": "https://mahadbt.maharashtra.gov.in"
    },
    {
        "id": "pm_kisan",
        "category": "income",
        "name_en": "Pradhan Mantri Kisan Samman Nidhi",
        "name_mr": "पंतप्रधान किसान सन्मान निधी",
        "name_hi": "प्रधानमंत्री किसान सम्मान निधि",
        "department": {
            "mr": "कृषी व शेतकरी कल्याण मंत्रालय, भारत सरकार",
            "hi": "कृषि एवं किसान कल्याण मंत्रालय, भारत सरकार",
            "en": "Ministry of Agriculture & Farmers Welfare, Govt of India"
        },
        "benefits": {
            "mr": "देशातील सर्व पात्र शेतकरी कुटुंबांना प्रतिवर्षी ६,००० रुपयांचे उत्पन्न सहाय्य तीन समान हप्त्यांमध्ये थेट बँक खात्यात.",
            "hi": "देश के सभी पात्र किसान परिवारों को प्रति वर्ष ६,००० रुपये की आय सहायता तीन समान किस्तों में प्रत्यक्ष बैंक खाते में।",
            "en": "Income support of ₹6,000 per year in 3 equal installments to all landholding farmer families across India."
        },
        "eligibility": {
            "mr": "स्वतःच्या नावावर लागवडीयोग्य शेतजमीन असणारे अल्प व अत्यल्प भूधारक शेतकरी.",
            "hi": "अपने नाम पर कृषि योग्य भूमि रखने वाले लघु और सीमांत किसान परिवार।",
            "en": "Small and marginal landholder farmer families with cultivable land in their name."
        },
        "target_crops": {
            "mr": ["सर्व पिके"],
            "hi": ["सभी फसलें"],
            "en": ["All Crops"]
        },
        "subsidy_amount": {
            "mr": "₹६,००० / वर्ष (केंद्र शासन)",
            "hi": "₹६,००० / वर्ष (केंद्र सरकार)",
            "en": "₹6,000 / year (Central contribution)"
        },
        "application_portal": "https://pmkisan.gov.in"
    },
    {
        "id": "pmfby_one_rupee",
        "category": "insurance",
        "name_en": "One Rupee Crop Insurance Scheme",
        "name_mr": "एक रुपयात पीक विमा योजना",
        "name_hi": "एक रुपये में फसल बीमा योजना",
        "department": {
            "mr": "कृषी विभाग, महाराष्ट्र शासन",
            "hi": "कृषि विभाग, महाराष्ट्र सरकार",
            "en": "Govt. of Maharashtra / Agriculture Dept"
        },
        "benefits": {
            "mr": "अवेळी पाऊस, दुष्काळ, कीड-रोग आणि काढणीनंतरच्या नुकसानीपासून सर्वंकष पीक विमा संरक्षण. शेतकऱ्याला केवळ १ रुपया नाममात्र शुल्क भरावे लागते; उर्वरित हप्ता शासन भरते.",
            "hi": "बेमौसम बारिश, सूखा, कीट प्रकोप और कटाई उपरांत नुकसान से फसल सुरक्षा। किसान को केवल १ रुपया टोकन देना होता है; शेष प्रीमियम सरकार देती है।",
            "en": "Comprehensive crop insurance coverage against unseasonal rains, drought, pest attacks, and post-harvest losses. Farmers pay only ₹1 token fee."
        },
        "eligibility": {
            "mr": "अधिसूचित महसूल मंडळात अधिसूचित पिके घेणारे महाराष्ट्रातील सर्व शेतकरी.",
            "hi": "अधिसूचित क्षेत्रों में अधिसूचित फसलें उगाने वाले महाराष्ट्र के सभी किसान।",
            "en": "All farmers cultivating notified crops in notified insurance units of Maharashtra."
        },
        "target_crops": {
            "mr": ["कापूस", "सोयाबीन", "मका", "तूर", "द्राक्ष", "डाळिंब"],
            "hi": ["कपास", "सोयाबीन", "मक्का", "अरहर", "अंगूर", "अनार"],
            "en": ["Cotton", "Soybean", "Maize", "Pigeonpeas", "Grapes", "Pomegranate"]
        },
        "subsidy_amount": {
            "mr": "१००% विमा हप्ता अनुदान (केवळ ₹१ शुल्क)",
            "hi": "१००% प्रीमियम सब्सिडी (केवल ₹१ टोकन)",
            "en": "100% Premium Subsidized (Except ₹1 token)"
        },
        "application_portal": "https://pmfby.gov.in"
    },
    {
        "id": "magel_tyala_shet_tale",
        "category": "irrigation",
        "name_en": "Farm Pond On Demand Scheme",
        "name_mr": "मागेल त्याला शेततळे योजना",
        "name_hi": "मांगने पर खेत तालाब योजना",
        "department": {
            "mr": "जलसंधारण व कृषी विभाग, महाराष्ट्र शासन",
            "hi": "जल संरक्षण एवं कृषि विभाग, महाराष्ट्र सरकार",
            "en": "Water Conservation & Agriculture Dept, Maharashtra"
        },
        "benefits": {
            "mr": "पावसाचे पाणी साठवण्यासाठी आणि दुष्काळी काळात संरक्षित सिंचन मिळवण्यासाठी शेततळे खोदणे व प्लास्टिक अस्तरीकरणासाठी ₹५०,००० ते ₹७५,००० पर्यंत थेट अनुदान.",
            "hi": "खेत में वर्षा जल संचयन और सूखे के समय संरक्षित सिंचाई के लिए तालाब निर्माण व प्लास्टिक अस्तर हेतु ₹५०,००० से ₹७५,००० तक प्रत्यक्ष अनुदान।",
            "en": "Direct subsidy of up to ₹50,000 to ₹75,000 for constructing on-farm rain harvesting farm ponds with plastic lining."
        },
        "eligibility": {
            "mr": "किमान ०.६० हेक्टर (दीड एकर) जमीन असणारे शेतकरी.",
            "hi": "न्यूनतम ०.६० हेक्टेयर (१.५ एकड़) कृषि भूमि वाले किसान।",
            "en": "Farmer must hold minimum 0.60 hectare (1.5 acre) cultivable land."
        },
        "target_crops": {
            "mr": ["द्राक्ष", "डाळिंब", "संत्रा", "केळी", "भाजीपाला"],
            "hi": ["अंगूर", "अनार", "संतरा", "केला", "सब्जियां"],
            "en": ["Grape", "Pomegranate", "Orange", "Banana", "Vegetables"]
        },
        "subsidy_amount": {
            "mr": "₹७५,००० पर्यंत प्रति शेततळे",
            "hi": "₹७५,००० तक प्रति खेत तालाब",
            "en": "Up to ₹75,000 per farm pond"
        },
        "application_portal": "https://mahadbt.maharashtra.gov.in"
    },
    {
        "id": "smam_mechanization",
        "category": "machinery",
        "name_en": "Sub-Mission on Agricultural Mechanization",
        "name_mr": "कृषी यांत्रिकीकरण उप-अभियान",
        "name_hi": "कृषि यंत्रीकरण उप-अभियान",
        "department": {
            "mr": "कृषी यांत्रिकीकरण विभाग, महाराष्ट्र शासन",
            "hi": "कृषि यंत्रीकरण प्रभाग, महाराष्ट्र सरकार",
            "en": "Govt. of Maharashtra Agriculture Mechanization Division"
        },
        "benefits": {
            "mr": "ट्रॅक्टर, रोटाव्हेटर, पॉवर टिलर, ड्रोन फवारणी यंत्र आणि काढणीपश्चात प्रतवारी यंत्रांच्या खरेदीवर थेट शासकीय अनुदान.",
            "hi": "ट्रैक्टर, रोटावेटर, पावर टिलर, ड्रोन स्प्रेयर और फसल कटाई उपरांत ग्रेडिंग मशीनों की खरीद पर प्रत्यक्ष सरकारी अनुदान।",
            "en": "Subsidy on purchase of tractors, rotavators, power tillers, drone sprayers, and post-harvest machinery."
        },
        "eligibility": {
            "mr": "महाराष्ट्रातील वैयक्तिक शेतकरी, शेतकरी उत्पादक कंपन्या (FPO) आणि बचत गट.",
            "hi": "महाराष्ट्र के व्यक्तिगत किसान, किसान उत्पादक संगठन (FPO) और स्वयं सहायता समूह।",
            "en": "Individual farmers, FPOs, and Self-Help Groups in Maharashtra."
        },
        "target_crops": {
            "mr": ["सर्व कृषी व फलोत्पादन पिके"],
            "hi": ["सभी कृषि व बागवानी फसलें"],
            "en": ["Field and horticultural crops"]
        },
        "subsidy_amount": {
            "mr": "यंत्रांच्या किमतीच्या ४०% ते ५०% अनुदान",
            "hi": "मशीन लागत का ४०% से ५०% अनुदान",
            "en": "40% to 50% of machine cost"
        },
        "application_portal": "https://mahadbt.maharashtra.gov.in"
    },
    {
        "id": "pocra_nanaji_deshmukh",
        "category": "irrigation",
        "name_en": "Nanaji Deshmukh Krishi Sanjeevani Prakalp",
        "name_mr": "नानाजी देशमुख कृषी संजीवनी प्रकल्प",
        "name_hi": "नानाजी देशमुख कृषि संजीवनी परियोजना",
        "department": {
            "mr": "जागतिक बँक व महाराष्ट्र शासन संयुक्त उपक्रम",
            "hi": "विश्व बैंक एवं महाराष्ट्र सरकार संयुक्त पहल",
            "en": "World Bank & Govt of Maharashtra Joint Initiative"
        },
        "benefits": {
            "mr": "हवामान अनुकूल शेतीसाठी ठिबक, तुषार सिंचन, शेडनेट गृह, पॉलीहाऊस, शेततळे आणि सामूहिक जलवितरण व्यवस्था यावर थेट अनुदान सहाय्य.",
            "hi": "जलवायु अनुकूल खेती हेतु ड्रिप, स्प्रिंकलर, शेडनेट हाउस, पॉलीहाउस और खेत तालाब पर प्रत्यक्ष अनुदान सहायता।",
            "en": "Direct climate-resilient assistance for drip/sprinkler installation, shade net houses, polyhouses, and farm ponds."
        },
        "eligibility": {
            "mr": "मराठवाडा आणि विदर्भातील ५,१४२ दुष्काळग्रस्त व क्षारपड गावांमधील शेतकरी.",
            "hi": "मराठवाड़ा और विदर्भ के ५,१४२ सूखाग्रस्त गांवों के किसान।",
            "en": "Farmers in 5,142 drought-prone and salinity-affected villages across Marathwada and Vidarbha."
        },
        "target_crops": {
            "mr": ["कापूस", "सोयाबीन", "हरभरा", "भाजीपाला", "फळबागा"],
            "hi": ["कपास", "सोयाबीन", "चना", "सब्जियां", "बागवानी"],
            "en": ["Cotton", "Soybean", "Gram", "Vegetables", "Orchards"]
        },
        "subsidy_amount": {
            "mr": "लहान शेतकऱ्यांसाठी ७५% पर्यंत अनुदान",
            "hi": "लघु किसानों हेतु ७५% तक अनुदान",
            "en": "Up to 75% for small/marginal farmers"
        },
        "application_portal": "https://mahapocra.gov.in"
    },
    {
        "id": "bhausaheb_fundkar_phalbag",
        "category": "horticulture",
        "name_en": "Bhausaheb Fundkar Fruit Orchard Plantation Scheme",
        "name_mr": "भाऊसाहेब फुंडकर फळबाग लागवड योजना",
        "name_hi": "भाऊसाहेब फुंडकर फलोद्यान रोपण योजना",
        "department": {
            "mr": "फलोत्पादन संचालनालय, कृषी विभाग महाराष्ट्र",
            "hi": "बागवानी निदेशालय, कृषि विभाग महाराष्ट्र",
            "en": "Directorate of Horticulture, Govt. of Maharashtra"
        },
        "benefits": {
            "mr": "संत्रा, मोसंबी, लिंबू, डाळिंब, आंबा व पेरू या बहुवार्षिक फळबाग लागवडीसाठी खड्डे खोदणे, रोपे, ठिबक सिंचन व पीक संरक्षणासाठी ३ वर्षांत १००% अनुदान (५०% + ३०% + २०%).",
            "hi": "संतरा, मौसंबी, नींबू, अनार, आम और अमरूद बागवानी लगाने के लिए पौधे, गड्ढे और संरक्षण हेतु ३ वर्षों में १००% सरकारी अनुदान (५०% + ३०% + २०%)।",
            "en": "100% phased government subsidy over 3 years (50% + 30% + 20%) for planting certified perennial fruit orchards including Nagpur Santra Orange, Mosambi, Lemon, Pomegranate, Mango & Guava."
        },
        "eligibility": {
            "mr": "महाराष्ट्रातील स्वतःच्या नावावर ७/१२ असणारे शेतकरी (किमान ०.१० ते कमाल ६ हेक्टर क्षेत्रापर्यंत).",
            "hi": "महाराष्ट्र के ७/१२ भूमिधारक किसान (न्यूनतम ०.१० से अधिकतम ६ हेक्टेयर क्षेत्र तक)।",
            "en": "Landholding farmers in Maharashtra with valid 7/12 extract (0.10 ha to 6.0 ha eligible)."
        },
        "target_crops": {
            "mr": ["संत्रा", "मोसंबी", "लिंबू", "डाळिंब", "आंबा", "पेरू", "सिताफळ"],
            "hi": ["संतरा", "मौसंबी", "नींबू", "अनार", "आम", "अमरूद", "सीताफल"],
            "en": ["Orange", "Mosambi", "Lemon", "Pomegranate", "Mango", "Guava", "Custard Apple"]
        },
        "subsidy_amount": {
            "mr": "३ वर्षांत १००% फळबाग अनुदान",
            "hi": "३ वर्षों में १००% बागवानी अनुदान",
            "en": "100% Orchard Grant (3-Year Phased)"
        },
        "application_portal": "https://mahadbt.maharashtra.gov.in"
    },
    {
        "id": "pmksy_per_drop_more_crop",
        "category": "irrigation",
        "name_en": "PMKSY Per Drop More Crop (Drip & Sprinkler)",
        "name_mr": "प्रधानमंत्री कृषी सिंचन योजना — प्रति थेंब अधिक पीक (ठिबक व तुषार)",
        "name_hi": "प्रधानमंत्री कृषि सिंचाई योजना — प्रति बूंद अधिक फसल (ड्रिप/स्प्रिंकलर)",
        "department": {
            "mr": "केंद्र व महाराष्ट्र शासन (मुख्यमंत्री शाश्वत कृषी सिंचन)",
            "hi": "केंद्र व महाराष्ट्र सरकार (सूक्ष्म सिंचाई प्रभाग)",
            "en": "Govt. of India & Maharashtra Micro-Irrigation Mission"
        },
        "benefits": {
            "mr": "फळबागा, भाजीपाला व कापूस-सोयाबीनसाठी ठिबक आणि तुषार सिंचन संचावर अल्पभूधारक शेतकऱ्यांना ८०% तर इतर शेतकऱ्यांना ७५% पर्यंत एकत्रित अनुदान.",
            "hi": "फलोद्यान, सब्जी व नकदी फसलों के लिए ड्रिप और स्प्रिंकलर सेट पर लघु किसानों को ८०% और अन्य किसानों को ७५% तक संयुक्त सब्सिडी।",
            "en": "Combined Central + Maharashtra state top-up subsidy up to 80% (small/marginal farmers) and 75% (other farmers) on drip & sprinkler irrigation systems."
        },
        "eligibility": {
            "mr": "पाण्याचा शाश्वत स्रोत उपलब्ध असणारे महाराष्ट्रातील सर्व शेतकरी (५ हेक्टर मर्यादेपर्यंत).",
            "hi": "सिंचाई जल स्रोत वाले महाराष्ट्र के सभी किसान (अधिकतम ५ हेक्टेयर तक)।",
            "en": "All farmers in Maharashtra with an assured water source (up to 5 hectares limit)."
        },
        "target_crops": {
            "mr": ["संत्रा", "द्राक्ष", "डाळिंब", "केळी", "कापूस", "ऊस", "भाजीपाला"],
            "hi": ["संतरा", "अंगूर", "अनार", "केला", "कपास", "गन्ना", "सब्जियां"],
            "en": ["Orange", "Grapes", "Pomegranate", "Banana", "Cotton", "Sugarcane", "Vegetables"]
        },
        "subsidy_amount": {
            "mr": "७५% ते ८०% ठिबक सिंचन अनुदान",
            "hi": "७५% से ८०% सूक्ष्म सिंचाई अनुदान",
            "en": "75% to 80% Drip/Sprinkler Subsidy"
        },
        "application_portal": "https://mahadbt.maharashtra.gov.in"
    }
]

_REQUIRED_DOCS_BY_CATEGORY = {
    "income": {
        "mr": ["आधार कार्ड", "७/१२ उतारा व ८अ", "बँक पासबुक (DBT लिंक)", "मोबाईल OTP"],
        "hi": ["आधार कार्ड", "७/१२ खसरा व ८अ", "बैंक पासबुक (DBT लिंक)", "मोबाइल OTP"],
        "en": ["Aadhaar Card", "7/12 Utara & 8A", "DBT-Linked Bank Passbook", "Mobile OTP"],
    },
    "insurance": {
        "mr": ["७/१२ उतारा", "पीक पेरा स्वयंघोषणापत्र", "आधार कार्ड", "बँक पासबुक"],
        "hi": ["७/१२ खसरा", "बुवाई प्रमाणपत्र", "आधार कार्ड", "बैंक पासबुक"],
        "en": ["7/12 Extract", "Crop Sowing Certificate", "Aadhaar Card", "Bank Passbook"],
    },
    "irrigation": {
        "mr": ["७/१२ व ८अ उतारा", "पाणी उपलब्धता प्रमाणपत्र", "आधार व बँक पासबुक", "अंदाजपत्रक"],
        "hi": ["७/१२ व ८अ", "जल स्रोत प्रमाणपत्र", "आधार व बैंक पासबुक", "अनुमानित कोटेशन"],
        "en": ["7/12 & 8A Extract", "Water Source Proof", "Aadhaar & Bank Passbook", "Vendor Quotation"],
    },
    "horticulture": {
        "mr": ["७/१२ व ८अ उतारा", "आधार संमतीपत्र", "बँक पासबुक", "रोपवाटिका हमीपत्र"],
        "hi": ["७/१२ व ८अ", "आधार सहमति", "बैंक पासबुक", "नर्सरी पौध रसीद"],
        "en": ["7/12 & 8A Extract", "Aadhaar Card", "Bank Passbook", "Certified Nursery Receipt"],
    },
    "machinery": {
        "mr": ["७/१२ व ८अ उतारा", "अधिकृत डीलर कोटेशन", "आधार कार्ड", "बँक पासबुक"],
        "hi": ["७/१२ व ८अ", "अधिकृत डीलर कोटेशन", "आधार कार्ड", "बैंक पासबुक"],
        "en": ["7/12 & 8A Extract", "Authorized Dealer Quotation", "Aadhaar Card", "Bank Passbook"],
    },
}

@router.get("", response_model=SchemesResponse)
def get_schemes(
    lang: Optional[str] = Query(None),
    accept_language: Optional[str] = Header(None)
):
    resolved_lang = _resolve_lang(accept_language, lang)
    localized_schemes = []

    for s in SCHEMES_RAW:
        name_loc = s["name_mr"] if resolved_lang == "mr" else (s["name_hi"] if resolved_lang == "hi" else s["name_en"])
        dept_loc = s["department"].get(resolved_lang, s["department"]["en"])
        benefits_loc = s["benefits"].get(resolved_lang, s["benefits"]["en"])
        eligibility_loc = s["eligibility"].get(resolved_lang, s["eligibility"]["en"])
        subsidy_loc = s["subsidy_amount"].get(resolved_lang, s["subsidy_amount"]["en"])
        target_crops_loc = s["target_crops"].get(resolved_lang, s["target_crops"]["en"])
        cat = s.get("category", "income")
        docs_loc = (_REQUIRED_DOCS_BY_CATEGORY.get(cat) or _REQUIRED_DOCS_BY_CATEGORY["income"]).get(resolved_lang, [])

        localized_schemes.append(
            SchemeItem(
                id=s["id"],
                name=name_loc,
                marathi_name=s["name_mr"],
                hindi_name=s["name_hi"],
                category=cat,
                department=dept_loc,
                benefits=benefits_loc,
                eligibility=eligibility_loc,
                target_crops=target_crops_loc,
                required_documents=docs_loc,
                subsidy_amount=subsidy_loc,
                application_portal=s["application_portal"],
                source_url=s["application_portal"],
                source_authority=dept_loc,
                last_verified="2026-12-12"
            )
        )

    return SchemesResponse(
        total=len(localized_schemes),
        schemes=localized_schemes
    )
