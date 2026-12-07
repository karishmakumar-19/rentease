import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const DEFAULT_SUPABASE_URL = 'https://ncujioykoehothiazopc.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5jdWppb3lrb2Vob3RoaWF6b3BjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2MzU4NTQsImV4cCI6MjExMjIxMTg1NH0.hTPYxDHn5oGnXvesElmO4O3j3PlDOnaaVQ6mTb9x_bU';

function cleanEnvValue(value: unknown): string {
  if (typeof value !== 'string') return '';
  let trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    trimmed = trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function resolveSupabaseUrl(rawValue: unknown): string {
  const cleaned = cleanEnvValue(rawValue);
  if (!cleaned) return DEFAULT_SUPABASE_URL;

  const upper = cleaned.toUpperCase();
  if (upper.includes('YOUR_SUPABASE') || upper.includes('MY_SUPABASE')) {
    return DEFAULT_SUPABASE_URL;
  }

  const candidate = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin;
    }
  } catch {
    return DEFAULT_SUPABASE_URL;
  }

  return DEFAULT_SUPABASE_URL;
}

function resolveSupabaseAnonKey(rawValue: unknown): string {
  const cleaned = cleanEnvValue(rawValue);
  if (!cleaned) return DEFAULT_SUPABASE_ANON_KEY;

  const upper = cleaned.toUpperCase();
  if (upper.includes('YOUR_SUPABASE') || upper.includes('MY_SUPABASE')) {
    return DEFAULT_SUPABASE_ANON_KEY;
  }

  return cleaned;
}

export const SUPABASE_URL = resolveSupabaseUrl(import.meta.env.VITE_SUPABASE_URL);
const SUPABASE_ANON_KEY = resolveSupabaseAnonKey(import.meta.env.VITE_SUPABASE_ANON_KEY);

let clientInstance: SupabaseClient | null = null;
let initError: string | null = null;

try {
  clientInstance = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  });
} catch (err) {
  clientInstance = null;
  initError = err instanceof Error ? err.message : 'Unable to initialize Supabase client.';
}

export const supabase: SupabaseClient | null = clientInstance;
export const isSupabaseConfigured = Boolean(clientInstance);
export const supabaseConfigError = initError;

export function getSupabaseClient(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      supabaseConfigError ||
        'Supabase connection is not configured yet. Please check your Supabase URL and anon key.'
    );
  }
  return supabase;
}

export interface SupabaseErrorLike {
  message?: string;
  details?: string | null;
  hint?: string | null;
  code?: string | null;
  status?: number;
}

export function formatSupabaseError(
  error: SupabaseErrorLike,
  httpStatus?: number,
  statusText?: string
): Error {
  const resolvedStatus = httpStatus ?? error.status;
  const statusPrefix = resolvedStatus
    ? `HTTP ${resolvedStatus}${statusText ? ` ${statusText}` : ''}`
    : 'Supabase Error';

  const parts = [`[${statusPrefix}] ${error.message || 'Unknown Supabase error'}`];
  if (error.code) parts.push(`Code: ${error.code}`);
  if (error.details) parts.push(`Details: ${error.details}`);
  if (error.hint) parts.push(`Hint: ${error.hint}`);

  return new Error(parts.join(' — '));
}
