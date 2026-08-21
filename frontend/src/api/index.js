import axios from "axios";

// Tự động nhận diện: Nếu chạy npm run dev thì gọi localhost:8999, nếu chạy build thì gọi path tương đối
const baseURL = import.meta.env.DEV ? "http://localhost:8999/api" : "/api";

const apiClient = axios.create({
  baseURL: baseURL,
  headers: {
    "Content-Type": "application/json",
  },
});

export const ApiService = {
  getHotels: async () => {
    try {
      const response = await apiClient.get("/hotels");
      if (response.data && response.data.error) return {}; // Handle API errors gracefully
      return response.data;
    } catch (error) {
      console.error("Error fetching Hotels data:", error);
      return {};
    }
  },

  saveHotel: async (payload) => {
    try {
      const response = await apiClient.post("/hotels", payload);
      return response.data;
    } catch (error) {
      console.error("Error saving hotel:", error);
      throw error;
    }
  },

  deleteHotel: async (id) => {
    try {
      const response = await apiClient.delete(`/hotels/${id}`);
      return response.data;
    } catch (error) {
      console.error("Error deleting hotel:", error);
      throw error;
    }
  },

  deleteHotelsBatch: async (ids) => {
    try {
      const response = await apiClient.post("/hotels/batch-delete", { ids });
      return response.data;
    } catch (error) {
      console.error("Error batch deleting hotels:", error);
      throw error;
    }
  },

  getLocations: async () => {
    try {
      const response = await apiClient.get("/locations");
      return response.data;
    } catch (error) {
      console.error("Error fetching Locations data:", error);
      return [];
    }
  },

  saveLocation: async (payload) => {
    try {
      const response = await apiClient.post("/locations", payload);
      return response.data;
    } catch (error) {
      console.error("Error saving location:", error);
      throw error;
    }
  },

  deleteLocation: async (code) => {
    try {
      const response = await apiClient.delete(`/locations/${code}`);
      return response.data;
    } catch (error) {
      console.error("Error deleting location:", error);
      throw error;
    }
  },

  deleteLocationsBatch: async (codes) => {
    try {
      const response = await apiClient.post("/locations/batch-delete", { codes });
      return response.data;
    } catch (error) {
      console.error("Error batch deleting locations:", error);
      throw error;
    }
  },

  getTours: async () => {
    try {
      const response = await apiClient.get("/tours");
      if (response.data && response.data.error) return {}; // Handle API errors gracefully
      return response.data;
    } catch (error) {
      console.error("Error fetching Tours data:", error);
      return {};
    }
  },

  saveTour: async (payload) => {
    try {
      const response = await apiClient.post("/tours", payload);
      return response.data;
    } catch (error) {
      console.error("Error saving tour:", error);
      throw error;
    }
  },

  deleteTour: async (id) => {
    try {
      const response = await apiClient.delete(`/tours/${id}`);
      return response.data;
    } catch (error) {
      console.error("Error deleting tour:", error);
      throw error;
    }
  },

  deleteToursBatch: async (ids) => {
    try {
      const response = await apiClient.post("/tours/batch-delete", { ids });
      return response.data;
    } catch (error) {
      console.error("Error batch deleting tours:", error);
      throw error;
    }
  },

  generateDocument: async (payload) => {
    try {
      // Note: responseType 'blob' is important for downloading .docx files
      const response = await apiClient.post("/generate/docx", payload, {
        responseType: "blob",
      });
      return response.data;
    } catch (error) {
      console.error("Error generating document:", error);
      throw error;
    }
  },

  generateDocumentToDownloads: async (payload) => {
    try {
      const response = await apiClient.post("/generate/docx/downloads", payload);
      return response.data;
    } catch (error) {
      console.error("Error saving document to Downloads:", error);
      throw error;
    }
  },

  getDraft: async () => {
    try {
      const response = await apiClient.get("/draft");
      return response.data;
    } catch (error) {
      console.error("Error loading draft:", error);
      return null;
    }
  },

  saveDraft: async (payload) => {
    try {
      const response = await apiClient.put("/draft", payload);
      return response.data;
    } catch (error) {
      console.error("Error saving draft:", error);
      throw error;
    }
  },

  deleteDraft: async () => {
    try {
      const response = await apiClient.delete("/draft");
      return response.data;
    } catch (error) {
      console.error("Error deleting draft:", error);
      throw error;
    }
  },

  getConditions: async () => {
    try {
      const response = await apiClient.get("/conditions");
      return Array.isArray(response.data) ? response.data : [];
    } catch (error) {
      console.error("Error fetching conditions:", error);
      return [];
    }
  },

  saveCondition: async (payload) => {
    try {
      const response = await apiClient.post("/conditions", payload);
      return response.data;
    } catch (error) {
      console.error("Error saving condition:", error);
      throw error;
    }
  },

  deleteCondition: async (id) => {
    try {
      const response = await apiClient.delete(`/conditions/${id}`);
      return response.data;
    } catch (error) {
      console.error("Error deleting condition:", error);
      throw error;
    }
  },

  deleteConditionsBatch: async (ids) => {
    try {
      const response = await apiClient.post("/conditions/batch-delete", { ids });
      return response.data;
    } catch (error) {
      console.error("Error batch deleting conditions:", error);
      throw error;
    }
  },

  exportConfig: async () => {
    try {
      const response = await apiClient.get("/config/export");
      return response.data;
    } catch (error) {
      console.error("Error exporting config:", error);
      throw error;
    }
  },

  importConfig: async (payload, mode = "replace") => {
    try {
      const response = await apiClient.post("/config/import", {
        ...payload,
        mode,
      });
      return response.data;
    } catch (error) {
      console.error("Error importing config:", error);
      throw error;
    }
  },

  resetConfig: async () => {
    try {
      const response = await apiClient.post("/config/reset");
      return response.data;
    } catch (error) {
      console.error("Error resetting config:", error);
      throw error;
    }
  },
};
