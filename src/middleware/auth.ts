import { Request, Response, NextFunction } from 'express';
import { supabase } from '../lib/supabase.ts';
import { getOrCreateUser } from '../db/users.ts';

export interface AuthRequest extends Request {
  user?: {
    uid: string;
    email: string;
  };
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing token' });
  }

  const token = authHeader.split('Bearer ')[1];
  try {
    // Verify Supabase access token (JWT)
    const { data: { user }, error } = await supabase.auth.getUser(token);
    
    if (error || !user) {
      throw error || new Error('No user returned from Supabase');
    }

    req.user = {
      uid: user.id,
      email: user.email || '',
    };
    
    // Automatically synchronize the user to the Postgres users table (non-blocking)
    if (user.id && user.email) {
      try {
        await getOrCreateUser(user.id, user.email);
      } catch (syncErr) {
        console.warn('Failed to synchronize user profile to Postgres users table (this is normal if RLS policies are enabled):', syncErr);
      }
    }
    
    next();
  } catch (error) {
    console.error('Error verifying Supabase Access token:', error);
    return res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
};
