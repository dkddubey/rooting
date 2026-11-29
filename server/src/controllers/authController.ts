import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma, config } from '../config/index.js';
import { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { MemberController } from './memberController.js';

export class AuthController {
  /**
   * Build authenticated user payload with their linked self-Member record
   */
  private static async buildUserPayload(userId: string) {
    const [user, selfMember] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          name: true,
          profileCompleted: true,
          createdAt: true
        }
      }),
      prisma.member.findFirst({
        where: { ownerUserId: userId, linkedUserId: userId },
        include: {
          linkedUser: { select: { id: true, name: true, email: true } },
          father: { select: { id: true, firstName: true, lastName: true } },
          mother: { select: { id: true, firstName: true, lastName: true } },
          spouse: { select: { id: true, firstName: true, lastName: true } }
        }
      })
    ]);

    if (!user) return null;

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      profileCompleted: Boolean(user.profileCompleted && selfMember) || Boolean(selfMember),
      member: selfMember || null,
      createdAt: user.createdAt
    };
  }

  /**
   * Register a new user (self-Member is created on first login / profile completion)
   */
  public static async register(req: Request, res: Response) {
    try {
      const { email, password, name } = req.body;

      if (!email || !password || !name) {
        return res.status(400).json({ error: 'Email, password, and name are required.' });
      }

      const existingUser = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
      if (existingUser) {
        return res.status(409).json({ error: 'A user with this email already exists.' });
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const user = await prisma.user.create({
        data: {
          email: email.toLowerCase().trim(),
          passwordHash,
          name: name.trim(),
          profileCompleted: false
        }
      });

      const token = jwt.sign(
        { userId: user.id, email: user.email },
        config.jwtSecret,
        { expiresIn: '7d' }
      );

      const payload = await AuthController.buildUserPayload(user.id);
      return res.status(201).json({
        message: 'User registered successfully',
        token,
        user: payload
      });
    } catch (error) {
      console.error('Registration error:', error);
      return res.status(500).json({ error: 'Internal server error during registration.' });
    }
  }

  /**
   * Login user
   */
  public static async login(req: Request, res: Response) {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required.' });
      }

      const user = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
      if (!user) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const isMatch = await bcrypt.compare(password, user.passwordHash);
      if (!isMatch) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const token = jwt.sign(
        { userId: user.id, email: user.email },
        config.jwtSecret,
        { expiresIn: '7d' }
      );

      const payload = await AuthController.buildUserPayload(user.id);
      return res.json({
        message: 'Logged in successfully',
        token,
        user: payload
      });
    } catch (error) {
      console.error('Login error:', error);
      return res.status(500).json({ error: 'Internal server error during login.' });
    }
  }

  /**
   * Password reset
   */
  public static async resetPassword(req: Request, res: Response) {
    try {
      const { email, newPassword } = req.body;

      if (!email || !newPassword) {
        return res.status(400).json({ error: 'Email and new password are required.' });
      }

      if (newPassword.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      }

      const user = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
      if (!user) {
        return res.status(404).json({ error: 'No user account found with this email.' });
      }

      const passwordHash = await bcrypt.hash(newPassword, 10);
      const updated = await prisma.user.update({
        where: { id: user.id },
        data: { passwordHash }
      });

      const token = jwt.sign(
        { userId: updated.id, email: updated.email },
        config.jwtSecret,
        { expiresIn: '7d' }
      );

      const payload = await AuthController.buildUserPayload(updated.id);
      return res.json({
        message: 'Password updated successfully',
        token,
        user: payload
      });
    } catch (error) {
      console.error('Password reset error:', error);
      return res.status(500).json({ error: 'Failed to reset password' });
    }
  }

  /**
   * Get current authenticated user profile
   */
  public static async me(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      if (!userId) return res.status(401).json({ error: 'Unauthorized' });

      const payload = await AuthController.buildUserPayload(userId);
      if (!payload) return res.status(404).json({ error: 'User not found' });

      return res.json(payload);
    } catch (error) {
      return res.status(500).json({ error: 'Failed to retrieve profile' });
    }
  }

  /**
   * Complete or update user profile (creates or updates the user's self Member record with all Member fields)
   */
  public static async updateProfile(req: AuthenticatedRequest, res: Response) {
    try {
      const userId = req.user?.userId;
      if (!userId) return res.status(401).json({ error: 'Unauthorized' });

      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user) return res.status(404).json({ error: 'User not found' });

      const {
        name,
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
        fatherId,
        motherId,
        spouseId
      } = req.body;

      const existingSelf = await prisma.member.findFirst({
        where: { ownerUserId: userId, linkedUserId: userId }
      });

      const fallbackParts = (name || user.name || '').trim().split(/\s+/);
      const nextFirstName = (firstName !== undefined ? String(firstName) : existingSelf?.firstName || fallbackParts[0] || '').trim();
      const nextLastName = (lastName !== undefined ? String(lastName) : existingSelf?.lastName ?? fallbackParts.slice(1).join(' ')).trim();
      const nextGender = (gender !== undefined ? String(gender) : existingSelf?.gender || '').toLowerCase();

      if (!nextFirstName || !nextLastName) {
        return res.status(400).json({ error: 'First Name and Last Name are required.' });
      }
      if (!['male', 'female', 'other'].includes(nextGender)) {
        return res.status(400).json({ error: 'Gender must be male, female, or other.' });
      }

      const validVisibility =
        visibility !== undefined && ['PUBLIC', 'CONNECTIONS', 'PRIVATE'].includes(visibility)
          ? visibility
          : existingSelf?.visibility || 'CONNECTIONS';

      const resolveValidMemberId = async (candidateId: string | null | undefined, selfId?: string): Promise<string | null> => {
        if (!candidateId || (selfId && candidateId === selfId)) return null;
        const found = await prisma.member.findUnique({ where: { id: candidateId }, select: { id: true } });
        return found ? found.id : null;
      };

      const nextFatherId = await resolveValidMemberId(
        fatherId !== undefined ? fatherId : existingSelf?.fatherId,
        existingSelf?.id
      );
      const nextMotherId = await resolveValidMemberId(
        motherId !== undefined ? motherId : existingSelf?.motherId,
        existingSelf?.id
      );
      const nextSpouseId = await resolveValidMemberId(
        spouseId !== undefined ? spouseId : existingSelf?.spouseId,
        existingSelf?.id
      );

      let savedMember;
      if (existingSelf) {
        savedMember = await prisma.member.update({
          where: { id: existingSelf.id },
          data: {
            firstName: nextFirstName,
            lastName: nextLastName,
            maidenName: maidenName !== undefined ? (maidenName ? String(maidenName).trim() : null) : existingSelf.maidenName,
            gender: nextGender,
            birthYear: birthYear !== undefined ? (birthYear ? parseInt(String(birthYear), 10) : null) : existingSelf.birthYear,
            deathYear: deathYear !== undefined ? (deathYear ? parseInt(String(deathYear), 10) : null) : existingSelf.deathYear,
            birthPlace: birthPlace !== undefined ? (birthPlace ? String(birthPlace).trim() : null) : existingSelf.birthPlace,
            deathPlace: deathPlace !== undefined ? (deathPlace ? String(deathPlace).trim() : null) : existingSelf.deathPlace,
            bio: bio !== undefined ? (bio ? String(bio).trim() : null) : existingSelf.bio,
            photoUrl: photoUrl !== undefined ? (photoUrl ? String(photoUrl).trim() : null) : existingSelf.photoUrl,
            visibility: validVisibility,
            fatherId: nextFatherId,
            motherId: nextMotherId,
            spouseId: nextSpouseId
          }
        });
      } else {
        savedMember = await prisma.member.create({
          data: {
            ownerUserId: userId,
            linkedUserId: userId,
            firstName: nextFirstName,
            lastName: nextLastName,
            maidenName: maidenName ? String(maidenName).trim() : null,
            gender: nextGender,
            birthYear: birthYear ? parseInt(String(birthYear), 10) : null,
            deathYear: deathYear ? parseInt(String(deathYear), 10) : null,
            birthPlace: birthPlace ? String(birthPlace).trim() : null,
            deathPlace: deathPlace ? String(deathPlace).trim() : null,
            bio: bio ? String(bio).trim() : null,
            photoUrl: photoUrl ? String(photoUrl).trim() : null,
            visibility: validVisibility,
            fatherId: nextFatherId,
            motherId: nextMotherId,
            spouseId: nextSpouseId
          }
        });
      }

      await MemberController.syncMemberRelationships(
        userId,
        savedMember.id,
        savedMember.fatherId,
        savedMember.motherId,
        savedMember.spouseId
      );

      await prisma.user.update({
        where: { id: userId },
        data: {
          name: `${nextFirstName} ${nextLastName}`.trim(),
          profileCompleted: true
        }
      });

      const payload = await AuthController.buildUserPayload(userId);
      return res.json(payload);
    } catch (error) {
      console.error('Update profile error:', error);
      return res.status(500).json({ error: 'Failed to update profile' });
    }
  }

  /**
   * List all platform users (for discovery and search by name, birthplace, father or mother name)
   */
  public static async getDemoUsers(req: Request, res: Response) {
    try {
      const q = String(req.query.q || '').trim().toLowerCase();
      const nameFilter = String(req.query.name || '').trim().toLowerCase();
      const birthPlaceFilter = String(req.query.birthPlace || '').trim().toLowerCase();
      const fatherFilter = String(req.query.fatherName || '').trim().toLowerCase();
      const motherFilter = String(req.query.motherName || '').trim().toLowerCase();

      const [users, linkedMembers] = await Promise.all([
        prisma.user.findMany({
          select: { id: true, name: true, email: true }
        }),
        prisma.member.findMany({
          where: {
            linkedUserId: { not: null },
            visibility: { not: 'PRIVATE' }
          },
          select: {
            ownerUserId: true,
            linkedUserId: true,
            birthPlace: true,
            bio: true,
            father: { select: { firstName: true, lastName: true, visibility: true } },
            mother: { select: { firstName: true, lastName: true, visibility: true } }
          }
        })
      ]);

      const memberByUserId = new Map<string, typeof linkedMembers[number]>();
      for (const m of linkedMembers) {
        if (!m.linkedUserId) continue;
        const existing = memberByUserId.get(m.linkedUserId);
        if (!existing || m.ownerUserId === m.linkedUserId) {
          memberByUserId.set(m.linkedUserId, m);
        }
      }

      let formatted = users.map(u => {
        const selfMember = memberByUserId.get(u.id);
        const fatherName =
          selfMember?.father && selfMember.father.visibility !== 'PRIVATE'
            ? `${selfMember.father.firstName} ${selfMember.father.lastName}`.trim()
            : null;
        const motherName =
          selfMember?.mother && selfMember.mother.visibility !== 'PRIVATE'
            ? `${selfMember.mother.firstName} ${selfMember.mother.lastName}`.trim()
            : null;

        return {
          ...u,
          bio: selfMember?.bio || null,
          birthPlace: selfMember?.birthPlace || null,
          fatherName,
          motherName
        };
      });

      if (q || nameFilter || birthPlaceFilter || fatherFilter || motherFilter) {
        formatted = formatted.filter(u => {
          const nameVal = `${u.name} ${u.email}`.toLowerCase();
          const placeVal = (u.birthPlace || '').toLowerCase();
          const fatherVal = (u.fatherName || '').toLowerCase();
          const motherVal = (u.motherName || '').toLowerCase();

          if (q) {
            const matchesAny =
              nameVal.includes(q) ||
              placeVal.includes(q) ||
              fatherVal.includes(q) ||
              motherVal.includes(q);
            if (!matchesAny) return false;
          }
          if (nameFilter && !nameVal.includes(nameFilter)) return false;
          if (birthPlaceFilter && !placeVal.includes(birthPlaceFilter)) return false;
          if (fatherFilter && !fatherVal.includes(fatherFilter)) return false;
          if (motherFilter && !motherVal.includes(motherFilter)) return false;
          return true;
        });
      }

      return res.json(formatted);
    } catch (error) {
      return res.status(500).json({ error: 'Failed to retrieve users' });
    }
  }

  /**
   * Quick-login switch for demo persona (Eleanor Vance / Marcus Vance)
   */
  public static async switchDemo(req: Request, res: Response) {
    try {
      const { email } = req.body;
      const user = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });

      if (!user) {
        return res.status(404).json({ error: 'Demo user not found' });
      }

      const token = jwt.sign(
        { userId: user.id, email: user.email },
        config.jwtSecret,
        { expiresIn: '7d' }
      );

      const payload = await AuthController.buildUserPayload(user.id);
      return res.json({
        token,
        user: payload
      });
    } catch (error) {
      return res.status(500).json({ error: 'Failed to switch demo user' });
    }
  }

  /**
   * Check if an email exists (for progressive login flow)
   */
  public static async checkEmail(req: Request, res: Response) {
    try {
      const { email } = req.body;
      if (!email) return res.status(400).json({ error: 'Email is required.' });
      const user = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
      return res.json({ exists: !!user });
    } catch (error) {
      return res.status(500).json({ error: 'Failed to check email' });
    }
  }
}
