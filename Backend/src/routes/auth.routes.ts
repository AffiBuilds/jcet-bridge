/**
 * Authentication Route Handlers
 *
 * Rate-limited via `authTrafficLimiter` to manage high concurrent traffic
 * (e.g. 3,000 students signing in simultaneously during class hours).
 */

import { Router } from 'express';
import { registerUser, loginUser, getCurrentUser } from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { authTrafficLimiter } from '../middleware/traffic.middleware.js';

export const authRouter = Router();

// Public routes with high-traffic rate limiter
authRouter.post('/register', authTrafficLimiter, registerUser);
authRouter.post('/login', authTrafficLimiter, loginUser);

// Protected route for session verification
authRouter.get('/me', requireAuth, getCurrentUser);

