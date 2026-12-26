import { prisma } from '../config/index.js';
import { KinshipResult } from '../types/index.js';
import { extractBirthInfoFromDetails } from '../utils/memberDetails.js';

interface MemberNode {
  id: string;
  ownerUserId: string;
  firstName: string;
  lastName: string;
  details?: string | null;
  fatherId?: string | null;
  motherId?: string | null;
}

export class KinshipService {
  /**
   * Traverse upward from a member to get all ascendants with generation distance
   */
  private static async getAscendantPathMap(rootMemberId: string): Promise<Map<string, { depth: number; path: MemberNode[] }>> {
    const map = new Map<string, { depth: number; path: MemberNode[] }>();
    const allMembers = await prisma.member.findMany();
    const memberLookup = new Map<string, MemberNode>();

    allMembers.forEach(m => {
      memberLookup.set(m.id, m);
    });

    const queue: Array<{ id: string; depth: number; path: MemberNode[] }> = [];
    const root = memberLookup.get(rootMemberId);

    if (!root) return map;

    queue.push({ id: root.id, depth: 0, path: [root] });
    map.set(root.id, { depth: 0, path: [root] });

    while (queue.length > 0) {
      const current = queue.shift()!;
      const mem = memberLookup.get(current.id);
      if (!mem) continue;

      const parentIds = [mem.fatherId, mem.motherId].filter(Boolean) as string[];

      for (const parentId of parentIds) {
        if (!map.has(parentId)) {
          const parentObj = memberLookup.get(parentId);
          if (parentObj) {
            const newPath = [...current.path, parentObj];
            const nextDepth = current.depth + 1;
            map.set(parentId, { depth: nextDepth, path: newPath });
            queue.push({ id: parentId, depth: nextDepth, path: newPath });
          }
        }
      }
    }

    return map;
  }

  /**
   * Determine exact English kinship nomenclature based on generational distances
   */
  public static getKinshipTitle(depth1: number, depth2: number, commonMemberName?: string): string {
    const minD = Math.min(depth1, depth2);
    const maxD = Math.max(depth1, depth2);
    const diff = maxD - minD;

    let baseRelation = '';

    if (depth1 === 0 && depth2 === 0) return 'Same Person';
    if (depth1 === 1 && depth2 === 1) return 'Full Siblings';
    if (minD === 0 && maxD === 1) return depth1 === 0 ? 'Parent to Child' : 'Child to Parent';
    if (minD === 0 && maxD === 2) return depth1 === 0 ? 'Grandparent to Grandchild' : 'Grandchild to Grandparent';
    if (minD === 0 && maxD >= 3) {
      const greats = maxD - 2;
      const prefix = greats === 1 ? 'Great-' : `${greats}x-Great-`;
      return depth1 === 0 ? `${prefix}Grandparent to Grandchild` : `Grandchild to ${prefix}Grandparent`;
    }

    if (minD === 1 && maxD === 2) return 'Aunt/Uncle & Niece/Nephew';
    if (minD === 1 && maxD >= 3) {
      const greats = maxD - 2;
      const prefix = greats === 1 ? 'Great-' : `${greats}x-Great-`;
      return `${prefix}Aunt/Uncle & Grand-Niece/Nephew`;
    }

    const cousinDegree = minD - 1;
    const degreeNames = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh'];
    const degreeName = degreeNames[cousinDegree - 1] || `${cousinDegree}th`;

    if (diff === 0) {
      baseRelation = `${degreeName} Cousins`;
    } else if (diff === 1) {
      baseRelation = `${degreeName} Cousins Once Removed`;
    } else if (diff === 2) {
      baseRelation = `${degreeName} Cousins Twice Removed`;
    } else {
      baseRelation = `${degreeName} Cousins (${diff}x Removed)`;
    }

    if (commonMemberName) {
      return `${baseRelation} via ${commonMemberName}`;
    }
    return baseRelation;
  }

