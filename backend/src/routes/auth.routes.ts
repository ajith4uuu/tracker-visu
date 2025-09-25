/**
 * Authentication Routes
 * Handles login, OTP verification, and JWT token management
 */

import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import jwt from 'jsonwebtoken';
import { AuthService } from '../services/auth.service';
import { EmailService } from '../services/email.service';
import { RedisService } from '../services/redis.service';
import { authMiddleware } from '../middleware/auth.middleware';
import { logger } from '../utils/logger';

const router = Router();
const authService = new AuthService();
const emailService = new EmailService();
const redisService = RedisService.getInstance();

// Validation rules
const emailValidation = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .custom((value) => value.endsWith('@progresstracker.ca'))
    .withMessage('Please use a valid @progresstracker.ca email address')
];

const otpValidation = [
  body('email').isEmail().normalizeEmail(),
  body('otp').isLength({ min: 6, max: 6 }).isNumeric()
];

/**
 * Send OTP to email
 * POST /api/auth/send-otp
 */
router.post('/send-otp', emailValidation, async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email } = req.body;

    // Generate OTP
    const otp = authService.generateOTP();
    
    // Store OTP in Redis with 10-minute expiry
    await redisService.setWithExpiry(`otp:${email}`, otp, 600); // 10 minutes
    await redisService.set(`otp_attempts:${email}`, '0');

    // Send OTP via email
    await emailService.sendOTP(email, otp);

    logger.info(`OTP sent to ${email}`);

    res.json({
      success: true,
      message: 'Verification code sent to your email',
      email
    });

  } catch (error) {
    logger.error('Error sending OTP:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send verification code. Please try again.'
    });
  }
});

/**
 * Verify OTP and generate JWT
 * POST /api/auth/verify-otp
 */
router.post('/verify-otp', otpValidation, async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, otp } = req.body;

    // Get stored OTP
    const storedOTP = await redisService.get(`otp:${email}`);
    
    if (!storedOTP) {
      return res.status(400).json({
        success: false,
        message: 'OTP expired or not found'
      });
    }

    // Check attempts
    const attempts = parseInt(await redisService.get(`otp_attempts:${email}`) || '0');
    if (attempts >= 3) {
      await redisService.delete(`otp:${email}`);
      await redisService.delete(`otp_attempts:${email}`);
      return res.status(429).json({
        success: false,
        message: 'Too many failed attempts. Please request a new code.'
      });
    }

    // Verify OTP
    if (otp !== storedOTP) {
      await redisService.set(`otp_attempts:${email}`, String(attempts + 1));
      return res.status(400).json({
        success: false,
        message: 'Invalid verification code'
      });
    }

    // Clear OTP
    await redisService.delete(`otp:${email}`);
    await redisService.delete(`otp_attempts:${email}`);

    // Generate JWT token
    const token = authService.generateToken({
      email,
      timestamp: new Date().toISOString()
    });

    // Store user session in Redis
    await redisService.setWithExpiry(
      `session:${email}`,
      JSON.stringify({
        email,
        loginTime: new Date().toISOString(),
        lastActivity: new Date().toISOString()
      }),
      3600 // 1 hour
    );

    logger.info(`User logged in: ${email}`);

    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        email,
        loginTime: new Date().toISOString()
      }
    });

  } catch (error) {
    logger.error('Error verifying OTP:', error);
    res.status(500).json({
      success: false,
      message: 'Verification failed. Please try again.'
    });
  }
});

/**
 * Refresh JWT token
 * POST /api/auth/refresh
 */
router.post('/refresh', authMiddleware, async (req: Request, res: Response) => {
  try {
    const email = (req as any).user.email;

    // Check if session exists
    const session = await redisService.get(`session:${email}`);
    if (!session) {
      return res.status(401).json({
        success: false,
        message: 'Session expired. Please login again.'
      });
    }

    // Generate new token
    const newToken = authService.generateToken({
      email,
      timestamp: new Date().toISOString()
    });

    // Update session
    await redisService.setWithExpiry(
      `session:${email}`,
      JSON.stringify({
        ...JSON.parse(session),
        lastActivity: new Date().toISOString()
      }),
      3600
    );

    res.json({
      success: true,
      token: newToken
    });

  } catch (error) {
    logger.error('Error refreshing token:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to refresh token'
    });
  }
});

/**
 * Logout
 * POST /api/auth/logout
 */
router.post('/logout', authMiddleware, async (req: Request, res: Response) => {
  try {
    const email = (req as any).user.email;

    // Clear session
    await redisService.delete(`session:${email}`);

    logger.info(`User logged out: ${email}`);

    res.json({
      success: true,
      message: 'Logged out successfully'
    });

  } catch (error) {
    logger.error('Error during logout:', error);
    res.status(500).json({
      success: false,
      message: 'Logout failed'
    });
  }
});

/**
 * Get current user info
 * GET /api/auth/me
 */
router.get('/me', authMiddleware, async (req: Request, res: Response) => {
  try {
    const email = (req as any).user.email;

    // Get session data
    const sessionData = await redisService.get(`session:${email}`);
    if (!sessionData) {
      return res.status(401).json({
        success: false,
        message: 'Session not found'
      });
    }

    const session = JSON.parse(sessionData);

    res.json({
      success: true,
      user: {
        email,
        loginTime: session.loginTime,
        lastActivity: session.lastActivity
      }
    });

  } catch (error) {
    logger.error('Error getting user info:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get user information'
    });
  }
});

export default router;
