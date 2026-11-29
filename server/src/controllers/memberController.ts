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
        orderBy: [{ birthYear: 'asc' }, { lastName: 'asc' }]
      });

      return res.json(members);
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
        orderBy: { birthYear: 'asc' }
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

      const members = rawMembers.map(m => {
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
          maidenName: null,
          gender: 'other',
          birthYear: null,
          deathYear: null,
          birthPlace: null,
          deathPlace: null,
          bio: null,
          photoUrl: null,
          visibility: 'PRIVATE',
          linkedUserId: null,
          linkedUser: null,
          isRedacted: true,
          father: redactSummary(m.father),
          mother: redactSummary(m.mother),
          spouse: redactSummary(m.spouse)
        };
      });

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
        maidenName,
        gender,
        birthYear,
        deathYear,
        birthPlace,
        deathPlace,
        bio,
        photoUrl,
        visibility,
        linkedUserId,
        fatherId,
        motherId,
        spouseId
      } = req.body;

      if (!firstName || !lastName) {
        return res.status(400).json({ error: 'First name and last name are required.' });
      }

      const validVisibility = ['PUBLIC', 'CONNECTIONS', 'PRIVATE'].includes(visibility)
        ? visibility
        : 'CONNECTIONS';

      const member = await prisma.member.create({
        data: {
          ownerUserId,
          linkedUserId: linkedUserId || null,
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          maidenName: maidenName ? maidenName.trim() : null,
          gender: gender || 'other',
          birthYear: birthYear ? parseInt(birthYear, 10) : null,
          deathYear: deathYear ? parseInt(deathYear, 10) : null,
          birthPlace: birthPlace ? birthPlace.trim() : null,
          deathPlace: deathPlace ? deathPlace.trim() : null,
          bio: bio || null,
          photoUrl: photoUrl || null,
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
        maidenName,
        gender,
        birthYear,
        deathYear,
        birthPlace,
        deathPlace,
        bio,
        photoUrl,
        visibility,
        linkedUserId,
        fatherId,
        motherId,
        spouseId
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
          maidenName: maidenName !== undefined ? maidenName : existing.maidenName,
          gender: gender !== undefined ? gender : existing.gender,
          birthYear: birthYear !== undefined ? (birthYear ? parseInt(birthYear, 10) : null) : existing.birthYear,
          deathYear: deathYear !== undefined ? (deathYear ? parseInt(deathYear, 10) : null) : existing.deathYear,
          birthPlace: birthPlace !== undefined ? birthPlace : existing.birthPlace,
          deathPlace: deathPlace !== undefined ? deathPlace : existing.deathPlace,
          bio: bio !== undefined ? bio : existing.bio,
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

      const updated = await prisma.member.update({
        where: { id },
        data: { linkedUserId: targetUser.id },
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
