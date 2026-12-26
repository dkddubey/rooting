import { Response } from 'express';
import { prisma } from '../config/index.js';
import { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { MatchingService } from '../services/matchingService.js';

export class MemberController {
  /**
   * Helper to keep MemberRelationship table in sync with fatherId/motherId/spouseId
   */
  public static async syncMemberRelationships(
    ownerUserId: string,
    memberId: string,
    fatherId?: string | null,
    motherId?: string | null,
    spouseId?: string | null
  ) {
    await prisma.memberRelationship.deleteMany({
      where: {
        memberId,
        relationshipType: { in: ['FATHER', 'MOTHER', 'SPOUSE'] }
      }
    });

    const rows: Array<{ ownerUserId: string; memberId: string; relatedMemberId: string; relationshipType: string }> = [];
    if (fatherId) rows.push({ ownerUserId, memberId, relatedMemberId: fatherId, relationshipType: 'FATHER' });
    if (motherId) rows.push({ ownerUserId, memberId, relatedMemberId: motherId, relationshipType: 'MOTHER' });
    if (spouseId) rows.push({ ownerUserId, memberId, relatedMemberId: spouseId, relationshipType: 'SPOUSE' });

    for (const r of rows) {
      await prisma.memberRelationship.upsert({
        where: {
          memberId_relatedMemberId_relationshipType: {
            memberId: r.memberId,
            relatedMemberId: r.relatedMemberId,
            relationshipType: r.relationshipType
          }
        },
        update: {},
        create: r
      });
    }
  }

  /**
   * Keep reciprocal spouse & parent-child links in sync on both members
   */
  public static async syncReciprocalLinks(
    ownerUserId: string,
    member: { id: string; gender: string; spouseId?: string | null },
    previousSpouseId?: string | null,
    childrenIds?: string[]
  ) {
    if (previousSpouseId && previousSpouseId !== member.spouseId) {
      await prisma.member.updateMany({
        where: { id: previousSpouseId, spouseId: member.id },
        data: { spouseId: null }
      });
    }
    if (member.spouseId) {
      await prisma.member.updateMany({
        where: { id: member.spouseId },
        data: { spouseId: member.id }
      });
    }

    if (Array.isArray(childrenIds)) {
      const validChildIds = Array.from(new Set(childrenIds.filter(cid => cid && cid !== member.id)));
      const parentField = member.gender === 'female' ? 'motherId' : 'fatherId';
      const otherParentField = member.gender === 'female' ? 'fatherId' : 'motherId';

      await prisma.member.updateMany({
        where: {
          ownerUserId,
          [parentField]: member.id,
          id: { notIn: validChildIds }
        },
        data: { [parentField]: null }
      });
      await prisma.member.updateMany({
        where: {
          ownerUserId,
          [otherParentField]: member.id,
          id: { notIn: validChildIds }
        },
        data: { [otherParentField]: null }
      });

      if (validChildIds.length > 0) {
        await prisma.member.updateMany({
          where: { id: { in: validChildIds }, ownerUserId },
          data: { [parentField]: member.id }
        });
      }
    }
  }

  /**
   * Overlay live profile data from each linked user's original self-Member so trees never show stale copies
   */
  public static async overlayLinkedOriginalProfiles<
    T extends { ownerUserId: string; linkedUserId?: string | null; isRedacted?: boolean; [key: string]: any }
  >(members: T[], viewerUserId?: string): Promise<T[]> {
    const linkedIds = Array.from(
      new Set(
        members
          .filter(m => m.linkedUserId && m.linkedUserId !== m.ownerUserId && !m.isRedacted)
          .map(m => m.linkedUserId as string)
      )
    );
    if (linkedIds.length === 0) return members;

    const originals = await prisma.member.findMany({
      where: {
        OR: linkedIds.map(uid => ({ ownerUserId: uid, linkedUserId: uid }))
      }
    });
    const originalByUserId = new Map(originals.map(o => [o.ownerUserId, o]));

    return members.map(m => {
      if (!m.linkedUserId || m.linkedUserId === m.ownerUserId || m.isRedacted) return m;
      const orig = originalByUserId.get(m.linkedUserId);
      if (!orig) return m;
      if (orig.visibility === 'PRIVATE' && viewerUserId && orig.ownerUserId !== viewerUserId) {
        return m;
      }
      return {
        ...m,
        firstName: orig.firstName,
        lastName: orig.lastName,
        gender: orig.gender,
        details: orig.details,
        photoUrl: orig.photoUrl
      };
    });
  }

  /**
   * Get all members owned by current user
   */
  public static async getMyMembers(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      if (!userId) return res.status(401).json({ error: 'Unauthorized' });

      const members = await prisma.member.findMany({
        where: { ownerUserId: userId },
        include: {
          linkedUser: { select: { id: true, name: true, email: true } },
          father: { select: { id: true, firstName: true, lastName: true } },
          mother: { select: { id: true, firstName: true, lastName: true } },
          spouse: { select: { id: true, firstName: true, lastName: true } }
        },
        orderBy: [{ createdAt: 'asc' }, { lastName: 'asc' }]
      });

      const enriched = await MemberController.overlayLinkedOriginalProfiles(members, userId);
      return res.json(enriched);
    } catch (error) {
      console.error('Error fetching members:', error);
      return res.status(500).json({ error: 'Failed to retrieve family members' });
    }
  }

  /**
   * Get family tree data structured as nodes and edges for visual canvas
   */
  public static async getTreeGraph(req: AuthenticatedRequest, res: Response) {
    try {
      const currentUserId = req.user?.userId;
      const ownerUserId = (req.query.userId as string) || currentUserId;
      if (!currentUserId || !ownerUserId) return res.status(401).json({ error: 'Unauthorized' });

      let isConnected = true;
      let canEditTree = ownerUserId === currentUserId;
      if (ownerUserId !== currentUserId) {
        const connection = await prisma.connection.findFirst({
          where: {
            status: 'ACCEPTED',
            OR: [
              { requesterId: currentUserId, receiverId: ownerUserId },
              { requesterId: ownerUserId, receiverId: currentUserId }
            ]
          }
        });
        isConnected = Boolean(connection);
        if (connection) {
          canEditTree =
            connection.requesterId === currentUserId
              ? connection.requesterCanEdit
              : connection.receiverCanEdit;
        }
      }

      const rawMembers = await prisma.member.findMany({
        where: { ownerUserId },
        include: {
          linkedUser: { select: { id: true, name: true, email: true } },
          father: { select: { id: true, firstName: true, lastName: true } },
          mother: { select: { id: true, firstName: true, lastName: true } },
          spouse: { select: { id: true, firstName: true, lastName: true } }
        },
        orderBy: { createdAt: 'asc' }
      });

      const visibleRaw =
        ownerUserId === currentUserId
          ? rawMembers
          : isConnected
          ? rawMembers.filter(m => m.visibility !== 'PRIVATE')
          : rawMembers.filter(m => m.visibility === 'PUBLIC');

      if (ownerUserId !== currentUserId && !isConnected && visibleRaw.length === 0) {
        return res.status(403).json({ error: 'You are not connected with this user to view their family tree.' });
      }

      const visibleIds = new Set(visibleRaw.map(m => m.id));
      const redactSummary = (rel: { id: string; firstName: string; lastName: string } | null) => {
        if (!rel) return null;
        return visibleIds.has(rel.id) ? rel : { id: rel.id, firstName: 'Private', lastName: 'Member' };
      };

      const members = await MemberController.overlayLinkedOriginalProfiles(
        rawMembers.map(m => {
          if (visibleIds.has(m.id)) {
            return {
              ...m,
              isRedacted: false,
              father: redactSummary(m.father),
              mother: redactSummary(m.mother),
              spouse: redactSummary(m.spouse)
            };
          }
          return {
            ...m,
            firstName: 'Private',
            lastName: 'Member',
            gender: 'other',
            details: null,
            photoUrl: null,
            visibility: 'PRIVATE',
            linkedUserId: null,
            linkedUser: null,
            isRedacted: true,
            father: redactSummary(m.father),
            mother: redactSummary(m.mother),
            spouse: redactSummary(m.spouse)
          };
        }),
        currentUserId
      );

      const parentMap = new Map<string, string[]>();
      members.forEach(m => {
        parentMap.set(m.id, [m.fatherId, m.motherId].filter(Boolean) as string[]);
      });

      const depthMap = new Map<string, number>();
      const calcDepth = (id: string, visited = new Set<string>()): number => {
        if (depthMap.has(id)) return depthMap.get(id)!;
        if (visited.has(id)) return 0;
        visited.add(id);

        const parents = parentMap.get(id) || [];
        if (parents.length === 0) {
          depthMap.set(id, 0);
          return 0;
        }

        let maxParentDepth = 0;
        for (const p of parents) {
          maxParentDepth = Math.max(maxParentDepth, calcDepth(p, new Set(visited)) + 1);
        }

        depthMap.set(id, maxParentDepth);
        return maxParentDepth;
      };

      members.forEach(m => calcDepth(m.id));

      const edges: Array<{ id: string; source: string; target: string; type: string; label?: string }> = [];
      members.forEach(m => {
        if (m.fatherId) {
          edges.push({ id: `edge-${m.fatherId}-${m.id}`, source: m.fatherId, target: m.id, type: 'smoothstep', label: 'Father' });
        }
        if (m.motherId) {
          edges.push({ id: `edge-${m.motherId}-${m.id}`, source: m.motherId, target: m.id, type: 'smoothstep', label: 'Mother' });
        }
        if (m.spouseId && m.id < m.spouseId) {
          edges.push({ id: `spouse-${m.id}-${m.spouseId}`, source: m.id, target: m.spouseId, type: 'straight', label: 'Spouse' });
        }
      });

      const nodes = members.map(m => ({
        id: m.id,
        data: {
          ...m,
          generation: depthMap.get(m.id) || 0
        }
      }));

      return res.json({ nodes, edges, canEditTree });
    } catch (error) {
      console.error('Error building tree graph:', error);
      return res.status(500).json({ error: 'Failed to generate family tree graph' });
    }
  }

  /**
   * Create a new family member owned by current user
   */
  public static async createMember(req: AuthenticatedRequest, res: Response) {
    try {
      const ownerUserId = req.user?.userId;
      if (!ownerUserId) return res.status(401).json({ error: 'Unauthorized' });

      const {
        firstName,
        lastName,
        gender,
        details,
        photoUrl,
        visibility,
        linkedUserId,
        fatherId,
        motherId,
        spouseId,
        childrenIds
      } = req.body;

      if (!firstName || !lastName) {
        return res.status(400).json({ error: 'First name and last name are required.' });
      }

      const validVisibility = ['PUBLIC', 'CONNECTIONS', 'PRIVATE'].includes(visibility)
        ? visibility
        : 'CONNECTIONS';

      const origProfile = linkedUserId
        ? await prisma.member.findFirst({ where: { ownerUserId: linkedUserId, linkedUserId } })
        : null;

      const member = await prisma.member.create({
        data: {
          ownerUserId,
          linkedUserId: linkedUserId || null,
          firstName: origProfile?.firstName || firstName.trim(),
          lastName: origProfile?.lastName ?? lastName.trim(),
          gender: origProfile?.gender || gender || 'other',
          details: origProfile ? origProfile.details : details ? String(details).trim() : null,
          photoUrl: origProfile ? origProfile.photoUrl : photoUrl || null,
          visibility: validVisibility,
          fatherId: fatherId || null,
          motherId: motherId || null,
          spouseId: spouseId || null
        },
        include: {
          linkedUser: { select: { id: true, name: true, email: true } },
          father: { select: { id: true, firstName: true, lastName: true } },
          mother: { select: { id: true, firstName: true, lastName: true } },
          spouse: { select: { id: true, firstName: true, lastName: true } }
        }
      });

      await MemberController.syncMemberRelationships(
        ownerUserId,
        member.id,
        member.fatherId,
        member.motherId,
        member.spouseId
      );

      await MemberController.syncReciprocalLinks(
        ownerUserId,
        member,
        null,
        Array.isArray(childrenIds) ? childrenIds : undefined
      );

      MatchingService.scanAndMatchMember(member.id).catch(err => {
        console.error('Background matching worker failed for member:', member.id, err);
      });

      return res.status(201).json(member);
    } catch (error) {
      console.error('Error creating member:', error);
      return res.status(500).json({ error: 'Failed to create member' });
    }
  }

  /**
   * Update an existing member (owner only)
   */
  public static async updateMember(req: AuthenticatedRequest, res: Response) {
    try {
      const ownerUserId = req.user?.userId;
      const { id } = req.params;

      if (!ownerUserId) return res.status(401).json({ error: 'Unauthorized' });

      const existing = await prisma.member.findUnique({ where: { id } });
      if (!existing) {
        return res.status(404).json({ error: 'Member not found' });
      }

      const isOwner = existing.ownerUserId === ownerUserId;
      if (!isOwner) {
        if (existing.visibility === 'PRIVATE') {
          return res.status(403).json({ error: 'Private members can only be edited by their owner.' });
        }
        const authorizedConnection = await prisma.connection.findFirst({
          where: {
            status: 'ACCEPTED',
            OR: [
              { requesterId: ownerUserId, receiverId: existing.ownerUserId, requesterCanEdit: true },
              { requesterId: existing.ownerUserId, receiverId: ownerUserId, receiverCanEdit: true }
            ]
          }
        });
        if (!authorizedConnection) {
          return res.status(403).json({ error: 'You are not authorized to edit members in this family tree.' });
        }
      }

      const {
        firstName,
        lastName,
        gender,
        details,
        photoUrl,
        visibility,
        linkedUserId,
        fatherId,
        motherId,
        spouseId,
        childrenIds
      } = req.body;

      const validVisibility =
        isOwner && visibility !== undefined && ['PUBLIC', 'CONNECTIONS', 'PRIVATE'].includes(visibility)
          ? visibility
          : existing.visibility;

      const resolveValidMemberId = async (candidateId: string | null | undefined): Promise<string | null> => {
        if (!candidateId || candidateId === id) return null;
        const found = await prisma.member.findUnique({ where: { id: candidateId }, select: { id: true } });
        return found ? found.id : null;
      };

      const nextFatherId = await resolveValidMemberId(fatherId !== undefined ? fatherId : existing.fatherId);
      const nextMotherId = await resolveValidMemberId(motherId !== undefined ? motherId : existing.motherId);
      const nextSpouseId = await resolveValidMemberId(spouseId !== undefined ? spouseId : existing.spouseId);

      const updated = await prisma.member.update({
        where: { id },
        data: {
          firstName: firstName ? firstName.trim() : existing.firstName,
          lastName: lastName ? lastName.trim() : existing.lastName,
          gender: gender !== undefined ? gender : existing.gender,
          details: details !== undefined ? (details ? String(details).trim() : null) : existing.details,
          photoUrl: photoUrl !== undefined ? photoUrl : existing.photoUrl,
          visibility: validVisibility,
          linkedUserId: isOwner && linkedUserId !== undefined ? (linkedUserId || null) : existing.linkedUserId,
          fatherId: nextFatherId,
          motherId: nextMotherId,
          spouseId: nextSpouseId
        },
        include: {
          linkedUser: { select: { id: true, name: true, email: true } },
          father: { select: { id: true, firstName: true, lastName: true } },
          mother: { select: { id: true, firstName: true, lastName: true } },
          spouse: { select: { id: true, firstName: true, lastName: true } }
        }
      });

      await MemberController.syncMemberRelationships(
        existing.ownerUserId,
        updated.id,
        updated.fatherId,
        updated.motherId,
        updated.spouseId
      );

      await MemberController.syncReciprocalLinks(
        existing.ownerUserId,
        updated,
        existing.spouseId,
        Array.isArray(childrenIds) ? childrenIds : undefined
      );

      MatchingService.scanAndMatchMember(updated.id).catch(err => {
        console.error('Re-scan error for member:', updated.id, err);
      });

      return res.json(updated);
    } catch (error) {
      console.error('Error updating member:', error);
      return res.status(500).json({ error: 'Failed to update member' });
    }
  }

  /**
   * Link an existing Member to an application User (preserves ownerUserId & tree position)
   */
  public static async linkUserToMember(req: AuthenticatedRequest, res: Response) {
    try {
      const ownerUserId = req.user?.userId;
      const { id } = req.params;
      const { email, userId: targetUserId } = req.body;

      if (!ownerUserId) return res.status(401).json({ error: 'Unauthorized' });

      const member = await prisma.member.findUnique({ where: { id } });
      if (!member) return res.status(404).json({ error: 'Member not found' });
      if (member.ownerUserId !== ownerUserId) {
        return res.status(403).json({ error: 'Only the owner of this member can link a user account.' });
      }

      const targetUser = targetUserId
        ? await prisma.user.findUnique({ where: { id: targetUserId } })
        : email
        ? await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } })
        : null;

      if (!targetUser) {
        return res.status(404).json({ error: 'No application user found with that email or ID.' });
      }

      const origProfile = await prisma.member.findFirst({
        where: { ownerUserId: targetUser.id, linkedUserId: targetUser.id }
      });

      const updated = await prisma.member.update({
        where: { id },
        data: {
          linkedUserId: targetUser.id,
          ...(origProfile
            ? {
                firstName: origProfile.firstName,
                lastName: origProfile.lastName,
                gender: origProfile.gender,
                details: origProfile.details,
                photoUrl: origProfile.photoUrl
              }
            : {})
        },
        include: {
          linkedUser: { select: { id: true, name: true, email: true } },
          father: { select: { id: true, firstName: true, lastName: true } },
          mother: { select: { id: true, firstName: true, lastName: true } },
          spouse: { select: { id: true, firstName: true, lastName: true } }
        }
      });

      return res.json(updated);
    } catch (error) {
      console.error('Error linking user to member:', error);
      return res.status(500).json({ error: 'Failed to link user to member' });
    }
  }

  /**
   * Delete a member (creator/owner only) and clean up all links
   */
  public static async deleteMember(req: AuthenticatedRequest, res: Response) {
    try {
      const ownerUserId = req.user?.userId;
      const { id } = req.params;

      if (!ownerUserId) return res.status(401).json({ error: 'Unauthorized' });

      const existing = await prisma.member.findUnique({ where: { id } });
      if (!existing) {
        return res.status(404).json({ error: 'Member not found' });
      }
      if (existing.ownerUserId !== ownerUserId) {
        return res.status(403).json({ error: 'You can only delete members you created.' });
      }
      if (existing.linkedUserId === ownerUserId) {
        return res.status(400).json({ error: 'You cannot delete your own profile member.' });
      }

      await prisma.$transaction([
        prisma.member.updateMany({ where: { fatherId: id }, data: { fatherId: null } }),
        prisma.member.updateMany({ where: { motherId: id }, data: { motherId: null } }),
        prisma.member.updateMany({ where: { spouseId: id }, data: { spouseId: null } }),
        prisma.memberRelationship.deleteMany({ where: { OR: [{ memberId: id }, { relatedMemberId: id }] } }),
        prisma.relationshipRequest.deleteMany({ where: { targetMemberId: id } }),
        prisma.member.delete({ where: { id } })
      ]);

      return res.json({ message: 'Member and all related links removed successfully' });
    } catch (error) {
      console.error('Error deleting member:', error);
      return res.status(500).json({ error: 'Failed to delete member' });
    }
  }
}
