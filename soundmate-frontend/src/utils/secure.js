// src/utils/secure.js
import * as SecureStore from 'expo-secure-store';

export const setSecret = (k, v) => SecureStore.setItemAsync(k, v);
export const getSecret = k => SecureStore.getItemAsync(k);
export const delSecret = k => SecureStore.deleteItemAsync(k);
