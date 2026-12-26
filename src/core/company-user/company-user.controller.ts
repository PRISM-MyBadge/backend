import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CompanyRoles } from '../auth/decorators/company-roles.decorator.js';
import { CompanyCurrentUser } from '../auth/decorators/company-current-user.decorator.js';
import type { CompanyAuthenticatedUser } from '../auth/decorators/company-current-user.decorator.js';
import { CurrentCompanyId } from '../auth/decorators/current-company-id.decorator.js';
import { CompanyJwtAuthGuard } from '../auth/guards/company-jwt-auth.guard.js';
import { CompanyRoleGuard } from '../auth/guards/company-role.guard.js';
import { ResponseMessage } from '../../common/decorators/response-message.decorator.js';
import { CompanyUserRole } from '../../generated/prisma/client.js';
import { CompanyUserService } from './company-user.service.js';
import { CreateCompanyUserDto } from './dto/create-company-user.dto.js';
import { UpdateCompanyUserDto } from './dto/update-company-user.dto.js';
import { ListCompanyUserDto } from './dto/list-company-user.dto.js';
import { ChangeCompanyUserStatusDto } from './dto/change-company-user-status.dto.js';
import { UpdateOwnCompanyUserDto } from './dto/update-own-company-user.dto.js';
import { AuthService } from '../auth/auth.service.js';

@ApiTags('Company Users')
@ApiBearerAuth('access-token')
@Controller('company-users')
@UseGuards(CompanyJwtAuthGuard, CompanyRoleGuard)
export class CompanyUserController {
  constructor(
    private readonly service: CompanyUserService,
    private readonly authService: AuthService,
  ) {}

  @Patch('me')
  @CompanyRoles(CompanyUserRole.OWNER, CompanyUserRole.ADMIN)
  @ResponseMessage('Your profile was updated successfully')
  updateOwnProfile(
    @CompanyCurrentUser() user: CompanyAuthenticatedUser,
    @CurrentCompanyId() companyId: string,
    @Body() dto: UpdateOwnCompanyUserDto,
  ) {
    return this.service.updateOwnProfile(companyId, user.id, dto.name);
  }

  @Post(':id/password-reset')
  @CompanyRoles(CompanyUserRole.OWNER)
  @ResponseMessage('Password reset instructions sent')
  sendPasswordReset(
    @CurrentCompanyId() companyId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @CompanyCurrentUser() actor: CompanyAuthenticatedUser,
  ) {
    return this.authService.sendCompanyUserPasswordReset(companyId, id, actor.id);
  }

  @Get()
  @CompanyRoles(CompanyUserRole.OWNER, CompanyUserRole.ADMIN)
  findAll(@CurrentCompanyId() companyId: string, @Query() query: ListCompanyUserDto) {
    return this.service.findAll(companyId, query);
  }

  @Get(':id')
  @CompanyRoles(CompanyUserRole.OWNER, CompanyUserRole.ADMIN)
  findOne(@CurrentCompanyId() companyId: string, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.service.findOne(companyId, id);
  }

  @Post()
  @CompanyRoles(CompanyUserRole.OWNER)
  @ResponseMessage('Company user created successfully')
  create(@CurrentCompanyId() companyId: string, @Body() dto: CreateCompanyUserDto) {
    return this.service.create(companyId, dto);
  }

  @Patch(':id')
  @CompanyRoles(CompanyUserRole.OWNER)
  @ResponseMessage('Company user updated successfully')
  update(
    @CurrentCompanyId() companyId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateCompanyUserDto,
  ) {
    return this.service.update(companyId, id, dto);
  }

  @Patch(':id/change-status')
  @CompanyRoles(CompanyUserRole.OWNER)
  @ResponseMessage('Company user status updated successfully')
  changeStatus(
    @CurrentCompanyId() companyId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @CompanyCurrentUser() actor: CompanyAuthenticatedUser,
    @Body() dto: ChangeCompanyUserStatusDto,
  ) {
    return this.service.changeStatus(companyId, id, dto.isActive, actor.id);
  }
}
