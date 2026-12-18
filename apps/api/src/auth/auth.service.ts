import {
  HttpException,
  HttpStatus,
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
import {
  clearLoginFailures,
  isLoginLocked,
  recordLoginFailure,
} from '../security/login-lockout';

/** A bcrypt hash of a random value, compared against for unknown accounts. */
const DUMMY_PASSWORD_HASH = bcrypt.hashSync(
  randomBytes(16).toString('hex'),
  12,
);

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

  // There is deliberately no public self-registration method. Accounts are
  // created only through POST /schools/register (new school + its admin) and
  // POST /users (a school admin creating teachers/students in their school).
  // A public endpoint that accepted `role` and `schoolId` let anyone create a
  // SUPER_ADMIN or an admin inside another school.

  async login(dto: LoginDto) {
    let user = await this.prisma.user.findUnique({
      where: { email: dto.identifier },
    });

    // Only a Student ID (not an email) is looked up within a school. Asking
    // for a school only when the identifier is not an email means the reply
    // never reveals whether an email address has an account.
    const looksLikeEmail = dto.identifier.includes('@');
    if (!user && !looksLikeEmail) {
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

    // Prevent account enumeration: unknown accounts take as long as known
    // ones (a bcrypt compare either way) and get the same message.
    if (!user) {
      await bcrypt.compare(dto.password, DUMMY_PASSWORD_HASH);
      throw new UnauthorizedException('Invalid credentials');
    }

    if (isLoginLocked(user.id)) {
      throw new HttpException(
        'Too many wrong passwords. This account is locked for an hour, or ask your school to reset the password.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const isPasswordValid = await bcrypt.compare(
      dto.password,
      user.passwordHash,
    );

    if (!isPasswordValid) {
      recordLoginFailure(user.id);
      throw new UnauthorizedException('Invalid credentials');
    }

    clearLoginFailures(user.id);

    // Only reveal that an account is disabled to someone who knows its password.
    if (!user.isActive) {
      throw new UnauthorizedException('Account is disabled');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        lastLoginAt: new Date(),
      },
    });

    const accessToken = await this.signAccessToken(user);
    const { refreshToken, refreshTokenMaxAgeMs } = await this.issueRefreshToken(
      user.id,
    );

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
    const { refreshToken, refreshTokenMaxAgeMs } = await this.issueRefreshToken(
      user.id,
    );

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

  private async issueRefreshToken(userId: string): Promise<IssuedRefreshToken> {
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
