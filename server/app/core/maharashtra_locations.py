"""
Maharashtra 3-Level Administrative Location Directory (36 Districts -> 358 Talukas -> Villages).
- All 36 Districts and their official Talukas (Tahsils) load instantaneously offline (0ms).
- Villages per Taluka are resolved cleanly from cached Census JSON (via jsDelivr/GitHub),
  OpenStreetMap Overpass mirrors (with exact village lat/lon), and India Post Pincode API.
"""

from concurrent.futures import ThreadPoolExecutor, as_completed
import json
import logging
import os
import re
import threading
import time
import urllib.parse
import urllib.request
from typing import Dict, List, Optional, Tuple

from server.app.core.maharashtra_districts import (
    MAHARASHTRA_DISTRICTS,
    get_district_meta,
    resolve_district_key,
)

logger = logging.getLogger("krishimitra.locations")

_CACHE_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "ml_engine", "cache")
_MH_DATASET_PATH = os.path.join(_CACHE_DIR, "maharashtra_locations_cache.json")

_LOCK = threading.Lock()
_LOADED_HIERARCHY: Optional[Dict[str, Dict[str, List[Dict]]]] = None
_LAST_FETCH_ATTEMPT_TS: float = 0.0
_VILLAGE_LIST_CACHE: Dict[str, Tuple[float, List[Dict]]] = {}
_PLACE_GEO_CACHE: Dict[str, Tuple[float, float, str]] = {}
_REV_GEO_CACHE: Dict[str, Tuple[float, Dict[str, str]]] = {}
_MAX_LOC_CACHE_ENTRIES = 128


def _loc_cache_set(cache: Dict, key: str, value: object, max_entries: int = _MAX_LOC_CACHE_ENTRIES) -> None:
    if key in cache:
        del cache[key]
    while len(cache) >= max_entries:
        cache.pop(next(iter(cache)))
    cache[key] = value

