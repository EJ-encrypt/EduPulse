import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';

import { Role } from '@prisma/client';

import { MockService } from './mock.service';
import { CreateMockDto } from './dto/create-mock.dto';
import { SetMockClassesDto } from './dto/set-mock-classes.dto';
import { UpdateMockStatusDto } from './dto/update-mock-status.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';


@Controller('bece-pulse')
@UseGuards(JwtAuthGuard, RolesGuard)
export class MockController {

  constructor(
    private readonly mockService: MockService,
  ) {}


  @Post('mocks')
  @HttpCode(HttpStatus.CREATED)
  @Roles(Role.SCHOOL_ADMIN)
  createMock(
    @Req() req: any,
    @Body() dto: CreateMockDto,
  ) {

    return this.mockService.createMock(
      req.user.schoolId,
      dto,
    );

  }


  @Get('mocks')
  @Roles(Role.SCHOOL_ADMIN)
  getMocks(
    @Req() req: any,
  ) {

    return this.mockService.getMocks(
      req.user.schoolId,
    );

  }


  @Get('mocks/:mockId')
  @Roles(Role.SCHOOL_ADMIN)
  getMockDetail(
    @Req() req: any,
    @Param('mockId') mockId: string,
  ) {

    return this.mockService.getMockDetail(
      req.user.schoolId,
      mockId,
    );

  }


  @Put('mocks/:mockId/classes')
  @Roles(Role.SCHOOL_ADMIN)
  setMockClasses(
    @Req() req: any,
    @Param('mockId') mockId: string,
    @Body() dto: SetMockClassesDto,
  ) {

    return this.mockService.setMockClasses(
      req.user.schoolId,
      mockId,
      dto,
    );

  }


  @Patch('mocks/:mockId/status')
  @Roles(Role.SCHOOL_ADMIN)
  setMockActive(
    @Req() req: any,
    @Param('mockId') mockId: string,
    @Body() dto: UpdateMockStatusDto,
  ) {

    return this.mockService.setMockActive(
      req.user.schoolId,
      mockId,
      dto,
    );

  }

}
