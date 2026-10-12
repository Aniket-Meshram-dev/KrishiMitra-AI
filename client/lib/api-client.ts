/**
 * KrishiMitra AI - Unified API Client Bridge
 * Connects Next.js Frontend (/client) to FastAPI Backend (/server)
 */

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

class ApiClient {
  private getHeaders(isMultipart = false): HeadersInit {
    const headers: Record<string, string> = {};
    if (!isMultipart) {
      headers["Content-Type"] = "application/json";
    }
    if (typeof window !== "undefined") {
      const token = localStorage.getItem("krishimitra_token");
      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }
      const lang = localStorage.getItem("krishimitra_lang") || "mr";
      headers["Accept-Language"] = lang;
    } else {
      headers["Accept-Language"] = "mr";
    }
    return headers;
  }

  // --- Authentication ---
  async register(data: any) {
    const res = await fetch(`${API_BASE_URL}/auth/register`, {
      method: "POST",
      headers: this.getHeaders(),
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Registration failed" }));
      throw new Error(err.detail || "Registration failed");
    }
    return res.json();
  }

  async login(phone: string, password: string) {
    const res = await fetch(`${API_BASE_URL}/auth/login`, {
      method: "POST",
      headers: this.getHeaders(),
      body: JSON.stringify({ phone, password })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Invalid credentials" }));
      throw new Error(err.detail || "Invalid credentials");
    }
    const data = await res.json();
    if (typeof window !== "undefined" && data.access_token) {
      localStorage.setItem("krishimitra_token", data.access_token);
      localStorage.setItem("krishimitra_user", JSON.stringify(data.user));
    }
    return data;
  }

  async getMe() {
    const res = await fetch(`${API_BASE_URL}/auth/me`, {
      headers: this.getHeaders()
    });
    if (!res.ok) return null;
    return res.json();
  }

  // --- Plant Disease Diagnostics ---
  async detectDisease(file: File, cropHint?: string) {
    const formData = new FormData();
    formData.append("file", file);
    if (cropHint) {
      formData.append("crop_hint", cropHint);
    }

    const res = await fetch(`${API_BASE_URL}/disease/detect`, {
      method: "POST",
      headers: this.getHeaders(true),
      body: formData
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Disease diagnosis failed" }));
      throw new Error(err.detail || "Disease diagnosis failed");
    }
    return res.json();
  }

  async getScanHistory() {
    const res = await fetch(`${API_BASE_URL}/disease/history`, {
      headers: this.getHeaders()
    });
    if (!res.ok) return [];
    return res.json();
  }

  // --- Conversational RAG Assistant ---
  async sendChatMessage(message: string, language = "mr", cropContext?: string) {
    const res = await fetch(`${API_BASE_URL}/chat/query`, {
      method: "POST",
      headers: this.getHeaders(),
      body: JSON.stringify({ message, language, crop_context: cropContext })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Chat service unavailable" }));
      throw new Error(err.detail || "Chat service unavailable");
    }
    return res.json();
  }

  // --- Crop & Fertilizer Recommendations ---
  async getCropRecommendation(soilData: {
    nitrogen: number;
    phosphorus: number;
    potassium: number;
    temperature: number;
    humidity: number;
    ph: number;
    rainfall: number;
  }) {
    const res = await fetch(`${API_BASE_URL}/recommendation/crop`, {
      method: "POST",
      headers: this.getHeaders(),
      body: JSON.stringify(soilData)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Crop recommendation failed" }));
      throw new Error(err.detail || "Crop recommendation failed");
    }
    return res.json();
  }

  async getFertilizerPlan(data: {
    crop: string;
    growth_stage: string;
    nitrogen: number;
    phosphorus: number;
    potassium: number;
    soil_type?: string;
  }) {
    const res = await fetch(`${API_BASE_URL}/recommendation/fertilizer`, {
      method: "POST",
      headers: this.getHeaders(),
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Fertilizer calculation failed" }));
      throw new Error(err.detail || "Fertilizer calculation failed");
    }
    return res.json();
  }

  // --- Weather & Mandi ---
  async getWeather(district = "Nashik") {
    const res = await fetch(`${API_BASE_URL}/weather-mandi/weather?district=${encodeURIComponent(district)}`, {
      headers: this.getHeaders()
    });
    if (!res.ok) throw new Error("Failed to fetch weather data");
    return res.json();
  }

  async getMandiPrices(district = "Nashik") {
    const res = await fetch(`${API_BASE_URL}/weather-mandi/mandi?district=${encodeURIComponent(district)}`, {
      headers: this.getHeaders()
    });
    if (!res.ok) throw new Error("Failed to fetch mandi prices");
    return res.json();
  }

  // --- Soil Health Card OCR ---
  async parseSoilCard(file: File) {
    const formData = new FormData();
    formData.append("file", file);

    const res = await fetch(`${API_BASE_URL}/soil-card/parse`, {
      method: "POST",
      headers: this.getHeaders(true),
      body: formData
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Soil Card OCR parsing failed" }));
      throw new Error(err.detail || "Soil Card OCR parsing failed");
    }
    return res.json();
  }

  async calculateSoilCard(data: {
    nitrogen_kg_ha: number;
    phosphorus_kg_ha: number;
    potassium_kg_ha: number;
    ph: number;
    ec?: number;
    organic_carbon_percent?: number;
    is_example?: boolean;
  }) {
    const res = await fetch(`${API_BASE_URL}/soil-card/calculate`, {
      method: "POST",
      headers: this.getHeaders(),
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Soil Card calculation failed" }));
      throw new Error(err.detail || "Soil Card calculation failed");
    }
    return res.json();
  }

  // --- Government Schemes ---
  async getSchemes() {
    const res = await fetch(`${API_BASE_URL}/schemes`);
    if (!res.ok) throw new Error("Failed to fetch schemes");
    return res.json();
  }

  // --- Expert Escalation & Consultation ---
  async createConsultation(data: { crop: string; subject: string; description: string; district?: string }) {
    const res = await fetch(`${API_BASE_URL}/consultation/escalate`, {
      method: "POST",
      headers: this.getHeaders(),
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Failed to submit consultation" }));
      throw new Error(err.detail || "Failed to submit consultation");
    }
    return res.json();
  }

  async getConsultationTickets() {
    const res = await fetch(`${API_BASE_URL}/consultation/tickets`, {
      headers: this.getHeaders()
    });
    if (!res.ok) return [];
    return res.json();
  }

  async reviewTicket(ticketId: number, officerResponse: string) {
    const res = await fetch(`${API_BASE_URL}/consultation/review`, {
      method: "POST",
      headers: this.getHeaders(),
      body: JSON.stringify({ ticket_id: ticketId, officer_response: officerResponse })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Review submission failed" }));
      throw new Error(err.detail || "Review submission failed");
    }
    return res.json();
  }

  // --- Generic HTTP helpers ---
  async get(endpoint: string) {
    const res = await fetch(`${API_BASE_URL}${endpoint.startsWith("/") ? endpoint : "/" + endpoint}`, {
      headers: this.getHeaders()
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Request failed" }));
      throw new Error(err.detail || `Request failed with status ${res.status}`);
    }
    return res.json();
  }

  async post(endpoint: string, data?: any) {
    const res = await fetch(`${API_BASE_URL}${endpoint.startsWith("/") ? endpoint : "/" + endpoint}`, {
      method: "POST",
      headers: this.getHeaders(),
      body: data ? JSON.stringify(data) : undefined
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Request failed" }));
      throw new Error(err.detail || `Request failed with status ${res.status}`);
    }
    return res.json();
  }

  // --- Real Database Stats ---
  async getPublicStats() {
    return this.get("/public/stats");
  }

  async getFarmerDashboardStats() {
    return this.get("/dashboard/farmer-stats");
  }

  async getAdminFarmers() {
    return this.get("/admin/farmers");
  }
}

export const apiClient = new ApiClient();
