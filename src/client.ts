import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import type { Database } from './database.types';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const connection = url && key ? createClient<Database>(url, key, {
  auth: Platform.OS === 'web'
    ? { persistSession: typeof window !== 'undefined', autoRefreshToken: typeof window !== 'undefined' }
    : { storage: AsyncStorage, detectSessionInUrl: false },
}) : null;
