# 21 In-Scope PlantVillage Classes for Maharashtra Focus
# Crops: Corn (Maize), Grape, Potato, Tomato

DISEASE_CLASSES = [
    "Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot",
    "Corn_(maize)___Common_rust_",
    "Corn_(maize)___Northern_Leaf_Blight",
    "Corn_(maize)___healthy",
    "Grape___Black_rot",
    "Grape___Esca_(Black_Measles)",
    "Grape___Leaf_blight_(Isariopsis_Leaf_Spot)",
    "Grape___healthy",
    "Potato___Early_blight",
    "Potato___Late_blight",
    "Potato___healthy",
    "Tomato___Bacterial_spot",
    "Tomato___Early_blight",
    "Tomato___Late_blight",
    "Tomato___Leaf_Mold",
    "Tomato___Septoria_leaf_spot",
    "Tomato___Spider_mites Two-spotted_spider_mite",
    "Tomato___Target_Spot",
    "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
    "Tomato___Tomato_mosaic_virus",
    "Tomato___healthy"
]

DISEASE_DETAILS = {
    "Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot": {
        "crop": "Corn / Maize",
        "crop_mr": "मका",
        "crop_hi": "मक्का",
        "disease": "Gray Leaf Spot (Cercospora)",
        "name_mr": "मका राखाडी पानावरील ठिपके (सर्कॉस्पोरा)",
        "name_hi": "मक्का ग्रे लीफ स्पॉट",
        "severity": "medium",
        "symptoms": [
            "Rectangular, tan-to-gray lesions running parallel with leaf veins",
            "Lesions expand during warm, humid conditions causing leaf blighting"
        ],
        "causes": ["Fungus Cercospora zeae-maydis", "Extended leaf wetness (>12 hrs)", "Warm temperatures (25-30°C)"],
        "organic_treatment": [
            "Spray Trichoderma harzianum @ 5g/L",
            "Apply Neem seed kernel extract (NSKE 5%) @ 50ml/L"
        ],
        "chemical_treatment": [
            "Spray Azoxystrobin 18.2% + Difenoconazole 11.4% SC @ 1ml/L",
            "Mancozeb 75% WP @ 2.5g/L as preventive cover"
        ],
        "prevention": ["Crop rotation with non-host crops like soybean/pulses", "Use tolerant hybrids"]
    },
    "Corn_(maize)___Common_rust_": {
        "crop": "Corn / Maize",
        "crop_mr": "मका",
        "crop_hi": "मक्का",
        "disease": "Common Rust",
        "name_mr": "मका तांबेरा रोग",
        "name_hi": "मक्का रतुआ",
        "severity": "medium",
        "symptoms": [
            "Small, oval to elongate cinnamon-brown pustules on both upper and lower leaf surfaces",
            "Pustules rupture leaf epidermis and release rust-brown powdery spores"
        ],
        "causes": ["Fungus Puccinia sorghi", "Cool temperatures (16-25°C) with high humidity (>95%)"],
        "organic_treatment": [
            "Foliar spray of Pseudomonas fluorescens @ 5g/L",
            "Neem oil 10,000 ppm @ 2ml/L"
        ],
        "chemical_treatment": [
            "Spray Mancozeb 75% WP @ 2.5g/L immediately upon first pustule sight",
            "Propiconazole 25% EC @ 1ml/L for severe spread"
        ],
        "prevention": ["Plant early in the season", "Avoid excessive nitrogen fertilizers"]
    },
    "Corn_(maize)___Northern_Leaf_Blight": {
        "crop": "Corn / Maize",
        "crop_mr": "मका",
        "crop_hi": "मक्का",
        "disease": "Northern Leaf Blight",
        "name_mr": "मका तुरा करपा रोग (टर्सिकम करपा)",
        "name_hi": "मक्का उत्तरी झुलसा",
        "severity": "high",
        "symptoms": [
            "Large, cigar-shaped grayish-green to tan lesions (2.5 to 15 cm long)",
            "Older lower leaves infected first, spreading rapidly upward"
        ],
        "causes": ["Fungus Exserohilum turcicum", "Moderate temperatures (18-27°C) and heavy dew"],
        "organic_treatment": [
            "Spray Trichoderma viride @ 5g/L",
            "Remove and burn infected lower crop residues"
        ],
        "chemical_treatment": [
            "Mancozeb 75% WP @ 2.5g/L or Zineb 75% WP @ 2g/L",
            "Pyraclostrobin 20% WG @ 1g/L"
        ],
        "prevention": ["Deep summer plowing to bury infested residue", "Balanced potassium fertilization"]
    },
    "Corn_(maize)___healthy": {
        "crop": "Corn / Maize",
        "crop_mr": "मका",
        "crop_hi": "मक्का",
        "disease": "Healthy Maize Leaf",
        "name_mr": "निरोगी मका पीक",
        "name_hi": "स्वस्थ मक्का",
        "severity": "none",
        "symptoms": ["Lush green leaves, absence of fungal pustules or lesions, strong vein structure"],
        "causes": ["Optimal agronomic care and balanced soil nutrition"],
        "organic_treatment": ["Maintain regular irrigation and biofertilizer application"],
        "chemical_treatment": ["No chemical spray required"],
        "prevention": ["Continue scouting weekly for early pest detection"]
    },
    "Grape___Black_rot": {
        "crop": "Grape",
        "crop_mr": "द्राक्ष",
        "crop_hi": "अंगूर",
        "disease": "Black Rot",
        "name_mr": "द्राक्ष काळा कुजवा (ब्लॅक रॉट)",
        "name_hi": "अंगूर काला सड़न",
        "severity": "high",
        "symptoms": [
            "Small, circular reddish-brown spots on leaves that enlarge with black margins",
            "Berries shrivel into hard, black, wrinkled mummies"
        ],
        "causes": ["Fungus Guignardia bidwellii", "Warm, humid weather with frequent rains in grape belt"],
        "organic_treatment": [
            "Prune and destroy all mummified berries and dead canes",
            "Copper hydroxide @ 2g/L"
        ],
        "chemical_treatment": [
            "Mancozeb 75% WP @ 2.5g/L or Chlorothalonil @ 2g/L",
            "Kresoxim-methyl 44.3% SC @ 0.7ml/L or Difenoconazole 25% EC @ 0.5ml/L"
        ],
        "prevention": ["Ensure proper canopy management for airflow and sunlight penetration"]
    },
    "Grape___Esca_(Black_Measles)": {
        "crop": "Grape",
        "crop_mr": "द्राक्ष",
        "crop_hi": "अंगूर",
        "disease": "Esca (Black Measles)",
        "name_mr": "द्राक्ष एस्का रोग (काळे डाग)",
        "name_hi": "अंगूर एस्का रोग",
        "severity": "high",
        "symptoms": [
            "Tiger-stripe pattern of interveinal chlorosis and necrosis on leaves",
            "Dark purple or brown spots on berries with stunted vine growth"
        ],
        "causes": ["Complex fungal pathogens (Phaeoacremonium, Fomitiporia)", "Pruning wounds during damp weather"],
        "organic_treatment": [
            "Paint fresh pruning cuts immediately with Trichoderma-based wound paste",
            "Remove severely infected dead cordons"
        ],
        "chemical_treatment": [
            "Disinfect pruning shears with 5% sodium hypochlorite solution",
            "Apply Thiophanate methyl paste on large wound surfaces"
        ],
        "prevention": ["Prune vines in dry weather only", "Avoid deep mechanical wounds"]
    },
    "Grape___Leaf_blight_(Isariopsis_Leaf_Spot)": {
        "crop": "Grape",
        "crop_mr": "द्राक्ष",
        "crop_hi": "अंगूर",
        "disease": "Isariopsis Leaf Blight",
        "name_mr": "द्राक्ष इसारिओप्सिस करपा",
        "name_hi": "अंगूर इसारियोप्सिस लीफ ब्लाइट",
        "severity": "medium",
        "symptoms": [
            "Irregular brown spots on older leaves turning dark necrotic with age",
            "Premature defoliation during ripening stage reducing brix/sweetness"
        ],
        "causes": ["Fungus Phaeoisariopsis vitis", "High relative humidity in post-monsoon period"],
        "organic_treatment": [
            "Spray Bordeaux mixture 1% or Copper Oxychloride @ 2.5g/L",
            "Collect and compost fallen leaf debris"
        ],
        "chemical_treatment": [
            "Mancozeb 75% WP @ 2.5g/L or Carbendazim 50% WP @ 1g/L",
            "Azoxystrobin 23% SC @ 1ml/L"
        ],
        "prevention": ["Maintain sub-canopy aeration", "Timely shoot thinning"]
    },
    "Grape___healthy": {
        "crop": "Grape",
        "crop_mr": "द्राक्ष",
        "crop_hi": "अंगूर",
        "disease": "Healthy Grapevine",
        "name_mr": "निरोगी द्राक्ष बाग",
        "name_hi": "स्वस्थ अंगूर बेल",
        "severity": "none",
        "symptoms": ["Uniform green foliage, clean cane internodes, no fungal blotches or downy growth"],
        "causes": ["Optimal canopy management and NRCG-recommended nutrient schedule"],
        "organic_treatment": ["Continue preventive seaweed extract and neem oil spray"],
        "chemical_treatment": ["No fungicide needed"],
        "prevention": ["Regular canopy thinning and drip fertigation"]
    },
    "Potato___Early_blight": {
        "crop": "Potato",
        "crop_mr": "बटाटा",
        "crop_hi": "आलू",
        "disease": "Potato Early Blight",
        "name_mr": "बटाटा अगेती करपा (अल्टरनेरिया)",
        "name_hi": "आलू अगेती झुलसा",
        "severity": "medium",
        "symptoms": [
            "Brown angular spots with concentric target-board rings on lower leaves",
            "Leaves turn chlorotic and drop prematurely"
        ],
        "causes": ["Fungus Alternaria solani", "Alternating periods of dry weather and dew/fog"],
        "organic_treatment": [
            "Spray Trichoderma viride @ 5g/L",
            "Neem oil 10,000 ppm @ 2ml/L"
        ],
        "chemical_treatment": [
            "Mancozeb 75% WP @ 2.5g/L or Propineb 70% WP @ 2g/L",
            "Difenoconazole 25% EC @ 0.5ml/L at disease initiation"
        ],
        "prevention": ["Certified disease-free seed tubers", "Balanced nitrogen and potassium levels"]
    },
    "Potato___Late_blight": {
        "crop": "Potato",
        "crop_mr": "बटाटा",
        "crop_hi": "आलू",
        "disease": "Potato Late Blight",
        "name_mr": "बटाटा पिछेती करपा (फायटोफ्थोरा)",
        "name_hi": "आलू पछेती झुलसा",
        "severity": "critical",
        "symptoms": [
            "Water-soaked dark lesions at leaf margins spreading rapidly",
            "White fungal mildew on the undersides of leaves during humid morning hours",
            "Foul decaying odor and complete foliar collapse within days"
        ],
        "causes": ["Oomycete Phytophthora infestans", "Cold temperatures (10-20°C) with fog/drizzle (>90% RH)"],
        "organic_treatment": [
            "Immediately destroy infected foliage to prevent tuber contamination",
            "Copper Oxychloride @ 3g/L as barrier spray"
        ],
        "chemical_treatment": [
            "Preventive: Mancozeb 75% WP @ 2.5g/L",
            "Curative: Cymoxanil 8% + Mancozeb 64% WP @ 2g/L or Metalaxyl-M + Mancozeb @ 2.5g/L"
        ],
        "prevention": ["Plant resistant varieties (Kufri Pukhraj, Kufri Jyoti)", "Avoid furrow flooding"]
    },
    "Potato___healthy": {
        "crop": "Potato",
        "crop_mr": "बटाटा",
        "crop_hi": "आलू",
        "disease": "Healthy Potato Foliage",
        "name_mr": "निरोगी बटाटा पीक",
        "name_hi": "स्वस्थ आलू",
        "severity": "none",
        "symptoms": ["Vigorous green leaf canopy, absence of necrotic lesions, sturdy stems"],
        "causes": ["Quality seed tubers and timely earthing up"],
        "organic_treatment": ["Maintain proper soil moisture"],
        "chemical_treatment": ["No fungicide needed"],
        "prevention": ["Weekly scouting for blight symptoms during cold foggy spells"]
    },
    "Tomato___Bacterial_spot": {
        "crop": "Tomato",
        "crop_mr": "टोमॅटो",
        "crop_hi": "टमाटर",
        "disease": "Tomato Bacterial Spot",
        "name_mr": "टोमॅटो जिवाणूजन्य ठिपके",
        "name_hi": "टमाटर जीवाणु धब्बा",
        "severity": "medium",
        "symptoms": [
            "Small, dark, greasy water-soaked spots on leaves with yellow halos",
            "Rough, scabby raised lesions on tomato fruits"
        ],
        "causes": ["Bacterium Xanthomonas perforans", "Splashing rain and high humidity (>85%)"],
        "organic_treatment": [
            "Spray Copper Hydroxide @ 2g/L",
            "Seed treatment with hot water (50°C for 25 mins) before planting"
        ],
        "chemical_treatment": [
            "Copper Oxychloride @ 2.5g/L + Streptocycline (plant antibiotic) @ 1g/10L water"
        ],
        "prevention": ["Avoid overhead sprinkler irrigation", "Use certified disease-free transplants"]
    },
    "Tomato___Early_blight": {
        "crop": "Tomato",
        "crop_mr": "टोमॅटो",
        "crop_hi": "टमाटर",
        "disease": "Tomato Early Blight",
        "name_mr": "टोमॅटो अगेती करपा (अल्टरनेरिया)",
        "name_hi": "टमाटर अगेती झुलसा",
        "severity": "medium",
        "symptoms": [
            "Brown to black spots with concentric rings (bullseye target appearance) on older leaves",
            "Yellowing around spots causing premature leaf defoliation"
        ],
        "causes": ["Fungus Alternaria solani", "Warm temperatures (24-29°C) and heavy night dew"],
        "organic_treatment": [
            "Spray Trichoderma viride @ 5g/L",
            "Prune infected bottom leaves touching the ground"
        ],
        "chemical_treatment": [
            "Mancozeb 75% WP @ 2.5g/L or Chlorothalonil 75% WP @ 2g/L",
            "Azoxystrobin + Difenoconazole @ 1ml/L for heavy spread"
        ],
        "prevention": ["Mulching with silver-black plastic mulch", "Strict 3-year crop rotation"]
    },
    "Tomato___Late_blight": {
        "crop": "Tomato",
        "crop_mr": "टोमॅटो",
        "crop_hi": "टमाटर",
        "disease": "Tomato Late Blight",
        "name_mr": "टोमॅटो पिछेती करपा (फायटोफ्थोरा)",
        "name_hi": "टमाटर पछेती झुलसा",
        "severity": "critical",
        "symptoms": [
            "Large irregular water-soaked pale green to brown lesions with white fuzzy mold underneath",
            "Fruits develop large, firm, greasy brown spots and rot rapidly"
        ],
        "causes": ["Phytophthora infestans", "Cool damp conditions (15-22°C, >90% RH)"],
        "organic_treatment": [
            "Remove and burn blighted plants immediately",
            "Copper Oxychloride @ 3g/L"
        ],
        "chemical_treatment": [
            "Metalaxyl 8% + Mancozeb 64% WP @ 2.5g/L",
            "Dimethomorph 50% WP @ 1g/L + Mancozeb @ 2g/L"
        ],
        "prevention": ["Ensure high-ridge planting for quick water runoff", "Wide row spacing"]
    },
    "Tomato___Leaf_Mold": {
        "crop": "Tomato",
        "crop_mr": "टोमॅटो",
        "crop_hi": "टमाटर",
        "disease": "Tomato Leaf Mold",
        "name_mr": "टोमॅटो पानावरील बुरशी (लीफ मोल्ड)",
        "name_hi": "टमाटर पर्ण फफूंद",
        "severity": "medium",
        "symptoms": [
            "Pale green to yellowish spots on upper leaf surfaces",
            "Olive-green to brown velvety fungal growth on the undersides of leaves"
        ],
        "causes": ["Fungus Passalora fulva", "High relative humidity (>85%) and poor greenhouse/polyhouse ventilation"],
        "organic_treatment": [
            "Increase greenhouse ventilation and prune suckers to lower humidity",
            "Spray bio-fungicide Bacillus subtilis @ 5g/L"
        ],
        "chemical_treatment": [
            "Spray Carbendazim 12% + Mancozeb 63% WP @ 2g/L",
            "Difenoconazole 25% EC @ 0.5ml/L"
        ],
        "prevention": ["Avoid wetting foliage during drip watering", "Sterilize polyhouse structures between seasons"]
    },
    "Tomato___Septoria_leaf_spot": {
        "crop": "Tomato",
        "crop_mr": "टोमॅटो",
        "crop_hi": "टमाटर",
        "disease": "Septoria Leaf Spot",
        "name_mr": "टोमॅटो सेप्टोरिया ठिपके",
        "name_hi": "टमाटर सेप्टोरिया पर्ण धब्बा",
        "severity": "medium",
        "symptoms": [
            "Numerous small, circular spots (1-3mm) with dark brown margins and sunken grayish-white centers",
            "Tiny black specks (pycnidia) visible inside centers"
        ],
        "causes": ["Fungus Septoria lycopersici", "Splashing rain and leaf wetness"],
        "organic_treatment": ["Neem oil 10,000 ppm @ 2ml/L", "Remove diseased lower leaves"],
        "chemical_treatment": ["Chlorothalonil 75% WP @ 2g/L or Mancozeb 75% WP @ 2.5g/L"],
        "prevention": ["Mulch base of plants", "Avoid working in wet fields"]
    },
    "Tomato___Spider_mites Two-spotted_spider_mite": {
        "crop": "Tomato",
        "crop_mr": "टोमॅटो",
        "crop_hi": "टमाटर",
        "disease": "Two-Spotted Spider Mite",
        "name_mr": "टोमॅटो लाल कोळी कीड",
        "name_hi": "टमाटर लाल मकड़ी",
        "severity": "high",
        "symptoms": [
            "Fine white to yellow stippling or speckling on leaves",
            "Silken webbing on leaf undersides, leaves turn bronzed, brittle, and dry"
        ],
        "causes": ["Acarid pest Tetranychus urticae", "Hot, dry, and dusty weather (>30°C, low RH)"],
        "organic_treatment": [
            "Spray Wettable Sulphur 80% WDG @ 3g/L",
            "Neem oil 10,000 ppm @ 3ml/L or Pongamia oil @ 3ml/L"
        ],
        "chemical_treatment": [
            "Spiromesifen 22.9% SC @ 1ml/L or Propargite 57% EC @ 2ml/L",
            "Abamectin 1.9% EC @ 0.75ml/L"
        ],
        "prevention": ["Avoid water stress", "Wash dust off boundary plants"]
    },
    "Tomato___Target_Spot": {
        "crop": "Tomato",
        "crop_mr": "टोमॅटो",
        "crop_hi": "टमाटर",
        "disease": "Target Spot",
        "name_mr": "टोमॅटो टार्गेट स्पॉट रोग",
        "name_hi": "टमाटर टार्गेट स्पॉट",
        "severity": "medium",
        "symptoms": [
            "Small necrotic lesions on leaves and stems with faint concentric rings",
            "Sunken brown pits on tomato fruit with dark margins"
        ],
        "causes": ["Fungus Corynespora cassiicola", "Warm humid weather and prolonged leaf wetness"],
        "organic_treatment": ["Copper Oxychloride @ 2.5g/L", "Proper stake tying for ventilation"],
        "chemical_treatment": ["Azoxystrobin 23% SC @ 1ml/L or Tebuconazole 25.9% EC @ 1ml/L"],
        "prevention": ["Avoid overhead irrigation", "Sanitize trellising stakes"]
    },
    "Tomato___Tomato_Yellow_Leaf_Curl_Virus": {
        "crop": "Tomato",
        "crop_mr": "टोमॅटो",
        "crop_hi": "टमाटर",
        "disease": "Tomato Yellow Leaf Curl Virus (TYLCV)",
        "name_mr": "टोमॅटो पिवळा पाने आकसणे विषाणू (चुरडा-मुरडा)",
        "name_hi": "टमाटर पीला पत्ती मरोड़ (कुकरदा)",
        "severity": "critical",
        "symptoms": [
            "Severe upward curling and cupping of leaflets",
            "Interveinal yellowing (chlorosis), extreme plant stunting and floral drop"
        ],
        "causes": ["Begomovirus transmitted by Whiteflies (Bemisia tabaci)"],
        "organic_treatment": [
            "Install yellow sticky traps (15-20 traps/acre) to trap whitefly vectors",
            "Spray Verticillium lecanii bio-insecticide @ 5g/L"
        ],
        "chemical_treatment": [
            "Control whitefly vector: Diafenthiuron 50% WP @ 1.2g/L or Acetamiprid 20% SP @ 0.5g/L",
            "Spirotetramat 15.31% w/w OD @ 1ml/L"
        ],
        "prevention": ["Use 40-mesh insect-proof netting in nursery", "Plant resistant hybrids"]
    },
    "Tomato___Tomato_mosaic_virus": {
        "crop": "Tomato",
        "crop_mr": "टोमॅटो",
        "crop_hi": "टमाटर",
        "disease": "Tomato Mosaic Virus (ToMV)",
        "name_mr": "टोमॅटो मोझॅक विषाणू (तोश)",
        "name_hi": "टमाटर मोज़ेक वायरस",
        "severity": "high",
        "symptoms": [
            "Light and dark green mottled mosaic pattern on leaves",
            "Fern-like distortion (shoestringing) of leaflets, uneven fruit ripening"
        ],
        "causes": ["Tobamovirus mechanically transmitted via hands, tools, and tobacco smoke"],
        "organic_treatment": [
            "Rogue out and destroy infected plants immediately",
            "Wash hands and tools with 10% trisodium phosphate or milk solution"
        ],
        "chemical_treatment": ["No chemical cure exists for viral infection; control contact vectors"],
        "prevention": ["Do not smoke/chew tobacco in fields", "Use certified virus-free seeds"]
    },
    "Tomato___healthy": {
        "crop": "Tomato",
        "crop_mr": "टोमॅटो",
        "crop_hi": "टमाटर",
        "disease": "Healthy Tomato Plant",
        "name_mr": "निरोगी टोमॅटो पीक",
        "name_hi": "स्वस्थ टमाटर",
        "severity": "none",
        "symptoms": ["Dark green foliage, upright growing tips, vigorous flowering and fruit set"],
        "causes": ["Sound agronomic practices and balanced fertigation"],
        "organic_treatment": ["Maintain regular drip schedule and panchagavya/humic acid foliar spray"],
        "chemical_treatment": ["No fungicide needed"],
        "prevention": ["Weekly scouting and preventative neem spray"]
    }
}
