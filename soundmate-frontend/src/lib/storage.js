// src/lib/storage.js
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createJSONStorage } from 'zustand/middleware';

// zustand용 JSON storage (AsyncStorage 사용)
export const jsonAsync = () => createJSONStorage(() => AsyncStorage);
