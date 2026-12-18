import { Test, TestingModule } from '@nestjs/testing';

import { LeaderboardController } from './leaderboard.controller';
import { LeaderboardService } from './leaderboard.service';
import type { AuthenticatedRequest } from '../auth/authenticated-request';

describe('LeaderboardController', () => {
  let controller: LeaderboardController;
  const service = {
    getClassLeaderboard: jest.fn(),
    getMyLeaderboard: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LeaderboardController],
      providers: [{ provide: LeaderboardService, useValue: service }],
    }).compile();

    controller = module.get(LeaderboardController);
  });

  it('passes the signed-in user to the service for the access check', () => {
    const req = { user: { id: 'u1' } } as AuthenticatedRequest;

    void controller.getClassLeaderboard(req, 'class-1');
    void controller.getMyLeaderboard(req);

    expect(service.getClassLeaderboard).toHaveBeenCalledWith(
      req.user,
      'class-1',
    );
    expect(service.getMyLeaderboard).toHaveBeenCalledWith(req.user);
  });
});
