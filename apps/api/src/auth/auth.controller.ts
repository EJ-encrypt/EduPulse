import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { CookieOptions, Request, Response } from 'express';
import { Role } from '@prisma/client';
import { SkipThrottle, ThrottlerGuard } from '@nestjs/throttler';

import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { Roles } from './decorators/roles.decorator';
import { THROTTLE_PER_ACCOUNT } from '../security/rate-limit';

import type { AuthenticatedRequest } from './authenticated-request';
const REFRESH_TOKEN_COOKIE = 'refreshToken';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ThrottlerGuard)
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(dto);

    this.setRefreshTokenCookie(
      res,
      result.refreshToken,
      result.refreshTokenMaxAgeMs,
    );

    return {
      user: result.user,
      accessToken: result.accessToken,
    };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ThrottlerGuard)
  @SkipThrottle({ [THROTTLE_PER_ACCOUNT]: true })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const presentedToken = req.cookies?.[REFRESH_TOKEN_COOKIE] as
      string | undefined;

    try {
      const result = await this.authService.refresh(presentedToken);

      this.setRefreshTokenCookie(
        res,
        result.refreshToken,
        result.refreshTokenMaxAgeMs,
      );

      return {
        user: result.user,
        accessToken: result.accessToken,
      };
    } catch (error) {
      this.clearRefreshTokenCookie(res);
      throw error;
    }
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ThrottlerGuard)
  @SkipThrottle({ [THROTTLE_PER_ACCOUNT]: true })
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const presentedToken = req.cookies?.[REFRESH_TOKEN_COOKIE] as
      string | undefined;

    await this.authService.logout(presentedToken);

    this.clearRefreshTokenCookie(res);

    return { message: 'Logged out successfully' };
  }

  /**
   * Returns the authenticated user's information.
   * Accessible by any logged-in user.
   */
  @Get('profile')
  @UseGuards(JwtAuthGuard)
  getProfile(@Req() req: AuthenticatedRequest) {
    return req.user;
  }

  /**
   * Demo protected route.
   * Only School Administrators can access.
   */
  @Get('school-admin')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SCHOOL_ADMIN)
  schoolAdmin(@Req() req: AuthenticatedRequest) {
    return {
      message: 'Access granted.',
      user: req.user,
    };
  }

  private cookieOptions(): CookieOptions {
    const isProduction = process.env.NODE_ENV === 'production';

    // When the web app proxies the API under a prefix (e.g. /api), the
    // browser sees the refresh endpoint at /api/auth/refresh, so the cookie
    // path must include that prefix. Proxied traffic is same-site, so
    // COOKIE_SAME_SITE=lax is the safer choice there.
    const sameSite = (process.env.COOKIE_SAME_SITE ??
      (isProduction ? 'none' : 'lax')) as CookieOptions['sameSite'];

    // A school's local network is plain HTTP (http://192.168.x.x), where
    // browsers drop Secure cookies, so COOKIE_SECURE=false turns it off.
    // SameSite=None always needs Secure, so it can't be combined with that.
    const secure =
      sameSite === 'none' ||
      (process.env.COOKIE_SECURE !== undefined
        ? process.env.COOKIE_SECURE === 'true'
        : isProduction);

    return {
      httpOnly: true,
      secure,
      sameSite,
      path: process.env.REFRESH_COOKIE_PATH ?? '/auth',
    };
  }

  private setRefreshTokenCookie(
    res: Response,
    refreshToken: string,
    maxAgeMs: number,
  ) {
    res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, {
      ...this.cookieOptions(),
      maxAge: maxAgeMs,
    });
  }

  private clearRefreshTokenCookie(res: Response) {
    res.clearCookie(REFRESH_TOKEN_COOKIE, this.cookieOptions());
  }
}
