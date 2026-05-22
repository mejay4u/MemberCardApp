import { Platform } from 'react-native';

// .NET Core default dev ports: HTTP 5000, HTTPS 5001.
// Android emulator routes localhost through 10.0.2.2.
// For a physical device replace EMULATOR_HOST with your machine's LAN IP.
const EMULATOR_HOST = '10.0.2.2';
const API_PORT = 5000;

export const API_BASE_URL: string =
  Platform.OS === 'android'
    ? `http://${EMULATOR_HOST}:${API_PORT}`
    : `http://localhost:${API_PORT}`;

export const ENDPOINTS = {
  memberCard: '/api/member-card',
} as const;
