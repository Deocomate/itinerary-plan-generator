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

  getTemplates: async () => {
    try {
      const response = await apiClient.get("/templates");
      if (response.data && response.data.error) return {}; // Handle API errors gracefully
      return response.data;
    } catch (error) {
      console.error("Error fetching Templates data:", error);
      return {};
    }
  },

  saveTemplate: async (payload) => {
    try {
      const response = await apiClient.post("/templates", payload);
      return response.data;
    } catch (error) {
      console.error("Error saving template:", error);
      throw error;
    }
  },

  deleteTemplate: async (id) => {
    try {
      const response = await apiClient.delete(`/templates/${id}`);
      return response.data;
    } catch (error) {
      console.error("Error deleting template:", error);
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
};
