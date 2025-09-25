/**
 * Authentication Service
 * Handles JWT token generation, validation, and OTP management
 */

import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { logger } from '../utils/logger';

interface TokenPayload {
  email: string;
  timestamp: string;
}

export class AuthService {
  private readonly jwtSecret: string;
  private readonly jwtExpiry: string;

  constructor() {
    this.jwtSecret = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
    this.jwtExpiry = process.env.JWT_EXPIRY || '1h';

    if (!process.env.JWT_SECRET) {
      logger.warn('JWT_SECRET not set in environment, using generated secret');
    }
  }

  /**
   * Generate a 6-digit OTP
   */
  generateOTP(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  /**
   * Generate JWT token
   */
  generateToken(payload: TokenPayload): string {
    return jwt.sign(payload, this.jwtSecret, {
      expiresIn: this.jwtExpiry,
      issuer: 'progress-tracker',
      audience: 'progresstracker.ca'
    });
  }

  /**
   * Verify JWT token
   */
  verifyToken(token: string): TokenPayload | null {
    try {
      const decoded = jwt.verify(token, this.jwtSecret, {
        issuer: 'progress-tracker',
        audience: 'progresstracker.ca'
      }) as TokenPayload;
      return decoded;
    } catch (error) {
      logger.error('JWT verification failed:', error);
      return null;
    }
  }

  /**
   * Extract token from Authorization header
   */
  extractToken(authHeader: string | undefined): string | null {
    if (!authHeader) return null;
    
    const parts = authHeader.split(' ');
    if (parts.length !== 2 || parts[0] !== 'Bearer') {
      return null;
    }
    
    return parts[1];
  }

  /**
   * Hash password (for future use if needed)
   */
  hashPassword(password: string): string {
    return crypto
      .createHash('sha256')
      .update(password + process.env.PASSWORD_SALT)
      .digest('hex');
  }

  /**
   * Validate email domain
   */
  isValidDomain(email: string): boolean {
    return email.toLowerCase().endsWith('@progresstracker.ca');
  }
}
