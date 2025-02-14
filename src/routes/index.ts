/**
 * Routes index
 */

import { Router } from 'express';
import flagsRouter from './flags';
import segmentsRouter from './segments';
import auditRouter from './audit';

const router = Router();

router.use('/flags', flagsRouter);
router.use('/segments', segmentsRouter);
router.use('/audit', auditRouter);

export default router;
