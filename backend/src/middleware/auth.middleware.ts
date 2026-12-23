import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { repositories } from '../repositories/index.js';
import { User, UserPublic } from '../types/models.js';
import { AppError } from '../utils/errors.js';

export const AUTH_COOKIE_NAME = 'knowledgeos_token';

export interface JwtPayloadData {
  sub: string;
  email: string;
  tokenVersion: number;
}

declare global {
  namespace Express {
    interface Request {
      user?: UserPublic;
      userTokenVersion?: number;
    }
  }
}

export function toPublicUser(user: User): UserPublic {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export function getAuthCookieOptions() {
  return {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  };
}

export function signAuthToken(user: User): string {
  const payload: JwtPayloadData = {
    sub: user.id,
    email: user.email,
    tokenVersion: user.tokenVersion,
  };
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = req.cookies?.[AUTH_COOKIE_NAME];
    if (!token || typeof token !== 'string') {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    let decoded: JwtPayloadData;
    try {
      decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayloadData;
    } catch {
      throw new AppError('Session expired or invalid', 401, 'INVALID_TOKEN');
    }

    if (!decoded?.sub) {
      throw new AppError('Invalid authentication token', 401, 'INVALID_TOKEN');
    }

    const user = await repositories.users.findById(decoded.sub);
    if (!user || user.tokenVersion !== decoded.tokenVersion) {
      throw new AppError('Session is no longer valid', 401, 'SESSION_REVOKED');
    }

    req.user = toPublicUser(user);
    req.userTokenVersion = user.tokenVersion;
    next();
  } catch (err) {
    next(err);
  }
}
