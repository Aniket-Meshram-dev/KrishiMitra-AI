from collections import Counter
from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, Header, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload

from server.app.api.v1.admin_stats import (
    _ALL_DISTRICTS_VALUES,
    _build_farmer_activity_payload,
    _canonical_crop_key,
    _clean_disease_pair,
    _compute_advisory_reach,
    _load_active_farmer_district_map,
    _localize_crop_name,
    _localize_option,
    _normalize_dt_iso,
    _serialize_advisory,
)
from server.app.api.v1.auth import _PROFILE_SOIL_OPTIONS, _parse_crops_list, require_current_user
from server.app.api.v1.consultation import _serialize_ticket
from server.app.api.v1.disease import _resolve_lang, localize_scan_fields
from server.app.core.database import get_db
from server.app.core.maharashtra_agro_zones import get_district_agronomy
from server.app.core.maharashtra_districts import get_district_meta, resolve_district_key
from server.app.models.advisory import OfficialAdvisory
from server.app.models.consultation import ConsultationTicket
from server.app.models.disease import DiseaseScan
from server.app.models.soil import SoilHealthRecord
from server.app.models.system_setting import SystemSetting
from server.app.models.user import Farm, User

router = APIRouter(prefix="/officer", tags=["Extension Officer Portal"])

_CITRUS_CROP_LABELS = {
    "citrus (lemon/orange)": {"en": "Citrus (Lemon/Orange)", "hi": "नींबू / संतरा", "mr": "लिंबू / संत्रा"},
    "citrus (lemon/lime)": {"en": "Citrus (Lemon/Lime)", "hi": "नींबू / मौसंबी", "mr": "लिंबू / मोसंबी"},
}


def _require_officer_or_admin(current_user: User = Depends(require_current_user)) -> User:
    if current_user.role not in ("officer", "admin"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only Extension Officers and Administrators can access the Officer Portal.",
        )
    return current_user


def _is_uncertain_scan(scan: DiseaseScan) -> bool:
    pred = (scan.disease_predicted or "").lower()
    if bool(scan.is_uncertain):
        return True
    if "healthy" not in pred and any(tok in pred for tok in ("unknown", "not a clear", "mismatch", "uncertain")):
        return True
    return False


def _localize_disease_pair(crop_raw: str, disease_raw: str, lang: str) -> tuple[str, str]:
    c_loc, d_loc = localize_scan_fields(crop_raw, disease_raw, lang)
    if not c_loc or c_loc.strip().lower() == crop_raw.strip().lower():
        fallback = _CITRUS_CROP_LABELS.get(crop_raw.strip().lower())
        if fallback:
            c_loc = fallback.get(lang) or c_loc
        else:
            c_loc = _localize_crop_name(crop_raw, lang) or c_loc
    return (c_loc or crop_raw, d_loc or disease_raw)


def _match_district_key(raw_district: Optional[str], target_key: Optional[str], target_raw: str) -> bool:
    if not raw_district:
        return False
    d_key = resolve_district_key(raw_district)
    if target_key and d_key == target_key:
        return True
    return raw_district.strip().lower() == target_raw.strip().lower()


def _resolve_scope_district(current_user: User, override_district: Optional[str]) -> tuple[str, Optional[str], str, Dict[str, Any]]:
    raw = (override_district or current_user.district or "Amravati").strip()
    d_key = resolve_district_key(raw)
    _, d_meta = get_district_meta(raw)
    canonical_name = d_meta.get("name") or raw
    return raw, d_key, canonical_name, d_meta


def _load_district_farmers(db: Session, target_key: Optional[str], target_raw: str) -> List[User]:
    all_farmers = db.query(User).filter(User.role == "farmer").order_by(User.created_at.desc()).all()
    return [f for f in all_farmers if _match_district_key(f.district, target_key, target_raw)]


