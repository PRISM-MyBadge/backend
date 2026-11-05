import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBody, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';

import { IdCardService } from './id-card.service.js';
import { CreateIdCardDto } from './dto/create-id-card.dto.js';
import { ListIdCardDto } from './dto/list-id-card.dto.js';
import { RevokeIdCardDto } from './dto/revoke-id-card.dto.js';

import { CompanyJwtAuthGuard } from '../auth/guards/company-jwt-auth.guard.js';
import { CompanyRoleGuard } from '../auth/guards/company-role.guard.js';
import { CompanyRoles } from '../auth/decorators/company-roles.decorator.js';
import { CurrentCompanyId } from '../auth/decorators/current-company-id.decorator.js';
import {
  CompanyUserRole,
  IdCardStatus,
} from '../../generated/prisma/client.js';
import { CurrentCompanyUserId } from '../../common/decorators/current-company-user-id.decorator.js';
import { ResponseMessage } from '../../common/decorators/response-message.decorator.js';

@ApiTags('ID Cards')
@Controller('id-cards')
@UseGuards(CompanyJwtAuthGuard, CompanyRoleGuard)
export class IdCardController {
  constructor(private readonly idCardService: IdCardService) {}

  @Post()
  @CompanyRoles(CompanyUserRole.OWNER, CompanyUserRole.ADMIN)
  @ResponseMessage('ID card generated successfully')
  @ApiBody({
    type: CreateIdCardDto,
  })
  async create(
    @CurrentCompanyId() companyId: string,
    @CurrentCompanyUserId() companyUserId: string,
    @Body() dto: CreateIdCardDto,
  ) {
    return this.idCardService.create(companyId, companyUserId, dto);
  }

  @Get()
  @CompanyRoles(CompanyUserRole.OWNER, CompanyUserRole.ADMIN)
  @ResponseMessage('ID cards retrieved successfully')
  @ApiQuery({
    name: 'page',
    required: false,
    type: Number,
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
  })
  @ApiQuery({
    name: 'search',
    required: false,
    type: String,
  })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: Object.values(IdCardStatus),
  })
  @ApiQuery({
    name: 'employeeId',
    required: false,
    type: String,
    format: 'uuid',
  })
  async findAll(
    @CurrentCompanyId() companyId: string,
    @Query() dto: ListIdCardDto,
  ) {
    return this.idCardService.findAll(companyId, dto);
  }

  @Get(':id')
  @CompanyRoles(CompanyUserRole.OWNER, CompanyUserRole.ADMIN)
  @ResponseMessage('ID card retrieved successfully')
  @ApiParam({
    name: 'id',
    type: String,
    format: 'uuid',
  })
  async findOne(
    @CurrentCompanyId() companyId: string,
    @Param('id', new ParseUUIDPipe())
    id: string,
  ) {
    return this.idCardService.findOne(companyId, id);
  }

  @Get(':id/history')
  @CompanyRoles(CompanyUserRole.OWNER, CompanyUserRole.ADMIN)
  @ResponseMessage('ID card history retrieved successfully')
  @ApiParam({
    name: 'id',
    type: String,
    format: 'uuid',
  })
  async findHistory(
    @CurrentCompanyId() companyId: string,
    @Param('id', new ParseUUIDPipe())
    id: string,
  ) {
    return this.idCardService.findHistory(companyId, id);
  }

  @Patch(':id/revoke')
  @CompanyRoles(CompanyUserRole.OWNER, CompanyUserRole.ADMIN)
  @ResponseMessage('ID card revoked successfully')
  @ApiParam({
    name: 'id',
    type: String,
    format: 'uuid',
  })
  @ApiBody({
    type: RevokeIdCardDto,
  })
  async revoke(
    @CurrentCompanyId() companyId: string,
    @CurrentCompanyUserId() companyUserId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: RevokeIdCardDto,
  ) {
    return this.idCardService.revoke(companyId, companyUserId, id, dto);
  }

  @Patch(':id/reissue')
  @CompanyRoles(CompanyUserRole.OWNER, CompanyUserRole.ADMIN)
  @ResponseMessage('ID card reissued successfully')
  @ApiParam({
    name: 'id',
    type: String,
    format: 'uuid',
  })
  async reissue(
    @CurrentCompanyId() companyId: string,
    @CurrentCompanyUserId() companyUserId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.idCardService.reissue(companyId, companyUserId, id);
  }

  @Patch(':id/reactivate')
  @CompanyRoles(CompanyUserRole.OWNER, CompanyUserRole.ADMIN)
  @ResponseMessage('ID card reactivated successfully')
  async reactivate(
    @CurrentCompanyId() companyId: string,
    @CurrentCompanyUserId() companyUserId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.idCardService.reactivate(companyId, companyUserId, id);
  }

  @Get(':id/qr-code')
  @CompanyRoles(CompanyUserRole.OWNER, CompanyUserRole.ADMIN)
  @ResponseMessage('ID card QR code generated successfully')
  @ApiParam({
    name: 'id',
    type: String,
    format: 'uuid',
  })
  async generateQrCode(
    @CurrentCompanyId() companyId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.idCardService.generateQrCode(companyId, id);
  }
}
