import api from "@/services/api";
import { ENV } from "@/config/environment";
import {
  ProfileRecord,
  ProfileType,
  ProfileListResponse,
  ProfileDetailResponse,
  ProfileMutationResponse,
} from "../types";

export const profileService = {
  getProfiles: async (
    type?: ProfileType,
    search?: string
  ): Promise<ProfileRecord[]> => {
    const params: Record<string, string> = {
      limit: '1000', // Match web client: fetch all profiles in one call
    };
    // Backend expects 'profileType', not 'type'
    if (type) params.profileType = type;
    if (search) params.search = search;

    const response = await api.get<ProfileListResponse>("/api/profiles", { params });
    if (response.data && response.data.success) {
      return response.data.data || [];
    }
    return [];
  },

  getProfileById: async (id: string): Promise<ProfileRecord | null> => {
    const response = await api.get<ProfileDetailResponse>(`/api/profiles/${id}`);
    if (response.data && response.data.success) {
      return response.data.data || null;
    }
    return null;
  },

  createProfile: async (
    data: Partial<ProfileRecord>
  ): Promise<ProfileMutationResponse> => {
    const response = await api.post<ProfileMutationResponse>("/api/profiles", data);
    return response.data;
  },

  updateProfile: async (
    id: string,
    data: Partial<ProfileRecord>
  ): Promise<ProfileMutationResponse> => {
    const response = await api.put<ProfileMutationResponse>(`/api/profiles/${id}`, data);
    return response.data;
  },

  deleteProfile: async (id: string): Promise<ProfileMutationResponse> => {
    const response = await api.delete<ProfileMutationResponse>(`/api/profiles/${id}`);
    return response.data;
  },

  uploadDocument: async (
    profileId: string,
    formData: FormData,
    profileType?: ProfileType | string
  ): Promise<ProfileMutationResponse> => {
    const url = profileType
      ? `/api/profiles/${profileId}/documents?profileType=${encodeURIComponent(profileType)}`
      : `/api/profiles/${profileId}/documents`;
    const response = await api.post<ProfileMutationResponse>(url, formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
    return response.data;
  },

  deleteDocument: async (
    profileId: string,
    docId: string
  ): Promise<ProfileMutationResponse> => {
    const response = await api.delete<ProfileMutationResponse>(
      `/api/profiles/${profileId}/documents/${docId}`
    );
    return response.data;
  },

  getDocumentDownloadUrl: (filename: string): string => {
    return `${ENV.API_BASE_URL}/api/profiles/documents/file/${encodeURIComponent(filename)}`;
  },
};

export default profileService;
