import express from 'express';
import {
  createEnquiry,
  getEnquiries,
  updateEnquiryStatus,
  deleteEnquiry
} from '../controllers/enquiryController.js';
import { resolveIdentity } from '../middleware/identityMiddleware.js';

const router = express.Router();

router.post('/', resolveIdentity({ service: 'pharmacy', createIfMissing: true }), createEnquiry);
router.get('/', getEnquiries);
router.patch('/:id', updateEnquiryStatus);
router.delete('/:id', deleteEnquiry);

export default router;
