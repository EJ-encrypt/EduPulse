import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Role } from '@prisma/client';
import { ExtractJwt, Strategy } from 'passport-jwt';

import { PrismaService } from '../../prisma/prisma.service';

export interface JwtPayload {
  sub: string;
  schoolId: string | null;
  email: string;
  role: Role;
}

export interface AuthenticatedUser {
  id: string;
  /**
   * Always set: every account that can sign in belongs to a school (see
   * validate). Services rely on this to scope queries to one school.
   */
  schoolId: string;
  email: string | null;
  role: Role;
  firstName: string;
  lastName: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      // No fallback: env validation guarantees JWT_SECRET is set, and a
      // hardcoded default would let anyone who reads the code forge tokens.
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: JwtPayload): Promise<AuthenticatedUser> {
    const user = await this.prisma.user.findUnique({
      where: {
        id: payload.sub,
      },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid token.');
    }

    if (!user.isActive) {
      throw new UnauthorizedException('Account is disabled.');
    }

    // A missing schoolId would make Prisma drop the school filter from
    // queries (where: { schoolId: undefined } matches every school).
    if (!user.schoolId) {
      throw new UnauthorizedException('Account is not linked to a school.');
    }

    return {
      id: user.id,
      schoolId: user.schoolId,
      email: user.email,
      role: user.role,
      firstName: user.firstName,
      lastName: user.lastName,
    };
  }
}
