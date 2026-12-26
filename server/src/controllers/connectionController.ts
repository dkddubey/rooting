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

      const connections = await prisma.connection.findMany({
        where: {
          OR: [{ requesterId: userId }, { receiverId: userId }]
        },
        include: {
          requester: { select: { id: true, name: true, email: true } },
          receiver: { select: { id: true, name: true, email: true } }
        },
        orderBy: { updatedAt: 'desc' }
      });

      const formatted = connections.map(c => {
        const isRequester = c.requesterId === userId;
        const otherUser = isRequester ? c.receiver : c.requester;
        return {
          id: c.id,
          status: c.status,
          connectionType: c.connectionType,
          kinshipTitle: c.kinshipTitle,
          commonMemberId: c.commonMemberId,
          isRequester,
          canEditOther: isRequester ? c.requesterCanEdit : c.receiverCanEdit,
          otherCanEditMe: isRequester ? c.receiverCanEdit : c.requesterCanEdit,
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
   * Send connection request (FAMILY or FRIEND)
   */
  public static async sendRequest(req: AuthenticatedRequest, res: Response) {
    try {
      const requesterId = req.user?.userId;
      const { receiverId, connectionType, relationType, notes } = req.body;

      if (!requesterId) return res.status(401).json({ error: 'Unauthorized' });
      if (!receiverId || requesterId === receiverId) {
        return res.status(400).json({ error: 'Valid receiverId is required and cannot be self.' });
      }

      const rawType = (connectionType || relationType || 'FAMILY').toUpperCase();
      const normalizedType = rawType === 'FRIEND' ? 'FRIEND' : 'FAMILY';

      const existing = await prisma.connection.findFirst({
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

      let kinshipTitle: string | null = null;
      let commonMemberId: string | null = null;
      if (normalizedType === 'FAMILY') {
        const kinship = await KinshipService.computeKinshipBetweenUsers(requesterId, receiverId);
        kinshipTitle = kinship.kinshipRelationship;
        commonMemberId = kinship.commonMemberId;
      }

      const connection = await prisma.connection.create({
        data: {
          requesterId,
          receiverId,
          connectionType: normalizedType,
          status: 'PENDING',
          kinshipTitle,
          commonMemberId,
          notes: notes || null
        },
        include: {
          requester: { select: { id: true, name: true, email: true } },
          receiver: { select: { id: true, name: true, email: true } }
        }
      });

      socketService.emitToUser(receiverId, 'connection:requested', {
        connectionId: connection.id,
        requester: connection.requester,
        connectionType: connection.connectionType,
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
      const { status } = req.body;

      if (!userId) return res.status(401).json({ error: 'Unauthorized' });
      if (!['ACCEPTED', 'REJECTED'].includes(status)) {
        return res.status(400).json({ error: 'Status must be ACCEPTED or REJECTED.' });
      }

      const connection = await prisma.connection.findUnique({
        where: { id },
        include: { requester: true, receiver: true }
      });

      if (!connection || connection.receiverId !== userId) {
        return res.status(404).json({ error: 'Connection request not found or unauthorized' });
      }

      let kinshipTitle = connection.kinshipTitle;
      let commonMemberId = connection.commonMemberId;

      if (status === 'ACCEPTED' && connection.connectionType === 'FAMILY') {
        const kinship = await KinshipService.computeKinshipBetweenUsers(connection.requesterId, connection.receiverId);
        kinshipTitle = kinship.kinshipRelationship;
        commonMemberId = kinship.commonMemberId;
      }

      const updated = await prisma.connection.update({
        where: { id },
        data: {
          status,
          kinshipTitle,
          commonMemberId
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
   * Authorize or revoke edit permission for a connected user to edit non-private members
   */
  public static async updateEditPermission(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      const { id } = req.params;
      const { allowEdit } = req.body;

      if (!userId) return res.status(401).json({ error: 'Unauthorized' });
      if (typeof allowEdit !== 'boolean') {
        return res.status(400).json({ error: 'allowEdit must be a boolean.' });
      }

      const connection = await prisma.connection.findUnique({
        where: { id }
      });

      if (!connection || (connection.requesterId !== userId && connection.receiverId !== userId)) {
        return res.status(404).json({ error: 'Connection not found or unauthorized' });
      }

      if (connection.status !== 'ACCEPTED') {
        return res.status(400).json({ error: 'Edit permission can only be updated for accepted connections.' });
      }

      const isRequester = connection.requesterId === userId;
      const updated = await prisma.connection.update({
        where: { id },
        data: isRequester
          ? { receiverCanEdit: allowEdit }
          : { requesterCanEdit: allowEdit }
      });

      return res.json({
        id: updated.id,
        canEditOther: isRequester ? updated.requesterCanEdit : updated.receiverCanEdit,
        otherCanEditMe: isRequester ? updated.receiverCanEdit : updated.requesterCanEdit
      });
    } catch (error) {
      console.error('Error updating connection edit permission:', error);
      return res.status(500).json({ error: 'Failed to update edit permission' });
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

      const connection = await prisma.connection.findUnique({ where: { id } });
      if (!connection) {
        return res.status(404).json({ error: 'Connection not found' });
      }
      if (connection.requesterId !== userId && connection.receiverId !== userId) {
        return res.status(403).json({ error: 'You are not authorized to remove this connection.' });
      }

      await prisma.connection.delete({ where: { id } });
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
   * Ensure a Member exists in ownerUserId's tree for a person, optionally linking linkedUserId
   * without overwriting ownerUserId.
   */
  private static async ensureMemberForUser(
    ownerUserId: string,
    personName: string,
    linkedUserId: string | null,
    defaultGender = 'other'
  ) {
    const origProfile = linkedUserId
      ? await prisma.member.findFirst({ where: { ownerUserId: linkedUserId, linkedUserId } })
      : null;

    if (linkedUserId) {
      const byLinked = await prisma.member.findFirst({
        where: { ownerUserId, linkedUserId }
      });
      if (byLinked) return byLinked;
    }

    const existing = await prisma.member.findMany({ where: { ownerUserId } });
    const byName = existing.find(
      m => `${m.firstName} ${m.lastName}`.trim().toLowerCase() === personName.trim().toLowerCase()
    );
    if (byName) {
      if (linkedUserId && !byName.linkedUserId) {
        return prisma.member.update({
          where: { id: byName.id },
          data: {
            linkedUserId,
            ...(origProfile
              ? {
                  firstName: origProfile.firstName,
                  lastName: origProfile.lastName,
                  gender: origProfile.gender,
                  details: origProfile.details,
                  photoUrl: origProfile.photoUrl
                }
              : {})
          }
        });
      }
      return byName;
    }

    const parts = personName.trim().split(/\s+/);
    const firstName = origProfile?.firstName || parts[0] || 'Member';
    const lastName = origProfile?.lastName ?? (parts.slice(1).join(' ') || '');

    return prisma.member.create({
      data: {
        ownerUserId,
        linkedUserId,
        firstName,
        lastName,
        gender: origProfile?.gender || defaultGender,
        details: origProfile?.details || null,
        photoUrl: origProfile?.photoUrl || null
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
      const { receiverId, role, targetMemberId, targetNodeId } = req.body;
      const resolvedTargetId = targetMemberId || targetNodeId || null;

      if (!requesterId) return res.status(401).json({ error: 'Unauthorized' });
      if (!receiverId || requesterId === receiverId) {
        return res.status(400).json({ error: 'Valid receiverId is required.' });
      }
      if (!['SPOUSE', 'FATHER', 'MOTHER'].includes(role)) {
        return res.status(400).json({ error: 'Role must be SPOUSE, FATHER, or MOTHER.' });
      }

      const connection = await prisma.connection.findFirst({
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

      const existing = await prisma.relationshipRequest.findFirst({
        where: {
          requesterId,
          receiverId,
          role,
          targetMemberId: resolvedTargetId,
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
          targetMemberId: resolvedTargetId,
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

        // Existing or new Member in requester's tree, owned by requester, linkedUserId = receiver
        const receiverMemberInReqTree = await ConnectionController.ensureMemberForUser(
          relReq.requesterId,
          relReq.receiver.name,
          relReq.receiver.id,
          roleGender
        );

        // 1. Link in requester's tree
        const requesterSelfMember = await ConnectionController.ensureMemberForUser(
          relReq.requesterId,
          relReq.requester.name,
          relReq.requester.id
        );

        const targetMember = relReq.targetMemberId
          ? await prisma.member.findUnique({ where: { id: relReq.targetMemberId } })
          : requesterSelfMember;

        if (targetMember) {
          if (relReq.role === 'SPOUSE') {
            await prisma.member.update({ where: { id: targetMember.id }, data: { spouseId: receiverMemberInReqTree.id } });
            await prisma.member.update({ where: { id: receiverMemberInReqTree.id }, data: { spouseId: targetMember.id } });
          } else if (relReq.role === 'FATHER') {
            await prisma.member.update({ where: { id: targetMember.id }, data: { fatherId: receiverMemberInReqTree.id } });
          } else if (relReq.role === 'MOTHER') {
            await prisma.member.update({ where: { id: targetMember.id }, data: { motherId: receiverMemberInReqTree.id } });
          }
        }

        if (!relReq.targetMemberId) {
          // 2. Reciprocally link in receiver's tree
          const receiverSelfMember = await ConnectionController.ensureMemberForUser(
            relReq.receiverId,
            relReq.receiver.name,
            relReq.receiver.id,
            roleGender
          );
          const requesterMemberInRecTree = await ConnectionController.ensureMemberForUser(
            relReq.receiverId,
            relReq.requester.name,
            relReq.requester.id
          );

          if (relReq.role === 'SPOUSE') {
            await prisma.member.update({ where: { id: receiverSelfMember.id }, data: { spouseId: requesterMemberInRecTree.id } });
            await prisma.member.update({ where: { id: requesterMemberInRecTree.id }, data: { spouseId: receiverSelfMember.id } });
          } else if (relReq.role === 'FATHER') {
            await prisma.member.update({ where: { id: requesterMemberInRecTree.id }, data: { fatherId: receiverSelfMember.id } });
          } else if (relReq.role === 'MOTHER') {
            await prisma.member.update({ where: { id: requesterMemberInRecTree.id }, data: { motherId: receiverSelfMember.id } });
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
