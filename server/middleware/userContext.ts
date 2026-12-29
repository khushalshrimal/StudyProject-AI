import type { NextFunction, Request, Response } from 'express';
import { verifySupabaseJwt } from '../lib/supabase.ts';

declare global {
  namespace Express {
    interface Request {
      userId: string | null;
      accessToken: string | null;
      isGuest: boolean;
      invalidToken: boolean;
    }
  }
}

export async function userContextMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  const authHeader = req.header('Authorization')?.trim();

  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    const token = authHeader.slice(7).trim();
    if (!token) {
      req.userId = null;
      req.accessToken = null;
      req.isGuest = true;
      req.invalidToken = true;
      return next();
    }

    const verifiedUser = await verifySupabaseJwt(token);
    if (!verifiedUser) {
      req.userId = null;
      req.accessToken = null;
      req.isGuest = true;
      req.invalidToken = true;
      return next();
    }

    req.userId = verifiedUser.id;
    req.accessToken = token;
    req.isGuest = false;
    req.invalidToken = false;
    return next();
  }

  req.userId = null;
  req.accessToken = null;
  req.isGuest = true;
  req.invalidToken = false;
  return next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (req.invalidToken) {
    return res
      .status(401)
      .json({ error: 'Invalid or expired session. Please log in again.' });
  }
  if (req.isGuest || !req.userId || !req.accessToken) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  return next();
}
