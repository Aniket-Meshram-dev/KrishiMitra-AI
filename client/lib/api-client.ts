/**
 * KrishiMitra AI - Unified API Client Bridge
 * Connects Next.js Frontend (/client) to FastAPI Backend (/server)
 */

import { clearAuthSession, markSessionVerified } from "@/lib/auth-utils";

export function getApiBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL;
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (
      (!configured || configured.includes("localhost") || configured.includes("127.0.0.1")) &&
      host !== "localhost" &&
      host !== "127.0.0.1"
    ) {
      return "/api/v1";
    }
  }
  return configured || "http://localhost:8000/api/v1";
}

class ApiClient {
  private getHeaders(isMultipart = false, explicitLang?: string): HeadersInit {
    const headers: Record<string, string> = {};
    if (!isMultipart) {
      headers["Content-Type"] = "application/json";
    }
    if (typeof window !== "undefined") {
      const token = localStorage.getItem("krishimitra_token");
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }
      const lang = explicitLang || localStorage.getItem("krishimitra_lang") || "mr";
      headers["Accept-Language"] = lang;
    } else {
      headers["Accept-Language"] = explicitLang || "mr";
    }
    return headers;
  }

  private getActiveLang(explicitLang?: string): string {
    if (explicitLang) return explicitLang;
    if (typeof window !== "undefined") {
      return localStorage.getItem("krishimitra_lang") || "mr";
    }
    return "mr";
  }

  // --- Authentication ---
  async register(data: any) {
    const res = await fetch(`${getApiBaseUrl()}/auth/register`, {
      method: "POST",
      headers: this.getHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Registration failed" }));
      throw new Error(err.detail || "Registration failed");
    }
    const payload = await res.json();
    if (typeof window !== "undefined" && payload?.access_token) {
      localStorage.setItem("krishimitra_token", payload.access_token);
      localStorage.setItem("krishimitra_user", JSON.stringify(payload.user));
      markSessionVerified(payload.access_token);
      window.dispatchEvent(new Event("profileUpdated"));
    }
    return payload;
  }

  async login(identifier: string, password: string, expectedRole?: "farmer" | "officer" | "admin") {
    const cleanIdent = identifier.trim();
    const res = await fetch(`${getApiBaseUrl()}/auth/login`, {
      method: "POST",
      headers: this.getHeaders(),
      body: JSON.stringify({
        identifier: cleanIdent,
        phone: cleanIdent,
        password,
        ...(expectedRole ? { expected_role: expectedRole } : {}),
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Invalid credentials" }));
      throw new Error(err.detail || "Invalid credentials");
    }
    const data = await res.json();
    if (typeof window !== "undefined" && data.access_token) {
      localStorage.setItem("krishimitra_token", data.access_token);
      localStorage.setItem("krishimitra_user", JSON.stringify(data.user));
      markSessionVerified(data.access_token);
      window.dispatchEvent(new Event("profileUpdated"));
    }
    return data;
  }

  async getMe(signal?: AbortSignal) {
    const res = await fetch(`${getApiBaseUrl()}/auth/me`, {
      headers: this.getHeaders(),
      signal,
    });
    if (res.status === 401) {
      clearAuthSession();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("authExpired"));
      }
      return null;
    }
    if (!res.ok) {
      throw new Error(`Session check failed (${res.status})`);
    }
    const me = await res.json();
    if (typeof window !== "undefined" && me) {
      try {
        localStorage.setItem("krishimitra_user", JSON.stringify(me));
        markSessionVerified(localStorage.getItem("krishimitra_token"));
      } catch {}
    }
    return me;
  }

  // --- 1. Plant Disease Diagnostics ---
  async detectDisease(file: File, cropHint?: string, lang?: string) {
    const activeLang = this.getActiveLang(lang);
    const formData = new FormData();
    formData.append("file", file);
    if (cropHint && cropHint !== "Auto") {
      formData.append("crop_hint", cropHint);
    }
    formData.append("lang", activeLang);

    const res = await fetch(`${getApiBaseUrl()}/disease/detect`, {
      method: "POST",
      headers: this.getHeaders(true, activeLang),
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Disease diagnosis failed" }));
      throw new Error(err.detail || "Disease diagnosis failed");
    }
    return res.json();
  }

  async getScanHistory(lang?: string) {
    const activeLang = this.getActiveLang(lang);
    const res = await fetch(`${getApiBaseUrl()}/disease/history?lang=${activeLang}`, {
      headers: this.getHeaders(false, activeLang),
    });
    if (!res.ok) return [];
    return res.json();
  }

  // --- 2. Crop & Fertilizer Recommendations ---
  async getCropRecommendation(
    soilData: {
      nitrogen: number;
      phosphorus: number;
      potassium: number;
      temperature: number;
      humidity: number;
      ph: number;
      rainfall: number;
      season?: string;
      irrigation?: string;
      district?: string;
    },
    lang?: string
  ) {
    const activeLang = this.getActiveLang(lang);
    const res = await fetch(`${getApiBaseUrl()}/recommendation/crop?lang=${activeLang}`, {
      method: "POST",
      headers: this.getHeaders(false, activeLang),
      body: JSON.stringify(soilData),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Crop recommendation failed" }));
      throw new Error(err.detail || "Crop recommendation failed");
    }
    return res.json();
  }

  async getFertilizerPlan(
    data: {
      crop: string;
      growth_stage: string;
      nitrogen: number;
      phosphorus: number;
      potassium: number;
      soil_type?: string;
      input_unit?: string;
    },
    lang?: string
  ) {
    const activeLang = this.getActiveLang(lang);
    const res = await fetch(`${getApiBaseUrl()}/recommendation/fertilizer?lang=${activeLang}`, {
      method: "POST",
      headers: this.getHeaders(false, activeLang),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Fertilizer calculation failed" }));
      throw new Error(err.detail || "Fertilizer calculation failed");
    }
    return res.json();
  }

  // --- 3. Weather & Mandi ---
  async getDistricts() {
    const res = await fetch(`${getApiBaseUrl()}/weather-mandi/districts`, {
      headers: this.getHeaders(),
    });
    if (!res.ok) return { total: 0, districts: [] };
    return res.json();
  }

  async getTalukas(district: string) {
    const params = new URLSearchParams({ district });
    const res = await fetch(`${getApiBaseUrl()}/weather-mandi/talukas?${params.toString()}`, {
      headers: this.getHeaders(),
    });
    if (!res.ok) return { district, total: 0, talukas: [], errorStatus: res.status };
    return res.json();
  }

  async getVillages(district: string, taluka: string, q?: string) {
    const params = new URLSearchParams({ district, taluka });
    if (q && q.trim()) params.set("q", q.trim());
    const res = await fetch(`${getApiBaseUrl()}/weather-mandi/villages?${params.toString()}`, {
      headers: this.getHeaders(),
    });
    if (!res.ok) return { district, taluka, total: 0, villages: [], errorStatus: res.status };
    return res.json();
  }

  async getWeather(
    district = "Nashik",
    lat?: number,
    lon?: number,
    lang?: string,
    forceRefresh = false,
    taluka?: string,
    village?: string
  ) {
    const activeLang = this.getActiveLang(lang);
    const params = new URLSearchParams({ district, lang: activeLang });
    if (taluka && taluka.trim()) {
      params.set("taluka", taluka.trim());
    }
    if (village && village.trim()) {
      params.set("village", village.trim());
    }
    if (lat !== undefined && lon !== undefined) {
      params.set("lat", String(lat));
      params.set("lon", String(lon));
    }
    if (forceRefresh) {
      params.set("force_refresh", "true");
    }
    const res = await fetch(`${getApiBaseUrl()}/weather-mandi/weather?${params.toString()}`, {
      headers: this.getHeaders(false, activeLang),
    });
    if (!res.ok) throw new Error("Failed to fetch weather data");
    return res.json();
  }

  async getMandiPrices(district = "Nashik", lang?: string, market?: string, forceRefresh = false) {
    const activeLang = this.getActiveLang(lang);
    const params = new URLSearchParams({ district, lang: activeLang });
    if (market && market !== "all") {
      params.set("market", market);
    }
    if (forceRefresh) {
      params.set("force_refresh", "true");
    }
    const res = await fetch(`${getApiBaseUrl()}/weather-mandi/mandi?${params.toString()}`, {
      headers: this.getHeaders(false, activeLang),
    });
    if (!res.ok) throw new Error("Failed to fetch mandi prices");
    return res.json();
  }

  // --- 4. Soil Health Card OCR & Calculator ---
  async parseSoilCard(file: File, district = "Nashik", lang?: string) {
    const activeLang = this.getActiveLang(lang);
    const formData = new FormData();
    formData.append("file", file);
    formData.append("district", district);

    const res = await fetch(`${getApiBaseUrl()}/soil-card/parse?lang=${activeLang}`, {
      method: "POST",
      headers: this.getHeaders(true, activeLang),
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Soil Card OCR parsing failed" }));
      throw new Error(err.detail || "Soil Card OCR parsing failed");
    }
    return res.json();
  }

  async calculateSoilCard(
    data: {
      nitrogen_kg_ha: number;
      phosphorus_kg_ha: number;
      potassium_kg_ha: number;
      ph: number;
      ec?: number;
      organic_carbon_percent?: number;
      sulphur_ppm?: number;
      zinc_ppm?: number;
      iron_ppm?: number;
      boron_ppm?: number;
      district?: string;
    },
    lang?: string
  ) {
    const activeLang = this.getActiveLang(lang);
    const res = await fetch(`${getApiBaseUrl()}/soil-card/calculate?lang=${activeLang}`, {
      method: "POST",
      headers: this.getHeaders(false, activeLang),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Soil Card calculation failed" }));
      throw new Error(err.detail || "Soil Card calculation failed");
    }
    return res.json();
  }

  // --- Legacy / Supporting Endpoints (kept non-breaking) ---
  async sendChatMessage(message: string, language = "mr", cropContext?: string) {
    const res = await fetch(`${getApiBaseUrl()}/chat/query`, {
      method: "POST",
      headers: this.getHeaders(false, language),
      body: JSON.stringify({ message, language, crop_context: cropContext }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Chat service unavailable" }));
      throw new Error(err.detail || "Chat service unavailable");
    }
    return res.json();
  }

  async sendChatImageMessage(file: File, message = "", language = "mr", cropContext?: string) {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("message", message);
    formData.append("language", language);
    if (cropContext) {
      formData.append("crop_context", cropContext);
    }
    const res = await fetch(`${getApiBaseUrl()}/chat/query-with-image`, {
      method: "POST",
      headers: this.getHeaders(true, language),
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Image diagnosis failed" }));
      throw new Error(err.detail || "Image diagnosis failed");
    }
    return res.json();
  }

  async getChatHistory() {
    const res = await fetch(`${getApiBaseUrl()}/chat/history`, {
      headers: this.getHeaders(false),
    });
    if (!res.ok) throw new Error("Failed to fetch chat history");
    return res.json();
  }

  async startNewChat() {
    const res = await fetch(`${getApiBaseUrl()}/chat/new`, {
      method: "POST",
      headers: this.getHeaders(false),
    });
    if (!res.ok) throw new Error("Failed to start new chat session");
    return res.json();
  }

  async getSchemes(lang?: string) {
    const activeLang = this.getActiveLang(lang);
    const res = await fetch(`${getApiBaseUrl()}/schemes?lang=${activeLang}`, {
      headers: this.getHeaders(false, activeLang),
    });
    if (!res.ok) throw new Error("Failed to fetch schemes");
    return res.json();
  }

  async getConsultationDesk(district = "Amravati", lang?: string) {
    const activeLang = this.getActiveLang(lang);
    const res = await fetch(
      `${getApiBaseUrl()}/consultation/desk?district=${encodeURIComponent(district)}&lang=${activeLang}`,
      { headers: this.getHeaders(false, activeLang) }
    );
    if (!res.ok) return null;
    return res.json();
  }

  async createConsultation(data: { crop: string; subject: string; description: string; district?: string }) {
    const res = await fetch(`${getApiBaseUrl()}/consultation/escalate`, {
      method: "POST",
      headers: this.getHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Failed to submit consultation" }));
      throw new Error(err.detail || "Failed to submit consultation");
    }
    return res.json();
  }

  async createConsultationWithImage(formData: FormData) {
    const res = await fetch(`${getApiBaseUrl()}/consultation/escalate-with-image`, {
      method: "POST",
      headers: this.getHeaders(true),
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Failed to submit consultation" }));
      throw new Error(err.detail || "Failed to submit consultation");
    }
    return res.json();
  }

  async getConsultationTickets(lang?: string) {
    const q = lang ? `?lang=${encodeURIComponent(lang)}` : "";
    return this.get(`/consultation/tickets${q}`);
  }

  async reviewTicket(ticketId: number, officerResponse: string, status: string = "resolved") {
    const res = await fetch(`${getApiBaseUrl()}/consultation/review`, {
      method: "POST",
      headers: this.getHeaders(),
      body: JSON.stringify({ ticket_id: ticketId, officer_response: officerResponse, status }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Review submission failed" }));
      throw new Error(err.detail || "Review submission failed");
    }
    return res.json();
  }

  // --- Generic HTTP helpers ---
  async get<T = any>(endpoint: string): Promise<T> {
    const res = await fetch(`${getApiBaseUrl()}${endpoint.startsWith("/") ? endpoint : "/" + endpoint}`, {
      headers: this.getHeaders(),
    });
    if (!res.ok) {
      if (res.status === 401 && typeof window !== "undefined" && localStorage.getItem("krishimitra_token")) {
        clearAuthSession();
        window.dispatchEvent(new Event("authExpired"));
      }
      const err = await res.json().catch(() => ({ detail: "Request failed" }));
      throw new Error(err.detail || `Request failed with status ${res.status}`);
    }
    return res.json();
  }

  async post<T = any>(endpoint: string, data?: any): Promise<T> {
    const res = await fetch(`${getApiBaseUrl()}${endpoint.startsWith("/") ? endpoint : "/" + endpoint}`, {
      method: "POST",
      headers: this.getHeaders(),
      body: data ? JSON.stringify(data) : undefined,
    });
    if (!res.ok) {
      if (res.status === 401 && typeof window !== "undefined" && localStorage.getItem("krishimitra_token")) {
        clearAuthSession();
        window.dispatchEvent(new Event("authExpired"));
      }
      const err = await res.json().catch(() => ({ detail: "Request failed" }));
      throw new Error(err.detail || `Request failed with status ${res.status}`);
    }
    return res.json();
  }

  async getPublicStats() {
    return this.get("/public/stats");
  }

  async getFarmerDashboardStats(lang?: string) {
    const activeLang = this.getActiveLang(lang);
    return this.get(`/dashboard/farmer-stats?lang=${activeLang}`);
  }

  async getAllQueries(lang?: string, type = "all", q = "") {
    const activeLang = this.getActiveLang(lang);
    const params = new URLSearchParams({ lang: activeLang });
    if (type && type !== "all") params.set("type", type);
    if (q.trim()) params.set("q", q.trim());
    return this.get(`/dashboard/queries?${params.toString()}`);
  }

  async getFullProfile(lang?: string) {
    const activeLang = this.getActiveLang(lang);
    return this.get(`/auth/profile?lang=${activeLang}`);
  }

  async updateProfile(data: {
    name?: string;
    district?: string;
    taluka?: string;
    village?: string;
    preferred_language?: string;
    crops?: string[];
    farm_name?: string;
    land_area_acres?: number;
    soil_type?: string;
    irrigation_source?: string;
    cropping_season?: string;
    preferred_apmc?: string;
  }) {
    const res = await fetch(`${getApiBaseUrl()}/auth/profile`, {
      method: "PUT",
      headers: this.getHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Profile update failed" }));
      throw new Error(err.detail || "Profile update failed");
    }
    return res.json();
  }

  async changePassword(currentPassword: string, newPassword: string) {
    return this.post("/auth/change-password", {
      current_password: currentPassword,
      new_password: newPassword,
    });
  }

  async deleteAccount(password: string, confirmText: string) {
    const res = await fetch(`${getApiBaseUrl()}/auth/account`, {
      method: "DELETE",
      headers: this.getHeaders(),
      body: JSON.stringify({
        password,
        confirm_text: confirmText,
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Account deletion failed" }));
      throw new Error(err.detail || "Account deletion failed");
    }
    return res.json();
  }

  async getAdminFarmers(lang?: string) {
    const q = lang ? `?lang=${encodeURIComponent(lang)}` : "";
    return this.get(`/admin/farmers${q}`);
  }

  async getAdminOverview() {
    return this.get("/admin/overview");
  }

  async getAdminFarmerActivity(farmerId: number, lang?: string) {
    const q = lang ? `?lang=${encodeURIComponent(lang)}` : "";
    return this.get(`/admin/farmers/${farmerId}/activity${q}`);
  }

  async updateFarmerStatus(farmerId: number, isActive: boolean) {
    const res = await fetch(`${getApiBaseUrl()}/admin/farmers/${farmerId}/status`, {
      method: "PATCH",
      headers: this.getHeaders(),
      body: JSON.stringify({ is_active: isActive }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Failed to update farmer status" }));
      throw new Error(err.detail || "Failed to update farmer status");
    }
    return res.json();
  }

  async assignConsultationTicket(ticketId: number, officerId: number | null) {
    const res = await fetch(`${getApiBaseUrl()}/consultation/tickets/${ticketId}/assign`, {
      method: "PATCH",
      headers: this.getHeaders(),
      body: JSON.stringify({ officer_id: officerId }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Failed to assign consultation ticket" }));
      throw new Error(err.detail || "Failed to assign consultation ticket");
    }
    return res.json();
  }

  async getAdminReports(lang?: string) {
    const activeLang = this.getActiveLang(lang);
    return this.get(`/admin/reports?lang=${encodeURIComponent(activeLang)}`);
  }

  async getOfficerOverview(lang?: string) {
    const activeLang = this.getActiveLang(lang);
    return this.get(`/officer/overview?lang=${encodeURIComponent(activeLang)}`);
  }

  async getOfficerSurveillance(lang?: string, district?: string) {
    const activeLang = this.getActiveLang(lang);
    const params = new URLSearchParams({ lang: activeLang });
    if (district) params.set("district", district);
    return this.get(`/officer/surveillance?${params.toString()}`);
  }

  async getOfficerFarmerActivity(farmerId: number, lang?: string) {
    const activeLang = this.getActiveLang(lang);
    return this.get(`/officer/farmers/${farmerId}/activity?lang=${encodeURIComponent(activeLang)}`);
  }

  async claimConsultationTicket(ticketId: number, lang?: string) {
    const activeLang = this.getActiveLang(lang);
    return this.post(`/consultation/tickets/${ticketId}/claim?lang=${encodeURIComponent(activeLang)}`);
  }

  async getAdminSettings() {
    return this.get("/admin/settings");
  }

  async updateAdminSettings(data: {
    disease_confidence_threshold?: number;
    kisan_helpline?: string;
    portal_announcement?: string;
    auto_escalate_uncertain?: boolean;
  }) {
    const res = await fetch(`${getApiBaseUrl()}/admin/settings`, {
      method: "PUT",
      headers: this.getHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Failed to save settings" }));
      throw new Error(err.detail || "Failed to save settings");
    }
    return res.json();
  }

  async deleteAdvisory(advisoryId: number) {
    const res = await fetch(`${getApiBaseUrl()}/advisories/${advisoryId}`, {
      method: "DELETE",
      headers: this.getHeaders(),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Failed to delete advisory" }));
      throw new Error(err.detail || "Failed to delete advisory");
    }
    return res.json();
  }

  async getAdminOfficers(lang?: string) {
    const q = lang ? `?lang=${encodeURIComponent(lang)}` : "";
    return this.get(`/admin/officers${q}`);
  }

  async createAdminOfficer(data: {
    name: string;
    email: string;
    phone: string;
    password: string;
    district: string;
    taluka?: string;
    village?: string;
    department_id?: string;
    preferred_language?: string;
  }) {
    return this.post("/admin/officers", data);
  }

  async updateAdminOfficer(
    officerId: number,
    data: {
      name?: string;
      email?: string;
      phone?: string;
      district?: string;
      taluka?: string;
      village?: string;
      department_id?: string;
      preferred_language?: string;
    }
  ) {
    const res = await fetch(`${getApiBaseUrl()}/admin/officers/${officerId}`, {
      method: "PATCH",
      headers: this.getHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Failed to update officer profile" }));
      throw new Error(err.detail || "Failed to update officer profile");
    }
    return res.json();
  }

  async updateOfficerStatus(officerId: number, isActive: boolean) {
    const res = await fetch(`${getApiBaseUrl()}/admin/officers/${officerId}/status`, {
      method: "PATCH",
      headers: this.getHeaders(),
      body: JSON.stringify({ is_active: isActive }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Failed to update officer status" }));
      throw new Error(err.detail || "Failed to update officer status");
    }
    return res.json();
  }

  async resetOfficerPassword(officerId: number, newPassword: string) {
    return this.post(`/admin/officers/${officerId}/reset-password`, {
      new_password: newPassword,
    });
  }

  async getAdvisories(district?: string, includeInactive = false, lang?: string) {
    const activeLang = this.getActiveLang(lang);
    const params = new URLSearchParams();
    if (district) params.set("district", district);
    if (includeInactive) params.set("include_inactive", "true");
    params.set("lang", activeLang);
    const q = params.toString();
    return this.get(`/advisories?${q}`);
  }

  async createAdvisory(
    data: {
      title: string;
      district?: string;
      crop?: string;
      content?: string;
      advisory_type?: string;
    },
    lang?: string
  ) {
    const activeLang = this.getActiveLang(lang);
    return this.post(`/advisories?lang=${encodeURIComponent(activeLang)}`, data);
  }

  async updateAdvisory(
    id: number,
    data: {
      title?: string;
      district?: string;
      crop?: string;
      content?: string;
      advisory_type?: string;
      is_active?: boolean;
    },
    lang?: string
  ) {
    const activeLang = this.getActiveLang(lang);
    const res = await fetch(`${getApiBaseUrl()}/advisories/${id}?lang=${encodeURIComponent(activeLang)}`, {
      method: "PATCH",
      headers: this.getHeaders(),
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Failed to update advisory" }));
      throw new Error(err.detail || "Failed to update advisory");
    }
    return res.json();
  }

  async toggleAdvisory(id: number, lang?: string) {
    const activeLang = this.getActiveLang(lang);
    const res = await fetch(`${getApiBaseUrl()}/advisories/${id}/toggle?lang=${encodeURIComponent(activeLang)}`, {
      method: "PATCH",
      headers: this.getHeaders(),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Failed to toggle advisory" }));
      throw new Error(err.detail || "Failed to toggle advisory");
    }
    return res.json();
  }

  async getHelpGuide(lang?: string, category = "all", q = "") {
    const activeLang = this.getActiveLang(lang);
    const params = new URLSearchParams();
    params.set("lang", activeLang);
    if (category && category !== "all") params.set("category", category);
    if (q.trim()) params.set("q", q.trim());
    return this.get(`/help/guide?${params.toString()}`);
  }
}

export const apiClient = new ApiClient();
