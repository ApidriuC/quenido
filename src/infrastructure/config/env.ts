export type ServerConfig = { url: string; publishableKey: string };

export function parseServerConfig(url: string | undefined, publishableKey: string | undefined): ServerConfig {
  if (!url || !publishableKey) throw new Error('Faltan los datos del servidor. Copia .env.example como .env.local y complétalo.');
  if (!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url)) throw new Error('La dirección del servidor debe ser https://<proyecto>.supabase.co');
  if (!/^sb_publishable_[\w-]{20,}$/.test(publishableKey)) throw new Error('Usa solo la llave pública (sb_publishable_). La secreta nunca va en la app.');
  return { url, publishableKey };
}

export const readServerConfig = () => parseServerConfig(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