@router.get("/overview")
def get_officer_overview(
    lang: Optional[str] = Query(None),
    accept_language: Optional[str] = Header(None, alias="Accept-Language"),
    current_user: User = Depends(_require_officer_or_admin),
    db: Session = Depends(get_db),
):
    """Returns real PostgreSQL summary KPIs, priority queue, and disease alerts scoped to the Officer."""
    resolved_lang = _resolve_lang(lang, accept_language)
    raw_dist, d_key, canonical_dist, d_meta = _resolve_scope_district(current_user, None)
    agro = get_district_agronomy(d_key or "amravati")

    helpline_row = db.query(SystemSetting).filter(SystemSetting.key == "kisan_helpline").first()
    kvk_helpline = (helpline_row.value or "").strip() if helpline_row and helpline_row.value else "1800-180-1551"

    district_farmers = _load_district_farmers(db, d_key, canonical_dist)
    district_farmer_ids = {f.id for f in district_farmers}

    tickets = (
        db.query(ConsultationTicket)
        .options(joinedload(ConsultationTicket.farmer), joinedload(ConsultationTicket.assigned_officer))
        .order_by(ConsultationTicket.created_at.desc())
        .all()
    )

    assigned_tickets = [t for t in tickets if t.assigned_officer_id == current_user.id]
    assigned_pending = sum(1 for t in assigned_tickets if (t.status or "pending").lower() in ("pending", "open", "in_progress"))
    assigned_resolved = sum(1 for t in assigned_tickets if (t.status or "").lower() in ("resolved", "answered", "closed"))
    resolution_rate = round((assigned_resolved / len(assigned_tickets)) * 100, 1) if assigned_tickets else 0.0

    district_tickets = [
        t for t in tickets
        if t.farmer_id in district_farmer_ids
        or (getattr(t, "farmer", None) and _match_district_key(t.farmer.district, d_key, canonical_dist))
    ]
    district_pending_unassigned = sum(
        1
        for t in district_tickets
        if not t.assigned_officer_id and (t.status or "pending").lower() in ("pending", "open")
    )

    priority_candidates = [
        t for t in tickets
        if (t.status or "pending").lower() in ("pending", "open", "in_progress")
        and (
            t.assigned_officer_id == current_user.id
            or t.farmer_id in district_farmer_ids
            or (not t.assigned_officer_id and current_user.role == "admin")
        )
    ]
    priority_candidates.sort(
        key=lambda t: (
            0 if t.assigned_officer_id == current_user.id else 1,
            0 if not t.assigned_officer_id else 1,
        )
    )
    priority_fids = {t.farmer_id for t in priority_candidates[:8] if t.farmer_id}
    priority_farm_map = (
        {fm.user_id: fm for fm in db.query(Farm).filter(Farm.user_id.in_(list(priority_fids))).all()}
        if priority_fids
        else {}
    )
    priority_tickets = [
        _serialize_ticket(t, resolved_lang=resolved_lang, farm=priority_farm_map.get(t.farmer_id)).model_dump()
        for t in priority_candidates[:8]
    ]

    if district_farmer_ids:
        scans = db.query(DiseaseScan).filter(DiseaseScan.user_id.in_(list(district_farmer_ids))).all()
        soils = db.query(SoilHealthRecord).filter(SoilHealthRecord.user_id.in_(list(district_farmer_ids))).all()
    else:
        scans = []
        soils = []

    healthy_cnt = sum(1 for s in scans if "healthy" in (s.disease_predicted or "").lower())
    uncertain_cnt = sum(1 for s in scans if _is_uncertain_scan(s))
    infected_cnt = max(0, len(scans) - healthy_cnt - uncertain_cnt)

    disease_buckets: Dict[tuple, Dict[str, Any]] = {}
    for s in scans:
        pair = _clean_disease_pair(s.crop, s.disease_predicted)
        if not pair:
            continue
        c_loc, d_loc = _localize_disease_pair(pair[0], pair[1], resolved_lang)
        key_pair = (c_loc, d_loc)
        raw_c = float(s.confidence or 0.0)
        norm_c = raw_c * 100.0 if 0.0 < raw_c <= 1.0 else raw_c
        b = disease_buckets.setdefault(
            key_pair,
            {"crop": pair[0], "crop_label": c_loc, "disease": pair[1], "disease_label": d_loc, "confs": []},
        )
        b["confs"].append(norm_c)

    top_district_diseases = sorted(
        [
            {
                "crop": b["crop"],
                "crop_label": b["crop_label"],
                "disease": b["disease"],
                "disease_label": b["disease_label"],
                "count": len(b["confs"]),
                "avg_confidence": round(sum(b["confs"]) / len(b["confs"]), 1) if b["confs"] else 0.0,
            }
            for b in disease_buckets.values()
        ],
        key=lambda x: x["count"],
        reverse=True,
    )[:5]

    active_advs = (
        db.query(OfficialAdvisory)
        .filter(OfficialAdvisory.is_active == True)  # noqa: E712
        .order_by(OfficialAdvisory.created_at.desc(), OfficialAdvisory.id.desc())
        .all()
    )
    matched_advs = [
        r for r in active_advs
        if (r.district or "").strip().lower() in _ALL_DISTRICTS_VALUES
        or any(_match_district_key(p, d_key, canonical_dist) for p in (r.district or "").split(",") if p.strip())
    ]

    farmer_dist_map, total_active_farmers = _load_active_farmer_district_map(db)
    author_ids = {r.created_by for r in matched_advs[:4] if r.created_by}
    author_map = (
        {u.id: u.name for u in db.query(User.id, User.name).filter(User.id.in_(list(author_ids))).all()}
        if author_ids
        else {}
    )
    recent_advisories = [
        _serialize_advisory(
            r,
            lang=resolved_lang,
            author_name=author_map.get(r.created_by) if r.created_by else None,
            target_farmers_count=_compute_advisory_reach(r.district, farmer_dist_map, total_active_farmers),
        )
        for r in matched_advs[:4]
    ]

    return {
        "officer": {
            "id": current_user.id,
            "name": current_user.name,
            "email": current_user.email,
            "phone": current_user.phone,
            "role": current_user.role,
            "department_id": getattr(current_user, "department_id", None) or "",
            "district": canonical_dist,
            "district_label": d_meta.get(resolved_lang) or d_meta.get("name") or canonical_dist,
            "taluka": current_user.taluka or "",
            "village": getattr(current_user, "village", None) or "",
            "preferred_language": current_user.preferred_language or "mr",
            "agro_zone": (agro.get("agro_zone") or {}).get(resolved_lang) or (agro.get("agro_zone") or {}).get("en", ""),
            "dominant_soil": (agro.get("dominant_soil") or {}).get(resolved_lang) or (agro.get("dominant_soil") or {}).get("en", ""),
            "kvk_helpline": kvk_helpline,
        },
        "kpis": {
            "assigned_to_me": len(assigned_tickets),
            "assigned_pending": assigned_pending,
            "assigned_resolved": assigned_resolved,
            "officer_resolution_rate_pct": resolution_rate,
            "district_pending_unassigned": district_pending_unassigned,
            "district_total_tickets": len(district_tickets),
            "district_farmers_count": len(district_farmers),
            "district_total_scans": len(scans),
            "district_infected_scans": infected_cnt,
            "district_uncertain_scans": uncertain_cnt,
            "district_soil_cards": len(soils),
            "district_active_advisories": len(matched_advs),
        },
        "priority_tickets": priority_tickets,
        "top_district_diseases": top_district_diseases,
        "recent_advisories": recent_advisories,
    }


