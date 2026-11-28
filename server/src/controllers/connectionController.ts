import { Response } from 'express';
import { prisma } from '../config/index.js';
import { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { KinshipService } from '../services/kinshipService.js';
import { socketService } from '../services/socketService.js';

export class ConnectionController {
  /**
   * List all connections for current user
   */
  public static async getMyConnections(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      if (!userId) return res.status(401).json({ error: 'Unauthorized' });

      const connections = await prisma.userConnection.findMany({
        where: {
          OR: [{ requesterId: userId }, { receiverId: userId }]
        },
        include: {
          requester: { select: { id: true, name: true, email: true, bio: true } },
          receiver: { select: { id: true, name: true, email: true, bio: true } }
        },
        orderBy: { updatedAt: 'desc' }
      });

      const formatted = connections.map(c => {
        const isRequester = c.requesterId === userId;
        const otherUser = isRequester ? c.receiver : c.requester;
        return {
          id: c.id,
          status: c.status,
          relationType: c.relationType,
          kinshipTitle: c.kinshipTitle,
          commonAncestorId: c.commonAncestorId,
          isRequester,
          otherUser,
          createdAt: c.createdAt
        };
      });

      return res.json(formatted);
    } catch (error) {
      console.error('Error fetching connections:', error);
      return res.status(500).json({ error: 'Failed to retrieve connections' });
    }
  }

  /**
   * Send connection request
   */
  public static async sendRequest(req: AuthenticatedRequest, res: Response) {
    try {
      const requesterId = req.user?.userId;
      const { receiverId, relationType, notes } = req.body;

      if (!requesterId) return res.status(401).json({ error: 'Unauthorized' });
      if (!receiverId || requesterId === receiverId) {
        return res.status(400).json({ error: 'Valid receiverId is required and cannot be self.' });
      }

      // Check existing connection
      const existing = await prisma.userConnection.findFirst({
        where: {
          OR: [
            { requesterId, receiverId },
            { requesterId: receiverId, receiverId: requesterId }
          ]
        }
      });

      if (existing) {
        return res.status(409).json({ error: 'Connection already exists between these users.' });
      }

      // Pre-compute kinship if relationType is RELATIVE
      let kinshipTitle: string | null = null;
      let commonAncestorId: string | null = null;
      if (relationType === 'RELATIVE') {
        const kinship = await KinshipService.computeKinshipBetweenUsers(requesterId, receiverId);
        kinshipTitle = kinship.kinshipRelationship;
        commonAncestorId = kinship.commonAncestorId;
      }

      const connection = await prisma.userConnection.create({
        data: {
          requesterId,
          receiverId,
          relationType: relationType || 'RELATIVE',
          status: 'PENDING',
          kinshipTitle,
          commonAncestorId,
          notes: notes || null
        },
        include: {
          requester: { select: { id: true, name: true, email: true } },
          receiver: { select: { id: true, name: true, email: true } }
        }
      });

      // Real-time socket notification to receiver
      socketService.emitToUser(receiverId, 'connection:requested', {
        connectionId: connection.id,
        requester: connection.requester,
        relationType: connection.relationType,
        kinshipTitle
      });

      return res.status(201).json(connection);
    } catch (error) {
      console.error('Error sending connection request:', error);
      return res.status(500).json({ error: 'Failed to send connection request' });
    }
  }

  /**
   * Respond to connection request (ACCEPT or REJECT)
   */
  public static async respondRequest(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      const { id } = req.params;
      const { status } = req.body; // 'ACCEPTED' or 'REJECTED'

      if (!userId) return res.status(401).json({ error: 'Unauthorized' });
      if (!['ACCEPTED', 'REJECTED'].includes(status)) {
        return res.status(400).json({ error: 'Status must be ACCEPTED or REJECTED.' });
      }

      const connection = await prisma.userConnection.findUnique({
        where: { id },
        include: { requester: true, receiver: true }
      });

      if (!connection || connection.receiverId !== userId) {
        return res.status(404).json({ error: 'Connection request not found or unauthorized' });
      }

      let kinshipTitle = connection.kinshipTitle;
      let commonAncestorId = connection.commonAncestorId;

      if (status === 'ACCEPTED' && connection.relationType === 'RELATIVE') {
        const kinship = await KinshipService.computeKinshipBetweenUsers(connection.requesterId, connection.receiverId);
        kinshipTitle = kinship.kinshipRelationship;
        commonAncestorId = kinship.commonAncestorId;
      }

      const updated = await prisma.userConnection.update({
        where: { id },
        data: {
          status,
          kinshipTitle,
          commonAncestorId
        }
      });

      if (status === 'ACCEPTED') {
        socketService.emitToUser(connection.requesterId, 'connection:accepted', {
          connectionId: id,
          acceptedBy: { id: connection.receiver.id, name: connection.receiver.name },
          kinshipTitle
        });
      }

      return res.json(updated);
    } catch (error) {
      console.error('Error responding to connection request:', error);
      return res.status(500).json({ error: 'Failed to respond to connection request' });
    }
  }

  /**
   * Delete / remove a connection (requester or receiver can disconnect)
   */
  public static async deleteConnection(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      const { id } = req.params;

      if (!userId) return res.status(401).json({ error: 'Unauthorized' });

      const connection = await prisma.userConnection.findUnique({ where: { id } });
      if (!connection) {
        return res.status(404).json({ error: 'Connection not found' });
      }
      if (connection.requesterId !== userId && connection.receiverId !== userId) {
        return res.status(403).json({ error: 'You are not authorized to remove this connection.' });
      }

      await prisma.userConnection.delete({ where: { id } });
      return res.json({ message: 'Connection removed successfully' });
    } catch (error) {
      console.error('Error deleting connection:', error);
      return res.status(500).json({ error: 'Failed to remove connection' });
    }
  }

  /**
   * Compute and return detailed kinship path between current user and target user
   */
  public static async getKinshipWithUser(req: AuthenticatedRequest, res: Response) {
    try {
      const currentUserId = req.user?.userId;
      const { otherUserId } = req.params;

      if (!currentUserId) return res.status(401).json({ error: 'Unauthorized' });

      const kinship = await KinshipService.computeKinshipBetweenUsers(currentUserId, otherUserId);
      return res.json(kinship);
    } catch (error) {
      console.error('Error computing kinship:', error);
      return res.status(500).json({ error: 'Failed to compute kinship' });
    }
  }

  /**
   * Ensure an Ancestor node exists for a named person in a user's tree
   */
  private static async ensureAncestorNode(ownerUserId: string, fullName: string, defaultGender = 'other') {
    const parts = fullName.trim().split(/\s+/);
    const firstName = parts[0] || 'Member';
    const lastName = parts.slice(1).join(' ') || firstName;

    const existing = await prisma.ancestor.findMany({ where: { userId: ownerUserId } });
    const match = existing.find(
      a => `${a.firstName} ${a.lastName}`.trim().toLowerCase() === fullName.trim().toLowerCase()
    );
    if (match) return match;

    return prisma.ancestor.create({
      data: {
        userId: ownerUserId,
        firstName,
        lastName,
        gender: defaultGender
      }
    });
  }

  /**
   * List pending/recent relationship requests (Spouse, Father, Mother)
   */
  public static async getRelationshipRequests(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      if (!userId) return res.status(401).json({ error: 'Unauthorized' });

      const requests = await prisma.relationshipRequest.findMany({
        where: {
          OR: [{ requesterId: userId }, { receiverId: userId }]
        },
        include: {
          requester: { select: { id: true, name: true, email: true } },
          receiver: { select: { id: true, name: true, email: true } }
        },
        orderBy: { createdAt: 'desc' }
      });

      return res.json(
        requests.map(r => ({
          ...r,
          isRequester: r.requesterId === userId
        }))
      );
    } catch (error) {
      console.error('Error fetching relationship requests:', error);
      return res.status(500).json({ error: 'Failed to retrieve relationship requests' });
    }
  }

  /**
   * Send a family relationship request (SPOUSE, FATHER, MOTHER) to a connected user
   */
  public static async sendRelationshipRequest(req: AuthenticatedRequest, res: Response) {
    try {
      const requesterId = req.user?.userId;
      const { receiverId, role, targetNodeId } = req.body;

      if (!requesterId) return res.status(401).json({ error: 'Unauthorized' });
      if (!receiverId || requesterId === receiverId) {
        return res.status(400).json({ error: 'Valid receiverId is required.' });
      }
      if (!['SPOUSE', 'FATHER', 'MOTHER'].includes(role)) {
        return res.status(400).json({ error: 'Role must be SPOUSE, FATHER, or MOTHER.' });
      }

      // Ensure they are connected
      const connection = await prisma.userConnection.findFirst({
        where: {
          status: 'ACCEPTED',
          OR: [
            { requesterId, receiverId },
            { requesterId: receiverId, receiverId: requesterId }
          ]
        }
      });
      if (!connection) {
        return res.status(403).json({ error: 'You must be connected with this user first.' });
      }

      // Avoid duplicate pending request
      const existing = await prisma.relationshipRequest.findFirst({
        where: {
          requesterId,
          receiverId,
          role,
          targetNodeId: targetNodeId || null,
          status: 'PENDING'
        }
      });
      if (existing) {
        return res.status(200).json(existing);
      }

      const created = await prisma.relationshipRequest.create({
        data: {
          requesterId,
          receiverId,
          role,
          targetNodeId: targetNodeId || null,
          status: 'PENDING'
        },
        include: {
          requester: { select: { id: true, name: true, email: true } },
          receiver: { select: { id: true, name: true, email: true } }
        }
      });

      socketService.emitToUser(receiverId, 'relationship:requested', {
        id: created.id,
        requester: created.requester,
        role: created.role
      });

      return res.status(201).json(created);
    } catch (error) {
      console.error('Error sending relationship request:', error);
      return res.status(500).json({ error: 'Failed to send relationship request' });
    }
  }

  /**
   * Accept or reject a relationship request; on accept, link users in family trees
   */
  public static async respondRelationshipRequest(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      const { id } = req.params;
      const { status } = req.body;

      if (!userId) return res.status(401).json({ error: 'Unauthorized' });
      if (!['ACCEPTED', 'REJECTED'].includes(status)) {
        return res.status(400).json({ error: 'Status must be ACCEPTED or REJECTED.' });
      }

      const relReq = await prisma.relationshipRequest.findUnique({
        where: { id },
        include: { requester: true, receiver: true }
      });

      if (!relReq || relReq.receiverId !== userId) {
        return res.status(404).json({ error: 'Relationship request not found or unauthorized.' });
      }

      const updated = await prisma.relationshipRequest.update({
        where: { id },
        data: { status }
      });

      if (status === 'ACCEPTED') {
        const roleGender = relReq.role === 'FATHER' ? 'male' : relReq.role === 'MOTHER' ? 'female' : 'other';

        const receiverNodeInReqTree = await ConnectionController.ensureAncestorNode(
          relReq.requesterId,
          relReq.receiver.name,
          roleGender
        );

        // 1. Link in requester's tree
        if (relReq.targetNodeId) {
          const targetNode = await prisma.ancestor.findUnique({ where: { id: relReq.targetNodeId } });
          if (targetNode) {
            if (relReq.role === 'SPOUSE') {
              await prisma.ancestor.update({ where: { id: targetNode.id }, data: { spouseId: receiverNodeInReqTree.id } });
              await prisma.ancestor.update({ where: { id: receiverNodeInReqTree.id }, data: { spouseId: targetNode.id } });
            } else if (relReq.role === 'FATHER') {
              await prisma.ancestor.update({ where: { id: targetNode.id }, data: { fatherId: receiverNodeInReqTree.id } });
            } else if (relReq.role === 'MOTHER') {
              await prisma.ancestor.update({ where: { id: targetNode.id }, data: { motherId: receiverNodeInReqTree.id } });
            }
          }
        } else {
          // Link directly on requester's User profile (without creating a self-ancestor node)
          await prisma.user.update({
            where: { id: relReq.requesterId },
            data:
              relReq.role === 'SPOUSE'
                ? { spouseId: receiverNodeInReqTree.id }
                : relReq.role === 'FATHER'
                ? { fatherId: receiverNodeInReqTree.id }
                : { motherId: receiverNodeInReqTree.id }
          });

          // 2. Reciprocally add requester to receiver's tree
          const requesterNodeInRecTree = await ConnectionController.ensureAncestorNode(
            relReq.receiverId,
            relReq.requester.name
          );
          if (relReq.role === 'SPOUSE') {
            await prisma.user.update({
              where: { id: relReq.receiverId },
              data: { spouseId: requesterNodeInRecTree.id }
            });
          }
        }

        socketService.emitToUser(relReq.requesterId, 'relationship:accepted', {
          id: relReq.id,
          acceptedBy: { id: relReq.receiver.id, name: relReq.receiver.name },
          role: relReq.role
        });
      }

      return res.json(updated);
    } catch (error) {
      console.error('Error responding to relationship request:', error);
      return res.status(500).json({ error: 'Failed to respond to relationship request' });
    }
  }
}

