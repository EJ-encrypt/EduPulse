import { Test, TestingModule } from '@nestjs/testing';
import { LeaderboardController } from './leaderboard.controller';
import { LeaderboardService } from './leaderboard.service';

describe('LeaderboardController', () => {
  let controller: LeaderboardController;
  const service = { getClassLeaderboard: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LeaderboardController],
      providers: [{ provide: LeaderboardService, useValue: service }],
    }).compile();

    controller = module.get(LeaderboardController);
  });

  it('passes the signed-in user to the service for the access check', () => {
    const user = { id: 'u1' } as any;

    controller.getClassLeaderboard({ user }, 'class-1');

    expect(service.getClassLeaderboard).toHaveBeenCalledWith(user, 'class-1');
  });
});
