import { HttpException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import type { JwtService } from '@nestjs/jwt';
import type { ConfigService } from '@nestjs/config';
import type { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';
import {
  clearLoginFailures,
  LOGIN_LOCKOUT,
  recordLoginFailure,
} from '../security/login-lockout';

describe('AuthService.login', () => {
  const passwordHash = bcrypt.hashSync('24680', 4);
  const student = {
    id: 'student-1',
    email: null,
    studentId: 'SSA001',
    schoolId: 'school-1',
    passwordHash,
    isActive: true,
    role: 'STUDENT',
  };

  let findUnique: jest.Mock;
  let service: AuthService;

  beforeEach(() => {
    findUnique = jest.fn();
    const prisma = {
      user: { findUnique, update: jest.fn() },
      refreshToken: { create: jest.fn() },
    } as unknown as PrismaService;
    const jwt = {
      signAsync: jest.fn().mockResolvedValue('token'),
    } as unknown as JwtService;
    const config = { get: jest.fn() } as unknown as ConfigService;
    service = new AuthService(prisma, jwt, config);
  });

  afterEach(() => clearLoginFailures(student.id));

  it('gives the same answer for an unknown email as for a wrong password', async () => {
    findUnique.mockResolvedValue(null);
    await expect(
      service.login({ identifier: 'nobody@example.com', password: 'whatever' }),
    ).rejects.toThrow(new UnauthorizedException('Invalid credentials'));
  });

  it('does not reveal that an account is disabled without the right password', async () => {
    findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...student, isActive: false });
    await expect(
      service.login({
        identifier: 'SSA001',
        password: '11111',
        schoolId: 'school-1',
      }),
    ).rejects.toThrow(new UnauthorizedException('Invalid credentials'));
  });

  it('refuses a locked account even with the right password', async () => {
    for (let i = 0; i < LOGIN_LOCKOUT.MAX_FAILURES; i++) {
      recordLoginFailure(student.id);
    }
    findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(student);
    const attempt = service.login({
      identifier: 'SSA001',
      password: '24680',
      schoolId: 'school-1',
    });
    await expect(attempt).rejects.toBeInstanceOf(HttpException);
    await expect(attempt).rejects.toMatchObject({ status: 429 });
  });
});
