import { prisma, config } from '../config/index.js';
import { computeCompositeMatch } from '../utils/stringAlgorithms.js';
import { socketService } from './socketService.js';

export class MatchingService {
  /**
   * Run background matching job for a specific member against other users' trees
   */
  public static async scanAndMatchMember(memberId: string): Promise<any[]> {
    try {
      const targetMember = await prisma.member.findUnique({
        where: { id: memberId },
        include: { ownerUser: { select: { id: true, name: true, email: true } } }
      });

      if (!targetMember) return [];

      const candidateMembers = await prisma.member.findMany({
        where: {
          ownerUserId: { not: targetMember.ownerUserId }
        },
        include: {
          ownerUser: { select: { id: true, name: true, email: true } }
        }
      });

      const newMatches = [];
      const thresholdScore = config.matchThreshold * 100;

      for (const candidate of candidateMembers) {
        const metrics = computeCompositeMatch(
          {
            firstName: targetMember.firstName,
            lastName: targetMember.lastName,
            birthYear: targetMember.birthYear,
            birthPlace: targetMember.birthPlace
          },
          {
            firstName: candidate.firstName,
            lastName: candidate.lastName,
            birthYear: candidate.birthYear,
            birthPlace: candidate.birthPlace
          }
        );

        if (metrics.overallScore >= thresholdScore) {
          const existing = await prisma.memberMatch.findFirst({
            where: {
              OR: [
                { member1Id: targetMember.id, member2Id: candidate.id },
                { member1Id: candidate.id, member2Id: targetMember.id }
              ]
            }
          });

          if (!existing) {
            const match = await prisma.memberMatch.create({
              data: {
                user1Id: targetMember.ownerUserId,
                user2Id: candidate.ownerUserId,
                member1Id: targetMember.id,
                member2Id: candidate.id,
                matchScore: metrics.overallScore,
                status: 'PENDING',
                matchReasons: JSON.stringify(metrics)
              },
              include: {
                user1: { select: { id: true, name: true, email: true } },
                user2: { select: { id: true, name: true, email: true } },
                member1: true,
                member2: true
              }
            });

            newMatches.push(match);

            socketService.emitToUser(targetMember.ownerUserId, 'match:found', {
              matchId: match.id,
              score: metrics.overallScore,
              yourMember: targetMember,
              matchedMember: candidate,
              otherUser: candidate.ownerUser,
              metrics
            });

            socketService.emitToUser(candidate.ownerUserId, 'match:found', {
              matchId: match.id,
              score: metrics.overallScore,
              yourMember: candidate,
              matchedMember: targetMember,
              otherUser: targetMember.ownerUser,
              metrics
            });
          }
        }
      }

      return newMatches;
    } catch (error) {
      console.error('Error in MatchingService:', error);
      return [];
    }
  }

  /**
   * Run full database scan across all members
   */
  public static async runFullDatabaseScan(): Promise<number> {
    const members = await prisma.member.findMany({ select: { id: true } });
    let total = 0;
    for (const m of members) {
      const created = await MatchingService.scanAndMatchMember(m.id);
      total += created.length;
    }
    return total;
  }
}