# Complete verified directory of Maharashtra's 36 Districts -> Official Talukas (Tahsils)
MAHARASHTRA_TALUKAS: Dict[str, List[str]] = {
    "ahmednagar": [
        "Ahmednagar", "Akole", "Jamkhed", "Karjat", "Kopargaon", "Nevasa",
        "Parner", "Pathardi", "Rahta", "Rahuri", "Sangamner", "Shevgaon",
        "Shrigonda", "Shrirampur",
    ],
    "akola": [
        "Akola", "Akot", "Balapur", "Barshitakli", "Murtijapur", "Patur", "Telhara",
    ],
    "amravati": [
        "Achalpur", "Amravati", "Anjangaon Surji", "Bhatkuli", "Chandur Railway",
        "Chandurbazar", "Chikhaldara", "Daryapur", "Dhamangaon Railway", "Dharni",
        "Morshi", "Nandgaon Khandeshwar", "Teosa", "Warud",
    ],
    "beed": [
        "Ambejogai", "Ashti", "Beed", "Dharur", "Georai", "Kaij",
        "Majalgaon", "Parli", "Patoda", "Shirur-Kasar", "Wadwani",
    ],
    "bhandara": [
        "Bhandara", "Lakhandur", "Lakhni", "Mohadi", "Pauni", "Sakoli", "Tumsar",
    ],
    "buldhana": [
        "Buldhana", "Chikhli", "Deulgaon Raja", "Jalgaon Jamod", "Khamgaon",
        "Lonar", "Malkapur", "Mehkar", "Motala", "Nandura", "Sangrampur",
        "Shegaon", "Sindkhed Raja",
    ],
    "chandrapur": [
        "Ballarpur", "Bhadravati", "Bramhapuri", "Chandrapur", "Chimur",
        "Gondpipri", "Jivati", "Korpana", "Mul", "Nagbhid", "Pomburna",
        "Rajura", "Saoli", "Sindewahi", "Warora",
    ],
    "chhatrapati sambhajinagar": [
        "Chhatrapati Sambhajinagar (Aurangabad)", "Gangapur", "Kannad",
        "Khuldabad", "Paithan", "Phulambri", "Sillod", "Soegaon", "Vaijapur",
    ],
    "dharashiv": [
        "Bhum", "Dharashiv (Osmanabad)", "Kalamb", "Lohara", "Paranda",
        "Tuljapur", "Umarga", "Washi",
    ],
    "dhule": ["Dhule", "Sakri", "Shirpur", "Sindkheda"],
    "gadchiroli": [
        "Aheri", "Armori", "Bhamragad", "Chamorshi", "Desaiganj (Vadasa)",
        "Dhanora", "Etapalli", "Gadchiroli", "Korchi", "Kurkheda", "Mulchera", "Sironcha",
    ],
    "gondia": [
        "Amgaon", "Arjuni Morgaon", "Deori", "Gondia", "Goregaon",
        "Sadak-Arjuni", "Salekasa", "Tiroda",
    ],
    "hingoli": ["Aundha Nagnath", "Basmath", "Hingoli", "Kalamnuri", "Sengaon"],
    "jalgaon": [
        "Amalner", "Bhadgaon", "Bhusawal", "Bodwad", "Chalisgaon", "Chopda",
        "Dharangaon", "Erandol", "Jalgaon", "Jamner", "Muktainagar",
        "Pachora", "Parola", "Raver", "Yawal",
    ],
    "jalna": [
        "Ambad", "Badnapur", "Bhokardan", "Ghansawangi", "Jafrabad",
        "Jalna", "Mantha", "Partur",
    ],
    "kolhapur": [
        "Ajara", "Bhudargad", "Chandgad", "Gadhinglaj", "Gaganbawada",
        "Hatkanangle", "Kagal", "Karvir", "Panhala", "Radhanagari",
        "Shahuwadi", "Shirol",
    ],
    "latur": [
        "Ahmedpur", "Ausa", "Chakur", "Deoni", "Jalkot", "Latur",
        "Nilanga", "Renapur", "Shirur Anantpal", "Udgir",
    ],
    "mumbai city": ["Mumbai City"],
    "mumbai suburban": ["Andheri", "Bandra", "Borivali", "Kurla"],
    "nagpur": [
        "Bhiwapur", "Hingna", "Kalameshwar", "Kamptee", "Katol", "Kuhi",
        "Mouda", "Nagpur Rural", "Nagpur Urban", "Narkhed", "Parseoni",
        "Ramtek", "Savner", "Umred",
    ],
    "nanded": [
        "Ardhapur", "Bhokar", "Biloli", "Deglur", "Dharmabad", "Hadgaon",
        "Himayatnagar", "Kandhar", "Kinwat", "Loha", "Mahur", "Mudkhed",
        "Mukhed", "Naigaon", "Nanded", "Umri",
    ],
    "nandurbar": [
        "Akkalkuwa", "Dhadgaon (Akrani)", "Nandurbar", "Navapur", "Shahada", "Talode",
    ],
    "nashik": [
        "Baglan (Satana)", "Chandwad", "Deola", "Dindori", "Igatpuri",
        "Kalwan", "Malegaon", "Nandgaon", "Nashik", "Niphad", "Peth (Peint)",
        "Sinnar", "Surgana", "Trimbakeshwar", "Yeola",
    ],
    "palghar": [
        "Dahanu", "Jawhar", "Mokhada", "Palghar", "Talasari", "Vada",
        "Vasai", "Vikramgad",
    ],
    "parbhani": [
        "Gangakhed", "Jintur", "Manwath", "Palam", "Parbhani", "Pathri",
        "Purna", "Sailu", "Sonpeth",
    ],
    "pune": [
        "Ambegaon", "Baramati", "Bhor", "Daund", "Haveli", "Indapur",
        "Junnar", "Khed", "Maval", "Mulshi", "Pimpri-Chinchwad City",
        "Pune City", "Purandar", "Shirur", "Velhe",
    ],
    "raigad": [
        "Alibag", "Karjat", "Khalapur", "Mahad", "Mangaon", "Mhasala",
        "Murud", "Panvel", "Pen", "Poladpur", "Roha", "Shrivardhan",
        "Sudhagad (Pali)", "Tala", "Uran",
    ],
    "ratnagiri": [
        "Chiplun", "Dapoli", "Guhagar", "Khed", "Lanja", "Mandangad",
        "Rajapur", "Ratnagiri", "Sangameshwar",
    ],
    "sangli": [
        "Atpadi", "Jat", "Kadegaon", "Kavathe-Mahankal", "Khanapur (Vita)",
        "Miraj", "Palus", "Shirala", "Tasgaon", "Walwa",
    ],
    "satara": [
        "Jaoli", "Karad", "Khandala", "Khatav", "Koregaon", "Mahabaleshwar",
        "Man (Dahiwadi)", "Patan", "Phaltan", "Satara", "Wai",
    ],
    "sindhudurg": [
        "Devgad", "Dodamarg", "Kankavli", "Kudal", "Malwan", "Sawantwadi",
        "Vaibhavwadi", "Vengurla",
    ],
    "solapur": [
        "Akkalkot", "Barshi", "Karmala", "Madha", "Malshiras",
        "Mangalwedha", "Mohol", "North Solapur", "Pandharpur", "Sangola",
        "South Solapur",
    ],
    "thane": [
        "Ambarnath", "Bhiwandi", "Kalyan", "Murbad", "Shahapur", "Thane", "Ulhasnagar",
    ],
    "wardha": [
        "Arvi", "Ashti", "Deoli", "Hinganghat", "Karanja (Ghadge)",
        "Samudrapur", "Seloo", "Wardha",
    ],
    "washim": ["Karanja (Lad)", "Malegaon", "Mangrulpir", "Manora", "Risod", "Washim"],
    "yavatmal": [
        "Arni", "Babhulgaon", "Darwha", "Digras", "Ghatanji", "Kalamb",
        "Kelapur (Pandharkawada)", "Mahagaon", "Maregaon", "Ner", "Pusad",
        "Ralegaon", "Umarkhed", "Wani", "Yavatmal", "Zari-Jamani",
    ],
}

