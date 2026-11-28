import { Router } from 'express';
import { ConnectionController } from '../controllers/connectionController.js';
import { authMiddleware } from '../middleware/authMiddleware.js';

const router = Router();

router.use(authMiddleware);

router.get('/', ConnectionController.getMyConnections);
router.post('/request', ConnectionController.sendRequest);
router.put('/respond/:id', ConnectionController.respondRequest);
router.put('/:id/edit-permission', ConnectionController.updateEditPermission);
router.delete('/:id', ConnectionController.deleteConnection);
router.get('/kinship/:otherUserId', ConnectionController.getKinshipWithUser);

// Family Relationship Requests (Spouse, Father, Mother)
router.get('/relationships', ConnectionController.getRelationshipRequests);
router.post('/relationships', ConnectionController.sendRelationshipRequest);
router.put('/relationships/:id', ConnectionController.respondRelationshipRequest);

export default router;

