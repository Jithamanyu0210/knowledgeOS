import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import bcrypt from 'bcrypt';
import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../config/env.js';
import {
  AUTH_COOKIE_NAME,
  getAuthCookieOptions,
  JwtPayloadData,
  signAuthToken,
  toPublicUser,
} from '../middleware/auth.middleware.js';
import { repositories } from '../repositories/index.js';
import { AppError } from '../utils/errors.js';

const BCRYPT_ROUNDS = 12;

function getClearCookieOptions() {
  const { maxAge: _maxAge, ...clearOpts } = getAuthCookieOptions();
  return clearOpts;
}

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { name, email, password } = req.body as {
      name: string;
      email: string;
      password: string;
    };

    const existing = await repositories.users.findByEmail(email);
    if (existing) {
      throw new AppError('An account with this email already exists', 409, 'DUPLICATE_EMAIL');
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const now = new Date().toISOString();

    const user = await repositories.users.create({
      id: uuidv4(),
      name: name.trim(),
      email: email.trim().toLowerCase(),
      passwordHash,
      role: 'user',
      tokenVersion: 1,
      createdAt: now,
      updatedAt: now,
    });

    // Initialize default settings for the new user
    await repositories.settings.upsert({
      userId: user.id,
      theme: 'system',
      aiPreferredTone: 'detailed',
      aiMaxCitations: 5,
      dailyRevisionGoal: 5,
      updatedAt: now,
    });

    const token = signAuthToken(user);
    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());

    res.status(201).json({
      success: true,
      data: {
        user: toPublicUser(user),
      },
    });
  } catch (err) {
    if (err instanceof Error && err.message === 'DUPLICATE_EMAIL') {
      next(new AppError('An account with this email already exists', 409, 'DUPLICATE_EMAIL'));
      return;
    }
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { email, password } = req.body as { email: string; password: string };

    const user = await repositories.users.findByEmail(email);
    if (!user) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    const token = signAuthToken(user);
    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());

    res.status(200).json({
      success: true,
      data: {
        user: toPublicUser(user),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const token = req.cookies?.[AUTH_COOKIE_NAME];
    if (token && typeof token === 'string') {
      try {
        const decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayloadData;
        if (decoded?.sub) {
          const user = await repositories.users.findById(decoded.sub);
          if (user) {
            await repositories.users.update(user.id, {
              tokenVersion: user.tokenVersion + 1,
            });
          }
        }
      } catch {
        // Token already expired or invalid; still clear the cookie cleanly
      }
    }

    res.clearCookie(AUTH_COOKIE_NAME, getClearCookieOptions());

    res.status(200).json({
      success: true,
      data: {
        message: 'Logged out successfully',
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function me(req: Request, res: Response): Promise<void> {
  res.status(200).json({
    success: true,
    data: {
      user: req.user,
    },
  });
}

export async function updateProfile(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { name } = req.body as { name: string };
    const updated = await repositories.users.update(userId, { name: name.trim() });
    if (!updated) {
      throw new AppError('User account not found', 404, 'USER_NOT_FOUND');
    }
    res.status(200).json({
      success: true,
      data: { user: toPublicUser(updated) },
    });
  } catch (err) {
    next(err);
  }
}

export async function changePassword(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;
    const { currentPassword, newPassword } = req.body as {
      currentPassword: string;
      newPassword: string;
    };

    const user = await repositories.users.findById(userId);
    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }

    const matches = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!matches) {
      throw new AppError('Current password is incorrect', 401, 'INVALID_PASSWORD');
    }

    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    const updated = await repositories.users.update(userId, {
      passwordHash,
      tokenVersion: user.tokenVersion + 1,
    });

    if (updated) {
      const freshToken = signAuthToken(updated);
      res.cookie(AUTH_COOKIE_NAME, freshToken, getAuthCookieOptions());
    }

    res.status(200).json({
      success: true,
      data: { message: 'Password updated successfully' },
    });
  } catch (err) {
    next(err);
  }
}

export async function forgotPassword(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { email } = req.body as { email: string };
    const user = await repositories.users.findByEmail(email);

    let devResetToken: string | undefined;

    if (user) {
      await repositories.passwordResets.deleteByUserId(user.id);
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

      await repositories.passwordResets.create({
        id: uuidv4(),
        userId: user.id,
        tokenHash,
        expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
        used: false,
        createdAt: new Date().toISOString(),
      });

      if (!env.isProduction) {
        devResetToken = rawToken;
      }
    }

    res.status(200).json({
      success: true,
      data: {
        message:
          'If an account with that email exists, password reset instructions have been prepared.',
        ...(devResetToken
          ? {
              devNote:
                'Development mode only (SMTP not configured): use this reset token to complete password reset.',
              devResetToken,
            }
          : {}),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function resetPassword(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { token, password } = req.body as { token: string; password: string };
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    const record = await repositories.passwordResets.findValidByTokenHash(tokenHash);
    if (!record) {
      throw new AppError('Reset token is invalid or has expired', 400, 'INVALID_RESET_TOKEN');
    }

    const user = await repositories.users.findById(record.userId);
    if (!user) {
      throw new AppError('User account no longer exists', 404, 'USER_NOT_FOUND');
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    await repositories.users.update(user.id, {
      passwordHash,
      tokenVersion: user.tokenVersion + 1,
    });
    await repositories.passwordResets.markUsed(record.id);

    res.status(200).json({
      success: true,
      data: { message: 'Password has been reset successfully. Please sign in.' },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteAccount(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;

    await Promise.all([
      repositories.documents.deleteByUser(userId),
      repositories.chunks.deleteByUser(userId),
      repositories.notes.deleteByUser(userId),
      repositories.conversations.deleteByUser(userId),
      repositories.graph.deleteByUser(userId),
      repositories.quizzes.deleteByUser(userId),
      repositories.flashcards.deleteByUser(userId),
      repositories.revisions.deleteByUser(userId),
      repositories.activities.deleteByUser(userId),
      repositories.settings.deleteByUser(userId),
      repositories.usage.deleteByUser(userId),
      repositories.searchHistory.deleteByUser(userId),
      repositories.passwordResets.deleteByUserId(userId),
    ]);

    const userUploadDir = path.join(env.uploadsDir, userId);
    await fs.rm(userUploadDir, { recursive: true, force: true }).catch(() => undefined);

    await repositories.users.delete(userId);
    res.clearCookie(AUTH_COOKIE_NAME, getClearCookieOptions());

    res.status(200).json({
      success: true,
      data: { message: 'Account and all associated data permanently deleted' },
    });
  } catch (err) {
    next(err);
  }
}
