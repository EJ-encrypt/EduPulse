import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';

import { PrismaService } from '../prisma/prisma.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { UpdatePreferencesDto } from './dto/update-preferences.dto';

export const DEFAULT_PREFERENCES = {
  theme: 'light' as 'light' | 'dark' | 'system',
  reduceMotion: false,
  notifications: true,
  showTips: true,
};

export type Preferences = typeof DEFAULT_PREFERENCES;

const BCRYPT_ROUNDS = 12;
const STAFF_MIN_LENGTH = 8;

@Injectable()
export class AccountService {
  constructor(private readonly prisma: PrismaService) {}

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        studentId: true,
        role: true,
        lastLoginAt: true,
        createdAt: true,
        preferences: true,
        class: { select: { id: true, level: true } },
        school: {
          select: { id: true, name: true, email: true, address: true },
        },
        teachingAssignments: {
          select: {
            class: { select: { id: true, level: true } },
            subject: { select: { id: true, name: true } },
          },
        },
      },
    });
    if (!user) throw new NotFoundException('Account not found');
    return { ...user, preferences: this.withDefaults(user.preferences) };
  }

  async getPreferences(userId: string): Promise<Preferences> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { preferences: true },
    });
    return this.withDefaults(user?.preferences ?? null);
  }

  async updatePreferences(
    userId: string,
    dto: UpdatePreferencesDto,
  ): Promise<Preferences> {
    const current = await this.getPreferences(userId);
    const next = {
      ...current,
      ...Object.fromEntries(
        Object.entries(dto).filter(([, v]) => v !== undefined),
      ),
    };
    await this.prisma.user.update({
      where: { id: userId },
      data: { preferences: next },
    });
    return next;
  }

  async changePassword(userId: string, role: Role, dto: ChangePasswordDto) {
    // Only the school admin changes student passwords (Classes → Reset password).
    if (role === Role.STUDENT) {
      throw new ForbiddenException(
        'Ask your school administrator to change your password.',
      );
    }
    if (dto.newPassword.length < STAFF_MIN_LENGTH) {
      throw new BadRequestException(
        `Your new password must be at least ${STAFF_MIN_LENGTH} characters.`,
      );
    }
    if (dto.newPassword === dto.currentPassword) {
      throw new BadRequestException(
        'Choose a password different from your current one.',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { passwordHash: true },
    });
    if (!user) throw new NotFoundException('Account not found');
    if (!(await bcrypt.compare(dto.currentPassword, user.passwordHash))) {
      throw new UnauthorizedException('Your current password is incorrect.');
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash: await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS) },
    });
    return { changed: true };
  }

  private withDefaults(stored: Prisma.JsonValue | null): Preferences {
    const value =
      stored && typeof stored === 'object' && !Array.isArray(stored)
        ? stored
        : {};
    return { ...DEFAULT_PREFERENCES, ...(value as Partial<Preferences>) };
  }
}