  /**
   * Compute common member and kinship between two users
   */
  public static async computeKinshipBetweenUsers(user1Id: string, user2Id: string): Promise<KinshipResult> {
    const user1Members = await prisma.member.findMany({
      where: { ownerUserId: user1Id },
      orderBy: { createdAt: 'desc' }
    });

    const user2Members = await prisma.member.findMany({
      where: { ownerUserId: user2Id },
      orderBy: { createdAt: 'desc' }
    });

    if (user1Members.length === 0 || user2Members.length === 0) {
      return {
        commonMemberId: null,
        commonMemberName: null,
        commonMemberBirthYear: null,
        depthUser1: 0,
        depthUser2: 0,
        totalDistance: 0,
        kinshipRelationship: 'No family trees recorded yet.',
        pathUser1: [],
        pathUser2: []
      };
    }

    const acceptedMatches = await prisma.memberMatch.findMany({
      where: {
        OR: [
          { user1Id, user2Id, status: 'ACCEPTED' },
          { user1Id: user2Id, user2Id: user1Id, status: 'ACCEPTED' }
        ]
      }
    });

    const highMatches = await prisma.memberMatch.findMany({
      where: {
        OR: [
          { user1Id, user2Id },
          { user1Id: user2Id, user2Id: user1Id }
        ],
        matchScore: { gte: 85 }
      },
      orderBy: { matchScore: 'desc' }
    });

    const root1 = user1Members.find(m => m.linkedUserId === user1Id) || user1Members[0];
    const root2 = user2Members.find(m => m.linkedUserId === user2Id) || user2Members[0];

    const map1 = await this.getAscendantPathMap(root1.id);
    const map2 = await this.getAscendantPathMap(root2.id);

    for (const [id, data1] of map1.entries()) {
      if (map2.has(id)) {
        const data2 = map2.get(id)!;
        const mem = await prisma.member.findUnique({ where: { id } });
        const name = mem ? `${mem.firstName} ${mem.lastName}` : 'Common Member';
        return {
          commonMemberId: id,
          commonMemberName: name,
          commonMemberBirthYear: extractBirthInfoFromDetails(mem?.details).birthYear,
          depthUser1: data1.depth,
          depthUser2: data2.depth,
          totalDistance: data1.depth + data2.depth,
          kinshipRelationship: this.getKinshipTitle(data1.depth, data2.depth, name),
          pathUser1: data1.path.map((p, idx) => ({ id: p.id, name: `${p.firstName} ${p.lastName}`, relation: `Gen +${idx}` })),
          pathUser2: data2.path.map((p, idx) => ({ id: p.id, name: `${p.firstName} ${p.lastName}`, relation: `Gen +${idx}` }))
        };
      }
    }

    const matchesToCheck = acceptedMatches.length > 0 ? acceptedMatches : highMatches;

    for (const match of matchesToCheck) {
      const matchMem1Id = match.user1Id === user1Id ? match.member1Id : match.member2Id;
      const matchMem2Id = match.user1Id === user1Id ? match.member2Id : match.member1Id;

      if (map1.has(matchMem1Id) && map2.has(matchMem2Id)) {
        const data1 = map1.get(matchMem1Id)!;
        const data2 = map2.get(matchMem2Id)!;
        const mem = await prisma.member.findUnique({ where: { id: matchMem1Id } });
        const name = mem ? `${mem.firstName} ${mem.lastName}` : 'Shared Member';

        return {
          commonMemberId: matchMem1Id,
          commonMemberName: name,
          commonMemberBirthYear: extractBirthInfoFromDetails(mem?.details).birthYear,
          depthUser1: data1.depth,
          depthUser2: data2.depth,
          totalDistance: data1.depth + data2.depth,
          kinshipRelationship: this.getKinshipTitle(data1.depth, data2.depth, name),
          pathUser1: data1.path.map((p, idx) => ({ id: p.id, name: `${p.firstName} ${p.lastName}`, relation: `Gen +${idx}` })),
          pathUser2: data2.path.map((p, idx) => ({ id: p.id, name: `${p.firstName} ${p.lastName}`, relation: `Gen +${idx}` }))
        };
      }
    }

    return {
      commonMemberId: null,
      commonMemberName: null,
      commonMemberBirthYear: null,
      depthUser1: 0,
      depthUser2: 0,
      totalDistance: 0,
      kinshipRelationship: 'No direct common family member confirmed in recorded generations.',
      pathUser1: [],
      pathUser2: []
    };
  }
}
