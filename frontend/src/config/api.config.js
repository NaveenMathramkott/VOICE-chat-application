// src/config/api.config.js
import { Platform } from 'react-native';

// For Android Emulator, use 10.0.2.2. For iOS Simulator, use localhost. 
// For real devices, use your machine's Local IP (e.g., 192.168.1.XX).
// const BASE_HOST = Platform.OS === 'android' ? '10.0.2.2' : 'localhost';
export const BASE_URL = `http://192.168.1.147:5000`; 
export const API_URL = `${BASE_URL}/api`;
export const SOCKET_URL = BASE_URL;
