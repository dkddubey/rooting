import { Router } from 'express';
import { MemberController } from '../controllers/memberController.js';
import { authMiddleware } from '../middleware/authMiddleware.js';

const router = Router();

router.use(authMiddleware);

router.get('/', MemberController.getMyMembers);
router.get('/tree', MemberController.getTreeGraph);
router.post('/', MemberController.createMember);
router.put('/:id', MemberController.updateMember);
router.post('/:id/link-user', MemberController.linkUserToMember);
router.delete('/:id', MemberController.deleteMember);

export default router;
