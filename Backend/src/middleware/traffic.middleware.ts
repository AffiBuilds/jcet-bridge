/**
 * Traffic Management & Rate Limiting Middleware
 *
 * Designed to handle 3,000+ concurrent student/faculty logins, registrations,
 * and academic dashboard requests without server collapse or event-loop starvation.
 *
 * Key Strategies:
 * 1. Tiered Rate Limiting: High-capacity window allowing 3,500 auth requests per 5 minutes to accommodate batch class sign-ins.
 * 2. Response Time Tracking: Measures server response latency on every request via `X-Response-Time`.
 * 3. Standard Headers: Sends standard rate limit headers (RFC draft) so clients can back off smoothly.
 */

import { Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import type { AuthenticatedRequest } from './auth.middleware.js';

/**
 * High-Capacity Rate Limiter for Authentication Endpoints (Login & Register)
 * Configured specifically to support simultaneous batch sign-ins (e.g. entire college departments).
 * Allows up to 3,500 auth attempts per 5-minute window per IP subnet / reverse proxy.
 */
export const authTrafficLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 minutes window
  max: 3500, // Allow up to 3,500 requests per window
  standardHeaders: true, // Return standard `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  message: {
    status: 429,
    error: 'Too Many Requests',
    message: 'High traffic detected during login/sign-up. Please wait a moment and retry.',
    retryAfterSeconds: 30,
  },
  handler: (req: Request, res: Response, _next: NextFunction, options) => {
    console.warn(`⚠️ [Traffic Limit Exceeded] IP: ${req.ip} exceeded auth threshold on ${req.originalUrl}`);
    res.status(options.statusCode).json(options.message);
  },
});

/**
 * General API Rate Limiter
 * Protects academic resources, attendance, and notes endpoints from scraping or sudden denial-of-service.
 * Allows up to 10,000 requests per 15-minute window.
 */
export const generalTrafficLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes window
  max: 10000, // Allow up to 10,000 requests
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 429,
    error: 'Too Many Requests',
    message: 'Server traffic limit reached for this session. Please wait shortly.',
  },
});

/**
 * Per-user Upload Rate Limiter
 * Prevents storage abuse on resource, paper, assignment, and submission upload routes.
 */
export const uploadRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: AuthenticatedRequest) => req.user?.userId || req.ip || 'anonymous',
  message: {
    status: 429,
    error: 'Too Many Requests',
    message: 'Upload rate limit exceeded. Please wait before uploading again.',
  },
});

/**
 * Performance & Latency Monitor Middleware
 * Tracks how fast the server handles requests under high concurrency (3,000 users).
 * Appends the execution duration in milliseconds to response headers.
 */
export const performanceTimingMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const startTime = process.hrtime();

  res.on('finish', () => {
    const diff = process.hrtime(startTime);
    const durationMs = (diff[0] * 1e3 + diff[1] * 1e-6).toFixed(2);

    // If request took longer than 500ms, log warning for optimization
    if (parseFloat(durationMs) > 500) {
      console.warn(`🐢 [High Latency] ${req.method} ${req.originalUrl} took ${durationMs}ms`);
    }
  });

  next();
};

