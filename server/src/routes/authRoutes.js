import { Router } from 'express';
import { currentUser, login, register } from '../controllers/authController.js';
import { authenticate } from '../middleware/authenticate.js';
import { loginRateLimiter, registerRateLimiter } from '../middleware/authRateLimiters.js';
import { validateBody } from '../middleware/validateBody.js';
import { loginSchema, registerSchema } from '../validators/authSchemas.js';

const router = Router();

router.post('/register', registerRateLimiter, validateBody(registerSchema), register);
router.post('/login', loginRateLimiter, validateBody(loginSchema), login);
router.get('/me', authenticate, currentUser);

export default router;
