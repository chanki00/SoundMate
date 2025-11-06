import AsyncStorage from '@react-native-async-storage/async-storage';

export const setItem = (k, v) => AsyncStorage.setItem(k, v);
export const getItem = k => AsyncStorage.getItem(k);
export const delItem = k => AsyncStorage.removeItem(k);
