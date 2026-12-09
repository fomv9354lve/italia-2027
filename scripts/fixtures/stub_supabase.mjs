// Sustituto de https://esm.sh/@supabase/supabase-js para las pruebas: el cliente es el que deja el arnés en globalThis.__sb.
export const createClient = () => globalThis.__sb;
