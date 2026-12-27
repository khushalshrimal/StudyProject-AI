import type { NextFunction, Request, Response } from 'express';

declare global {
  namespace Express {
    interface Request {
      userId: string;
    }
  }
}

const SAFE_USER_ID = /^[a-zA-Z0-9_-]{3,64}$/;

export function userContextMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  const headerUser = req.header('X-StudyProject-User')?.trim();
  if (headerUser && SAFE_USER_ID.test(headerUser)) {
    req.userId = headerUser;
  } else {
    req.userId = 'default-student';
  }
  next();
}
