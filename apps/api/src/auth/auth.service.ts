import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'crypto';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

const DURATION_UNIT_MS: Record<string, number> = {
  ms: 1,
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

const DEFAULT_REFRESH_TOKEN_EXPIRATION = '30d';

function parseDurationMs(value: string): number {
  const match = /^(\d+)\s*(ms|s|m|h|d)$/.exec(value.trim());

  if (!match) {
    return parseDurationMs(DEFAULT_REFRESH_TOKEN_EXPIRATION);
  }

  return Number(match[1]) * DURATION_UNIT_MS[match[2]];
}

interface IssuedRefreshToken {
  refreshToken: string;
  refreshTokenMaxAgeMs: number;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async register(dto: RegisterDto) {
    // Only validate school if one was supplied.
    if (dto.schoolId) {
      const school = await this.prisma.school.findUnique({
        where: { id: dto.schoolId },
      });

      if (!school) {
        throw new ConflictException('School does not exist');
      }
    }

    const existingUser = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (existingUser) {
      throw new ConflictException(
        'An account with this email already exists',
      );
    }

    const saltRounds = Number(process.env.BCRYPT_SALT_ROUNDS ?? 12);

    const passwordHash = await bcrypt.hash(
      dto.password,
      saltRounds,
    );

    const user = await this.prisma.user.create({
      data: {
        schoolId: dto.schoolId ?? null,
        email: dto.email,
        passwordHash,
        firstName: dto.firstName,
        lastName: dto.lastName,
        role: dto.role,
        isActive: true,
        emailVerified: false,
      },
    });

    const accessToken = await this.signAccessToken(user);

    return {
      user: this.sanitizeUser(user),
      accessToken,
    };
  }

  async login(dto: LoginDto) {
    let user = await this.prisma.user.findUnique({
      where: { email: dto.identifier },
    });

    if (!user) {
      if (!dto.schoolId) {
        throw new UnauthorizedException(
          'School context is required to log in with a Student ID',
        );
      }

      user = await this.prisma.user.findUnique({
        where: {
          schoolId_studentId: {
            schoolId: dto.schoolId,
            studentId: dto.identifier,
          },
        },
      });
    }

    // Prevent email enumeration
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (!user.isActive) {
      throw new UnauthorizedException('Account is disabled');
    }

    const isPasswordValid = await bcrypt.compare(
      dto.password,
      user.passwordHash,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        lastLoginAt: new Date(),
      },
    });

    const accessToken = await this.signAccessToken(user);
    const { refreshToken, refreshTokenMaxAgeMs } =
      await this.issueRefreshToken(user.id);

    return {
      user: this.sanitizeUser(user),
      accessToken,
      refreshToken,
      refreshTokenMaxAgeMs,
    };
  }

  async refresh(presentedToken: string | undefined) {
    if (!presentedToken) {
      throw new UnauthorizedException('Refresh token missing');
    }

    const tokenHash = this.hashRefreshToken(presentedToken);

    const user = await this.prisma.user.findFirst({
      where: { refreshTokenHash: tokenHash },
    });

    const expiresAt = this.extractRefreshTokenExpiry(presentedToken);

    // A missing user, missing/unparseable expiry, or an expired token are
    // all treated identically so we never reveal which case occurred.
    if (!user || expiresAt === null || Date.now() > expiresAt) {
      if (user) {
        // The presented token matched a stored hash but is expired.
        // Invalidate it now so it can never be presented again, even
        // before its cookie would otherwise be dropped by the browser.
        await this.prisma.user.update({
          where: { id: user.id },
          data: { refreshTokenHash: null },
        });
      }

      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    if (!user.isActive) {
      await this.prisma.user.update({
        where: { id: user.id },
        data: { refreshTokenHash: null },
      });

      throw new UnauthorizedException('Account is disabled');
    }

    const accessToken = await this.signAccessToken(user);
    const { refreshToken, refreshTokenMaxAgeMs } =
      await this.issueRefreshToken(user.id);

    return {
      user: this.sanitizeUser(user),
      accessToken,
      refreshToken,
      refreshTokenMaxAgeMs,
    };
  }

  async logout(presentedToken: string | undefined): Promise<void> {
    if (!presentedToken) {
      return;
    }

    const tokenHash = this.hashRefreshToken(presentedToken);

    await this.prisma.user.updateMany({
      where: { refreshTokenHash: tokenHash },
      data: { refreshTokenHash: null },
    });
  }

  getRefreshTokenMaxAgeMs(): number {
    return parseDurationMs(
      this.configService.get<string>('REFRESH_TOKEN_EXPIRATION') ??
        DEFAULT_REFRESH_TOKEN_EXPIRATION,
    );
  }

  private async issueRefreshToken(
    userId: string,
  ): Promise<IssuedRefreshToken> {
    const refreshTokenMaxAgeMs = this.getRefreshTokenMaxAgeMs();
    const expiresAt = Date.now() + refreshTokenMaxAgeMs;
    const secret = randomBytes(64).toString('hex');
    const refreshToken = `${secret}.${expiresAt}`;

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        refreshTokenHash: this.hashRefreshToken(refreshToken),
      },
    });

    return { refreshToken, refreshTokenMaxAgeMs };
  }

  private hashRefreshToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private extractRefreshTokenExpiry(token: string): number | null {
    const separatorIndex = token.lastIndexOf('.');

    if (separatorIndex === -1) {
      return null;
    }

    const expiresAt = Number(token.slice(separatorIndex + 1));

    return Number.isFinite(expiresAt) ? expiresAt : null;
  }

  private async signAccessToken(user: {
    id: string;
    schoolId: string | null;
    email: string | null;
    role: Role;
  }): Promise<string> {
    const payload = {
      sub: user.id,
      schoolId: user.schoolId,
      email: user.email,
      role: user.role,
    };

    return this.jwtService.signAsync(payload);
  }

  private sanitizeUser(user: {
    id: string;
    schoolId: string | null;
    email: string | null;
    firstName: string;
    lastName: string;
    role: Role;
    isActive: boolean;
    emailVerified: boolean;
    lastLoginAt: Date | null;
  }) {
    return {
      id: user.id,
      schoolId: user.schoolId,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      isActive: user.isActive,
      emailVerified: user.emailVerified,
      lastLoginAt: user.lastLoginAt,
    };
  }
}