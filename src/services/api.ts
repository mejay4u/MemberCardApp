import axios, { AxiosInstance } from 'axios';
import { API_BASE_URL, ENDPOINTS } from '../config/api.config';
import { MemberCardResponse } from '../types';

const client: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10_000,
  headers: { 'Content-Type': 'application/json' },
});

/**
 * Fetches the member card data including front/back card images
 * encoded as base64 byte arrays from the backend.
 */
export const fetchMemberCard = async (): Promise<MemberCardResponse> => {
  const response = await client.get<MemberCardResponse>(ENDPOINTS.memberCard);
  return response.data;
};
