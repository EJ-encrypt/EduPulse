import { Body, Controller, Delete, Get, Post, Query, Req, UseGuards, BadRequestException } from '@nestjs/common';
import { Role } from '@prisma/client';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { ImportQuestionsDto } from './dto/import-questions.dto';
import { PastQuestionsAdminService } from './past-questions-admin.service';

@Controller('practice/admin/questions')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.SCHOOL_ADMIN)
export class PastQuestionsAdminController {
  constructor(private readonly service: PastQuestionsAdminService) {}

  @Get('summary')
  summary(@Req() req: any) {
    return this.service.summary(req.user.schoolId);
  }

  @Post('import')
  import(@Req() req: any, @Body() dto: ImportQuestionsDto) {
    return this.service.import(req.user.schoolId, dto);
  }

  @Delete()
  remove(@Req() req: any, @Query('subject') subject?: string, @Query('topic') topic?: string) {
    if (!subject) throw new BadRequestException('subject is required');
    return this.service.remove(req.user.schoolId, subject, topic || undefined);
  }
}