@router.get("/surveillance")
def get_officer_surveillance(
    lang: Optional[str] = Query(None),
    district: Optional[str] = Query(None),
    accept_language: Optional[str] = Header(None, alias="Accept-Language"),
    current_user: User = Depends(_require_officer_or_admin),
    db: Session = Depends(get_db),
):
    """District crop, soil health, leaf disease surveillance, and read-only farmer directory for Officers."""
    resolved_lang = _resolve_lang(lang, accept_language)
    # Officers stay scoped to their own district; Admins may optionally pass ?district=...
    requested_dist = district if current_user.role == "admin" and district else None
    _, d_key, canonical_dist, d_meta = _resolve_scope_district(current_user, requested_dist)
    agro = get_district_agronomy(d_key or "amravati")

    district_farmers = _load_district_farmers(db, d_key, canonical_dist)
    farmer_ids = {f.id for f in district_farmers}
    farmer_by_id = {f.id: f for f in district_farmers}

    farms_by_uid: Dict[int, Farm] = (
        {fm.user_id: fm for fm in db.query(Farm).filter(Farm.user_id.in_(list(farmer_ids))).all()}
        if farmer_ids
        else {}
    )
    scans: List[DiseaseScan] = (
        db.query(DiseaseScan)
        .filter(DiseaseScan.user_id.in_(list(farmer_ids)))
        .order_by(DiseaseScan.scanned_at.desc())
        .all()
        if farmer_ids
        else []
    )
    soils: List[SoilHealthRecord] = (
        db.query(SoilHealthRecord)
        .filter(SoilHealthRecord.user_id.in_(list(farmer_ids)))
        .order_by(SoilHealthRecord.recorded_at.desc())
        .all()
        if farmer_ids
        else []
    )
    tickets: List[ConsultationTicket] = (
        db.query(ConsultationTicket)
        .filter(ConsultationTicket.farmer_id.in_(list(farmer_ids)))
        .all()
        if farmer_ids
        else []
    )

    scans_per_uid: Counter = Counter(s.user_id for s in scans if s.user_id)
    soils_per_uid: Counter = Counter(s.user_id for s in soils if s.user_id)
    tickets_per_uid: Counter = Counter(t.farmer_id for t in tickets if t.farmer_id)

    crop_counter: Counter = Counter()
    total_acres = 0.0
    farmer_rows: List[Dict[str, Any]] = []

    for f in district_farmers:
        fm = farms_by_uid.get(f.id)
        crops_list = _parse_crops_list(fm.active_crops_json if fm else None)
        for c in crops_list:
            ck = _canonical_crop_key(c)
            if ck:
                crop_counter[ck] += 1
        acres = float(fm.land_area_acres) if fm and fm.land_area_acres is not None else 0.0
        total_acres += acres
        last_dt = _normalize_dt_iso([f.created_at])
        farmer_rows.append({
            "id": f.id,
            "name": f.name,
            "phone": f.phone,
            "taluka": f.taluka or "",
            "village": getattr(f, "village", None) or "",
            "crops": crops_list,
            "crops_labels": [_localize_crop_name(c, resolved_lang) for c in crops_list],
            "land_area_acres": round(acres, 1) if acres > 0 else None,
            "soil_type_label": _localize_option(_PROFILE_SOIL_OPTIONS, fm.soil_type, resolved_lang) if fm and fm.soil_type else None,
            "scans_count": int(scans_per_uid.get(f.id, 0)),
            "soil_count": int(soils_per_uid.get(f.id, 0)),
            "tickets_count": int(tickets_per_uid.get(f.id, 0)),
            "is_active": getattr(f, "is_active", True) is not False,
            "joined_at": last_dt,
        })

    healthy_cnt = sum(1 for s in scans if "healthy" in (s.disease_predicted or "").lower())
    uncertain_cnt = sum(1 for s in scans if _is_uncertain_scan(s))
    infected_cnt = max(0, len(scans) - healthy_cnt - uncertain_cnt)

    soil_scores = [float(s.soil_health_score) for s in soils if s.soil_health_score is not None]
    n_vals = [float(s.nitrogen_kg_ha) for s in soils if s.nitrogen_kg_ha is not None]
    p_vals = [float(s.phosphorus_kg_ha) for s in soils if s.phosphorus_kg_ha is not None]
    k_vals = [float(s.potassium_kg_ha) for s in soils if s.potassium_kg_ha is not None]
    ph_vals = [float(s.ph_level) for s in soils if s.ph_level is not None]

    disease_buckets: Dict[tuple, Dict[str, Any]] = {}
    recent_scans: List[Dict[str, Any]] = []
    for idx, s in enumerate(scans):
        c_raw = s.crop or "Unknown"
        d_raw = s.disease_predicted or "Unknown"
        c_loc, d_loc = _localize_disease_pair(c_raw, d_raw, resolved_lang)
        raw_c = float(s.confidence or 0.0)
        conf_pct = round(raw_c * 100.0 if 0.0 < raw_c <= 1.0 else raw_c, 1)

        if idx < 25:
            farmer_obj = farmer_by_id.get(s.user_id)
            recent_scans.append({
                "id": s.id,
                "farmer_name": farmer_obj.name if farmer_obj else f"Farmer #{s.user_id}",
                "taluka": (farmer_obj.taluka or "") if farmer_obj else "",
                "village": (getattr(farmer_obj, "village", None) or "") if farmer_obj else "",
                "crop": c_raw,
                "crop_label": c_loc,
                "disease": d_raw,
                "disease_label": d_loc,
                "confidence": conf_pct,
                "is_uncertain": _is_uncertain_scan(s),
                "image_url": s.image_path,
                "scanned_at": _normalize_dt_iso([s.scanned_at]),
            })

        pair = _clean_disease_pair(c_raw, d_raw)
        if pair:
            pc_loc, pd_loc = _localize_disease_pair(pair[0], pair[1], resolved_lang)
            key_pair = (pc_loc, pd_loc)
            b = disease_buckets.setdefault(
                key_pair,
                {"crop": pair[0], "crop_label": pc_loc, "disease": pair[1], "disease_label": pd_loc, "confs": []},
            )
            b["confs"].append(conf_pct)

    top_diseases = sorted(
        [
            {
                "crop": b["crop"],
                "crop_label": b["crop_label"],
                "disease": b["disease"],
                "disease_label": b["disease_label"],
                "count": len(b["confs"]),
                "avg_confidence": round(sum(b["confs"]) / len(b["confs"]), 1) if b["confs"] else 0.0,
            }
            for b in disease_buckets.values()
        ],
        key=lambda x: x["count"],
        reverse=True,
    )[:10]

    top_crops = [
        {"crop": c, "crop_label": _localize_crop_name(c, resolved_lang), "count": n}
        for c, n in crop_counter.most_common(12)
    ]

    return {
        "district": canonical_dist,
        "district_label": d_meta.get(resolved_lang) or d_meta.get("name") or canonical_dist,
        "agro_zone": (agro.get("agro_zone") or {}).get(resolved_lang) or (agro.get("agro_zone") or {}).get("en", ""),
        "dominant_soil": (agro.get("dominant_soil") or {}).get(resolved_lang) or (agro.get("dominant_soil") or {}).get("en", ""),
        "summary": {
            "farmers_count": len(district_farmers),
            "total_acres": round(total_acres, 1),
            "total_scans": len(scans),
            "healthy_scans": healthy_cnt,
            "infected_scans": infected_cnt,
            "uncertain_scans": uncertain_cnt,
            "total_soil": len(soils),
            "avg_soil_score": round(sum(soil_scores) / len(soil_scores), 1) if soil_scores else 0.0,
            "avg_n": round(sum(n_vals) / len(n_vals), 1) if n_vals else None,
            "avg_p": round(sum(p_vals) / len(p_vals), 1) if p_vals else None,
            "avg_k": round(sum(k_vals) / len(k_vals), 1) if k_vals else None,
            "avg_ph": round(sum(ph_vals) / len(ph_vals), 2) if ph_vals else None,
        },
        "farmers": farmer_rows,
        "recent_scans": recent_scans,
        "top_diseases": top_diseases,
        "top_crops": top_crops,
    }


@router.get("/farmers/{farmer_id}/activity")
def get_officer_farmer_activity(
    farmer_id: int,
    lang: Optional[str] = Query(None),
    accept_language: Optional[str] = Header(None, alias="Accept-Language"),
    current_user: User = Depends(_require_officer_or_admin),
    db: Session = Depends(get_db),
):
    """District-scoped read-only Farmer Agronomy 360 profile for Extension Officers."""
    resolved_lang = _resolve_lang(lang, accept_language)
    farmer = db.query(User).filter(User.id == farmer_id, User.role == "farmer").first()
    if not farmer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Farmer not found.")

    if current_user.role == "officer":
        _, d_key, canonical_dist, _ = _resolve_scope_district(current_user, None)
        if not _match_district_key(farmer.district, d_key, canonical_dist):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Officers can only inspect farmers within their assigned district.",
            )

    return _build_farmer_activity_payload(farmer, db, resolved_lang)