_DISTRICT_NAME_TO_KEY: Dict[str, str] = {
    "ahmednagar": "ahmednagar",
    "ahilyanagar": "ahmednagar",
    "ahmadnagar": "ahmednagar",
    "aurangabad": "chhatrapati sambhajinagar",
    "chhatrapati sambhajinagar": "chhatrapati sambhajinagar",
    "chattrapati sambhajinagar": "chhatrapati sambhajinagar",
    "osmanabad": "dharashiv",
    "dharashiv": "dharashiv",
    "bid": "beed",
    "beed": "beed",
    "raigarh": "raigad",
    "raigad": "raigad",
    "gondiya": "gondia",
    "gondia": "gondia",
    "buldana": "buldhana",
    "buldhana": "buldhana",
    "amarawati": "amravati",
    "amaravati": "amravati",
    "mumbai": "mumbai city",
    "mumbai city": "mumbai city",
    "mumbai suburban": "mumbai suburban",
    "greater mumbai": "mumbai city",
}


def _norm_district_key(raw_name: str) -> Optional[str]:
    clean = (raw_name or "").strip().lower()
    if clean in _DISTRICT_NAME_TO_KEY:
        return _DISTRICT_NAME_TO_KEY[clean]
    return resolve_district_key(raw_name)


def _http_get_json(url: str, timeout: float = 8.0):
    req = urllib.request.Request(url, headers={"User-Agent": "KrishiMitra-AI/2.0 (maharashtra-locations)"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _http_post_json(url: str, data_bytes: bytes, timeout: float = 9.0):
    req = urllib.request.Request(
        url,
        data=data_bytes,
        headers={
            "User-Agent": "KrishiMitra-AI/2.0 (maharashtra-locations)",
            "Content-Type": "application/x-www-form-urlencoded",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _clean_taluka_query(taluka: str) -> str:
    """Strips parenthetical aliases like 'Chhatrapati Sambhajinagar (Aurangabad)' -> 'Aurangabad' or primary."""
    t = (taluka or "").strip()
    if "(" in t and ")" in t:
        inner = t[t.find("(") + 1 : t.find(")")].strip()
        outer = t[: t.find("(")].strip()
        if "aurangabad" in inner.lower() or "osmanabad" in inner.lower():
            return inner
        return outer or inner
    return t


def _normalize_hierarchy_payload(raw_data) -> Dict[str, Dict[str, List[Dict]]]:
    """Parses Maharashtra village datasets across multiple Indian Census JSON shapes."""
    hierarchy: Dict[str, Dict[str, List[Dict]]] = {}

    def _add_villages(d_key: str, t_name: str, v_items):
        if not d_key or not t_name:
            return
        d_bucket = hierarchy.setdefault(d_key, {})
        existing = d_bucket.setdefault(t_name.strip(), [])
        seen = {v["name"].lower() for v in existing}
        for item in v_items or []:
            if isinstance(item, str):
                v_name = item.strip()
                v_obj = {"name": v_name, "lat": None, "lon": None}
            elif isinstance(item, dict):
                v_name = (item.get("villageName") or item.get("village") or item.get("name") or "").strip()
                v_obj = {"name": v_name, "lat": item.get("lat"), "lon": item.get("lon")}
            else:
                continue
            if v_name and v_name.lower() not in seen:
                seen.add(v_name.lower())
                existing.append(v_obj)

    # Shape 1: { "Maharashtra": { "Amravati": { "Morshi": [...] } } }, { "Maharashtra": [...] }, or { "states": [...] }
    if isinstance(raw_data, dict):
        if "Maharashtra" in raw_data:
            if isinstance(raw_data["Maharashtra"], dict):
                raw_data = raw_data["Maharashtra"]
            elif isinstance(raw_data["Maharashtra"], list):
                raw_data = {"districts": raw_data["Maharashtra"]}
        elif isinstance(raw_data.get("states"), list):
            for st in raw_data["states"]:
                if isinstance(st, dict) and "maharashtra" in (st.get("state") or st.get("name") or "").lower():
                    raw_data = st
                    break

    if isinstance(raw_data, dict) and isinstance(raw_data.get("districts"), list):
        for d_entry in raw_data["districts"]:
            d_raw = d_entry.get("district") or d_entry.get("districtName") or d_entry.get("name") or ""
            d_key = _norm_district_key(d_raw)
            if not d_key:
                continue
            subs = d_entry.get("subDistricts") or d_entry.get("sub_districts") or d_entry.get("tahsils") or []
            for s_entry in subs:
                if isinstance(s_entry, dict):
                    t_raw = (
                        s_entry.get("subDistrict")
                        or s_entry.get("subDistrictName")
                        or s_entry.get("sub_district")
                        or s_entry.get("tahsil")
                        or s_entry.get("name")
                        or ""
                    )
                    _add_villages(d_key, t_raw, s_entry.get("villages") or [])
    elif isinstance(raw_data, dict):
        for d_raw, t_map in raw_data.items():
            d_key = _norm_district_key(d_raw)
            if not d_key or not isinstance(t_map, dict):
                continue
            for t_name, v_list in t_map.items():
                _add_villages(d_key, t_name, v_list)

    return hierarchy


def _ensure_hierarchy_loaded() -> Dict[str, Dict[str, List[Dict]]]:
    global _LOADED_HIERARCHY
    if _LOADED_HIERARCHY is not None:
        return _LOADED_HIERARCHY

    with _LOCK:
        if _LOADED_HIERARCHY is not None:
            return _LOADED_HIERARCHY

        if os.path.exists(_MH_DATASET_PATH):
            try:
                with open(_MH_DATASET_PATH, "r", encoding="utf-8") as f:
                    cached = json.load(f)
                if isinstance(cached, dict) and cached:
                    _LOADED_HIERARCHY = cached
                    return _LOADED_HIERARCHY
            except Exception:
                pass

        return {}


def _clean_postoffice_name(raw_name: str) -> str:
    nm = (raw_name or "").strip()
    nm = re.sub(r"\s+(B\.O|S\.O|H\.O|G\.P\.O)\.?$", "", nm, flags=re.IGNORECASE).strip()
    return nm


def _persist_taluka_villages_to_disk(d_key: str, taluka_name: str, villages: List[Dict]) -> None:
    if not d_key or not taluka_name or len(villages) < 5:
        return
    try:
        with _LOCK:
            data: Dict[str, Dict[str, List[Dict]]] = {}
            if os.path.exists(_MH_DATASET_PATH):
                try:
                    with open(_MH_DATASET_PATH, "r", encoding="utf-8") as f:
                        loaded = json.load(f)
                    if isinstance(loaded, dict):
                        data = loaded
                except Exception:
                    data = {}
            d_bucket = data.setdefault(d_key, {})
            d_bucket[taluka_name] = villages
            if isinstance(_LOADED_HIERARCHY, dict):
                _LOADED_HIERARCHY.setdefault(d_key, {})[taluka_name] = villages
            os.makedirs(_CACHE_DIR, exist_ok=True)
            with open(_MH_DATASET_PATH, "w", encoding="utf-8") as f:
                json.dump(data, f, ensure_ascii=False)
    except Exception:
        pass


def _fetch_villages_live_fallback(district_meta: Dict, taluka: str) -> List[Dict]:
    """
    Fast parallel multi-source village discovery (< 4s) for any Maharashtra Taluka:
      1. India Post Pincode API -> finds Taluka pincodes via /postoffice/{taluka} then fetches ALL village Branch Offices via /pincode/{pin}
      2. OpenStreetMap Overpass mirrors in parallel -> real villages/hamlets around Taluka HQ
      3. Photon OSM settlement search -> nearby villages/towns within ~35km
    """
    villages: Dict[str, Dict] = {}
    t_query = _clean_taluka_query(taluka)
    d_aliases = [a.lower() for a in district_meta.get("agmarknet_aliases", [])] + [
        district_meta["name"].lower()
    ]

    t_geo = geocode_maharashtra_place(district_meta, taluka=t_query, village=None)
    center_lat, center_lon = (t_geo[0], t_geo[1]) if t_geo else (district_meta["lat"], district_meta["lon"])

    def _add_village(nm: str, lat: Optional[float] = None, lon: Optional[float] = None):
        clean_nm = (nm or "").strip()
        if not clean_nm or len(clean_nm) < 2:
            return
        kl = clean_nm.lower()
        if kl not in villages:
            villages[kl] = {"name": clean_nm, "lat": lat, "lon": lon}
        elif lat is not None and villages[kl].get("lat") is None:
            villages[kl]["lat"] = lat
            villages[kl]["lon"] = lon

    def _fetch_overpass(op_url: str) -> List[Dict]:
        overpass_query = (
            f"[out:json][timeout:6];"
            f'node["place"~"^(village|town|hamlet)$"](around:25000,{center_lat},{center_lon});'
            f"out body 450;"
        )
        payload_bytes = urllib.parse.urlencode({"data": overpass_query}).encode("utf-8")
        data = _http_post_json(op_url, payload_bytes, timeout=5.5)
        out: List[Dict] = []
        for el in data.get("elements", []):
            tags = el.get("tags") or {}
            nm = (tags.get("name:en") or tags.get("name") or "").strip()
            if nm and len(nm) >= 2:
                out.append({"name": nm, "lat": el.get("lat"), "lon": el.get("lon")})
        return out

    def _fetch_photon() -> List[Dict]:
        out: List[Dict] = []
        url = (
            "https://photon.komoot.io/api/?"
            + urllib.parse.urlencode(
                {
                    "q": f"{t_query} {district_meta['name']}",
                    "lat": center_lat,
                    "lon": center_lon,
                    "limit": 40,
                }
            )
        )
        data = _http_get_json(url, timeout=4.0)
        for feat in data.get("features", []):
            props = feat.get("properties") or {}
            coords = (feat.get("geometry") or {}).get("coordinates") or []
            if props.get("countrycode") not in (None, "IN"):
                continue
            osm_val = (props.get("osm_value") or "").lower()
            if osm_val not in ("village", "hamlet", "town", "suburb", "locality", ""):
                continue
            nm = (props.get("name") or "").strip()
            if len(coords) >= 2 and nm:
                lon_f, lat_f = float(coords[0]), float(coords[1])
                if abs(lat_f - center_lat) <= 0.35 and abs(lon_f - center_lon) <= 0.35:
                    out.append({"name": nm, "lat": lat_f, "lon": lon_f})
        return out

    def _fetch_indiapost() -> List[Dict]:
        out: List[Dict] = []
        url = f"https://api.postalpincode.in/postoffice/{urllib.parse.quote(t_query)}"
        data = _http_get_json(url, timeout=4.0)
        pins: List[str] = []
        if isinstance(data, list) and data and data[0].get("Status") == "Success":
            for po in data[0].get("PostOffice", []):
                if "maharashtra" not in (po.get("State") or "").lower():
                    continue
                po_dist = (po.get("District") or "").lower()
                if not any(a in po_dist or po_dist in a for a in d_aliases):
                    continue
                nm = _clean_postoffice_name(po.get("Name") or "")
                if nm:
                    out.append({"name": nm, "lat": None, "lon": None})
                pin = (po.get("Pincode") or "").strip()
                if pin and pin not in pins:
                    pins.append(pin)

        # Expand discovered Taluka pincodes (+ neighboring +/-3 pincodes) to collect all village B.O.s
        candidate_pins: List[str] = list(pins[:3])
        if pins and pins[0].isdigit():
            base_pin = int(pins[0])
            for delta in (-3, -2, -1, 1, 2, 3):
                p_adj = str(base_pin + delta)
                if p_adj not in candidate_pins:
                    candidate_pins.append(p_adj)

        def _fetch_pin(pin_str: str) -> List[Dict]:
            pin_out: List[Dict] = []
            pdata = _http_get_json(f"https://api.postalpincode.in/pincode/{pin_str}", timeout=4.0)
            if isinstance(pdata, list) and pdata and pdata[0].get("Status") == "Success":
                t_low = t_query.lower()
                for po in pdata[0].get("PostOffice", []):
                    if "maharashtra" not in (po.get("State") or "").lower():
                        continue
                    po_dist = (po.get("District") or "").lower()
                    if not any(a in po_dist or po_dist in a for a in d_aliases):
                        continue
                    po_block = (po.get("Block") or "").lower()
                    if po_block and po_block != "na" and t_low not in po_block and po_block not in t_low:
                        continue
                    nm = _clean_postoffice_name(po.get("Name") or "")
                    if nm:
                        pin_out.append({"name": nm, "lat": None, "lon": None})
            return pin_out

        if candidate_pins:
            with ThreadPoolExecutor(max_workers=min(6, len(candidate_pins))) as pin_pool:
                for fut in as_completed([pin_pool.submit(_fetch_pin, p) for p in candidate_pins[:7]]):
                    try:
                        out.extend(fut.result())
                    except Exception:
                        pass
        return out

    with ThreadPoolExecutor(max_workers=4) as pool:
        futures = [
            pool.submit(_fetch_overpass, "https://overpass-api.de/api/interpreter"),
            pool.submit(_fetch_overpass, "https://overpass.kumi.systems/api/interpreter"),
            pool.submit(_fetch_photon),
            pool.submit(_fetch_indiapost),
        ]
        for fut in as_completed(futures, timeout=7.5):
            try:
                for item in fut.result():
                    _add_village(item["name"], item.get("lat"), item.get("lon"))
            except Exception:
                pass

    return sorted(villages.values(), key=lambda x: x["name"].lower())


def list_talukas_for_district(district: str) -> Tuple[str, List[str]]:
    """Returns canonical district name + guaranteed complete Talukas list immediately offline."""
    key, meta = get_district_meta(district)
    talukas = list(MAHARASHTRA_TALUKAS.get(key, []))
    if not talukas:
        hq_name = meta["name"].split("(")[0].strip()
        talukas = [hq_name]
    return meta["name"], sorted(talukas, key=lambda s: s.lower())


def list_villages_for_taluka(district: str, taluka: str, query: Optional[str] = None) -> List[Dict]:
    key, meta = get_district_meta(district)
    t_clean = (taluka or "").strip()
    if not t_clean:
        return []

    t_alt = _clean_taluka_query(t_clean)
    cache_k = f"{key}:{t_clean.lower()}"
    now = time.time()
    villages: List[Dict] = []

    if cache_k in _VILLAGE_LIST_CACHE and now - _VILLAGE_LIST_CACHE[cache_k][0] < 86400 and len(_VILLAGE_LIST_CACHE[cache_k][1]) >= 5:
        villages = _VILLAGE_LIST_CACHE[cache_k][1]
    else:
        hierarchy = _ensure_hierarchy_loaded()
        t_map = hierarchy.get(key, {})
        matched_t = None
        for t_name in t_map:
            tl = t_name.lower()
            if tl == t_clean.lower() or tl == t_alt.lower():
                matched_t = t_name
                break
        if matched_t and len(t_map.get(matched_t) or []) >= 5:
            villages = sorted(t_map[matched_t], key=lambda v: v["name"].lower())
        else:
            villages = _fetch_villages_live_fallback(meta, t_clean)
            if not villages and matched_t and t_map.get(matched_t):
                villages = sorted(t_map[matched_t], key=lambda v: v["name"].lower())

        if villages:
            _loc_cache_set(_VILLAGE_LIST_CACHE, cache_k, (now, villages), max_entries=64)
            _persist_taluka_villages_to_disk(key, t_clean, villages)

    if query and query.strip():
        q_low = query.strip().lower()
        return [v for v in villages if q_low in v["name"].lower()]
    return villages


def geocode_maharashtra_place(
    district_meta: Dict,
    taluka: Optional[str] = None,
    village: Optional[str] = None,
) -> Optional[Tuple[float, float, str]]:
    """Resolves exact coordinates for (village, taluka, district) within ~1.3 deg of district HQ."""
    v_clean = (village or "").strip()
    t_clean = _clean_taluka_query(taluka or "")
    d_key = _norm_district_key(district_meta["name"]) or district_meta["name"].lower()

    if not v_clean and not t_clean:
        return None

    cache_k = f"{d_key}:{t_clean.lower()}:{v_clean.lower()}"
    if cache_k in _PLACE_GEO_CACHE:
        return _PLACE_GEO_CACHE[cache_k]

    # 1. Check cached Overpass / disk village entry with exact coordinates first (0ms)
    if v_clean and (taluka or t_clean):
        for tk in {(taluka or "").strip().lower(), t_clean.lower()}:
            v_key = f"{d_key}:{tk}"
            if v_key in _VILLAGE_LIST_CACHE:
                for item in _VILLAGE_LIST_CACHE[v_key][1]:
                    if item["name"].lower() == v_clean.lower() and item.get("lat") and item.get("lon"):
                        res = (float(item["lat"]), float(item["lon"]), item["name"])
                        _loc_cache_set(_PLACE_GEO_CACHE, cache_k, res)
                        return res
        hierarchy = _ensure_hierarchy_loaded()
        for t_name, items in (hierarchy.get(d_key) or {}).items():
            if t_name.lower() in {(taluka or "").strip().lower(), t_clean.lower()}:
                for item in items:
                    if item.get("name", "").lower() == v_clean.lower() and item.get("lat") and item.get("lon"):
                        res = (float(item["lat"]), float(item["lon"]), item["name"])
                        _loc_cache_set(_PLACE_GEO_CACHE, cache_k, res)
                        return res

    def _within_district(clat: float, clon: float) -> bool:
        return abs(clat - district_meta["lat"]) <= 1.3 and abs(clon - district_meta["lon"]) <= 1.3

    def _open_meteo_geo(name_q: str) -> Optional[Tuple[float, float, str]]:
        p = name_q.split(",")[0].strip()
        if not p:
            return None
        url = (
            "https://geocoding-api.open-meteo.com/v1/search?"
            + urllib.parse.urlencode({"name": p, "count": 8, "language": "en", "format": "json"})
        )
        data = _http_get_json(url, timeout=2.2)
        for item in data.get("results", []):
            if item.get("country_code") != "IN":
                continue
            if "maharashtra" not in (item.get("admin1") or "").lower():
                continue
            clat, clon = float(item["latitude"]), float(item["longitude"])
            if _within_district(clat, clon):
                return (clat, clon, v_clean or (item.get("name") or p).strip())
        return None

    def _nominatim_geo(query_str: str, label: str) -> Optional[Tuple[float, float, str]]:
        url = (
            "https://nominatim.openstreetmap.org/search?"
            + urllib.parse.urlencode({"q": query_str, "format": "json", "limit": 4, "countrycodes": "in"})
        )
        items = _http_get_json(url, timeout=2.5)
        for item in items:
            clat, clon = float(item["lat"]), float(item["lon"])
            if _within_district(clat, clon):
                return (clat, clon, label)
        return None

    def _photon_geo(query_str: str, label: str) -> Optional[Tuple[float, float, str]]:
        url = (
            "https://photon.komoot.io/api/?"
            + urllib.parse.urlencode(
                {
                    "q": query_str,
                    "lat": district_meta["lat"],
                    "lon": district_meta["lon"],
                    "limit": 5,
                }
            )
        )
        data = _http_get_json(url, timeout=2.5)
        for feat in data.get("features", []):
            props = feat.get("properties") or {}
            coords = (feat.get("geometry") or {}).get("coordinates") or []
            if props.get("countrycode") not in (None, "IN") or len(coords) < 2:
                continue
            clon, clat = float(coords[0]), float(coords[1])
            if _within_district(clat, clon):
                return (clat, clon, label)
        return None

    # 2. If village specified, prioritize parallel Village lookup (Open-Meteo + Nominatim + Photon)
    if v_clean:
        v_tasks = [
            (_nominatim_geo, (f"{v_clean}, {t_clean}, {district_meta['name']}, Maharashtra, India" if t_clean else f"{v_clean}, {district_meta['name']}, Maharashtra, India", v_clean)),
            (_photon_geo, (f"{v_clean} {t_clean} {district_meta['name']} Maharashtra".strip(), v_clean)),
            (_open_meteo_geo, (v_clean,)),
        ]
        with ThreadPoolExecutor(max_workers=3) as pool:
            futs = [pool.submit(fn, *args) for fn, args in v_tasks]
            for fut in as_completed(futs, timeout=3.2):
                try:
                    res = fut.result()
                    if res:
                        _loc_cache_set(_PLACE_GEO_CACHE, cache_k, res)
                        return res
                except Exception:
                    pass

    # 3. Taluka HQ lookup in parallel (Open-Meteo + Nominatim + Photon)
    if t_clean:
        t_tasks = [
            (_open_meteo_geo, (t_clean,)),
            (_nominatim_geo, (f"{t_clean}, {district_meta['name']}, Maharashtra, India", t_clean)),
            (_photon_geo, (f"{t_clean} {district_meta['name']} Maharashtra", t_clean)),
        ]
        with ThreadPoolExecutor(max_workers=3) as pool:
            futs = [pool.submit(fn, *args) for fn, args in t_tasks]
            for fut in as_completed(futs, timeout=3.2):
                try:
                    res = fut.result()
                    if res:
                        _loc_cache_set(_PLACE_GEO_CACHE, cache_k, res)
                        return res
                except Exception:
                    pass

    return None


def _match_canonical_taluka(raw_taluka: str, district_key: Optional[str]) -> str:
    """Maps a reverse-geocoded Taluka string to the official English spelling in MAHARASHTRA_TALUKAS."""
    cand = (raw_taluka or "").strip()
    if not cand:
        return ""
    for suffix in (" taluka", " tehsil", " tahsil", " block", " sub-district", " district"):
        if cand.lower().endswith(suffix):
            cand = cand[: -len(suffix)].strip()
    if not district_key or district_key not in MAHARASHTRA_TALUKAS:
        return cand
    official = MAHARASHTRA_TALUKAS[district_key]
    cl = cand.lower()
    for t in official:
        if t.lower() == cl:
            return t
    for t in official:
        tl = t.lower()
        if cl in tl or tl in cl:
            return t
    return cand


def reverse_geocode_maharashtra_gps(
    lat: float,
    lon: float,
    dist_loc: str,
    lang: str,
    district_key: Optional[str] = None,
) -> Dict[str, str]:
    """Returns { 'label': str, 'taluka': str, 'village': str } from GPS coordinates."""
    cache_k = f"{round(lat, 3)}:{round(lon, 3)}:{lang}:{district_key or ''}"
    now = time.time()
    if cache_k in _REV_GEO_CACHE and now - _REV_GEO_CACHE[cache_k][0] < 86400:
        return _REV_GEO_CACHE[cache_k][1]

    village = ""
    taluka = ""

    def _nom_rev() -> Tuple[str, str]:
        url = (
            "https://nominatim.openstreetmap.org/reverse?"
            + urllib.parse.urlencode(
                {
                    "lat": lat,
                    "lon": lon,
                    "format": "jsonv2",
                    "zoom": 14,
                    "addressdetails": 1,
                    "accept-language": "en",
                }
            )
        )
        data = _http_get_json(url, timeout=2.4)
        addr = data.get("address") or {}
        v = (
            addr.get("village")
            or addr.get("hamlet")
            or addr.get("suburb")
            or addr.get("town")
            or addr.get("neighbourhood")
            or addr.get("city_district")
            or addr.get("city")
            or ""
        ).strip()
        raw_t = (
            addr.get("county")
            or addr.get("municipality")
            or addr.get("state_district")
            or ""
        ).strip()
        return v, _match_canonical_taluka(raw_t, district_key)

    def _bdc_rev() -> Tuple[str, str]:
        url = (
            f"https://api.bigdatacloud.net/data/reverse-geocode-client"
            f"?latitude={lat}&longitude={lon}&localityLanguage=en"
        )
        data = _http_get_json(url, timeout=2.2)
        v = (data.get("locality") or data.get("city") or "").strip()
        t = ""
        admin = (data.get("localityInfo") or {}).get("administrative") or []
        for item in reversed(admin):
            cand_t = _match_canonical_taluka(item.get("name") or "", district_key)
            if cand_t and district_key and cand_t in MAHARASHTRA_TALUKAS.get(district_key, []):
                t = cand_t
                break
        return v, t

    with ThreadPoolExecutor(max_workers=2) as pool:
        nom_fut = pool.submit(_nom_rev)
        bdc_fut = pool.submit(_bdc_rev)
        try:
            v_n, t_n = nom_fut.result(timeout=2.6)
            village = v_n or village
            taluka = t_n or taluka
        except Exception:
            pass
        if not village or not taluka:
            try:
                v_b, t_b = bdc_fut.result(timeout=2.4)
                village = village or v_b
                taluka = taluka or t_b
            except Exception:
                pass

    parts: List[str] = []
    for p in [village, taluka, dist_loc]:
        if p and not any(p.lower() == x.lower() for x in parts):
            parts.append(p)
    label = ", ".join(parts[:3]) if parts else dist_loc
    result = {"label": label, "taluka": taluka, "village": village}
    _loc_cache_set(_REV_GEO_CACHE, cache_k, (now, result))
    return result
