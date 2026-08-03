import { supabase } from '../lib/supabase.ts';

export async function getOrCreateUser(uid: string, email: string) {
  try {
    const dbRow = {
      uid,
      email,
      created_at: new Date().toISOString(),
    };

    // First try standard snake_case schema upsert
    const { data, error } = await supabase
      .from('users')
      .upsert(dbRow, { onConflict: 'uid' })
      .select();

    if (error) {
      console.warn("Failed to upsert user with standard snake_case schema, trying camelCase schema fallback:", error.message);
      
      const fallbackRow = {
        uid,
        email,
        createdAt: new Date().toISOString(),
      };
      
      const { data: fallbackData, error: fallbackError } = await supabase
        .from('users')
        .upsert(fallbackRow, { onConflict: 'uid' })
        .select();
        
      if (fallbackError) {
        console.warn("Fallback user upsert also failed (this is expected if RLS is enabled or users table is protected):", fallbackError.message);
        return null;
      }
      return fallbackData ? fallbackData[0] : null;
    }

    return data ? data[0] : null;
  } catch (error) {
    console.warn("Database user upsert was bypassed in Supabase:", error);
    return null;
  }
}
