import express from 'express';
import { register, login, getMe, getDemoAccounts, changePassword } from '../controllers/authController.js';
import { sendOtp, verifyOtp } from '../controllers/otpController.js';
import { verifyToken } from '../middleware/auth.js';
import { createRateLimiter } from '../middleware/identityMiddleware.js';

const router = express.Router();
const loginLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 30 });

router.post('/register', register);
router.post('/login', loginLimiter, login);
router.get('/me', verifyToken, getMe);
router.put('/change-password', verifyToken, changePassword);
router.get('/demo-accounts', getDemoAccounts);

// Nodemailer Email OTP Routes
router.post('/send-otp', sendOtp);
router.post('/verify-otp', verifyOtp);

export default router;
