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
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { CompanyRoles } from '../auth/decorators/company-roles.decorator.js';
import { CurrentCompanyId } from '../auth/decorators/current-company-id.decorator.js';
import { CompanyJwtAuthGuard } from '../auth/guards/company-jwt-auth.guard.js';
import { CompanyRoleGuard } from '../auth/guards/company-role.guard.js';

import {
  CompanyUserRole,
  EmployeeStatus,
} from '../../generated/prisma/client.js';

import { CreateEmployeeDto } from './dto/create-employee.dto.js';
import { ListEmployeeDto } from './dto/list-employee.dto.js';
import { EmployeeService } from './employee.service.js';
import { UpdateEmployeeDto } from './dto/update-employee.dto.js';
import { ResponseMessage } from '../../common/decorators/response-message.decorator.js';

@ApiTags('Employees')
@ApiBearerAuth('access-token')
@Controller('employees')
@UseGuards(CompanyJwtAuthGuard, CompanyRoleGuard)
export class EmployeeController {
  constructor(private readonly employeeService: EmployeeService) {}

  @Post()
  @CompanyRoles(CompanyUserRole.OWNER, CompanyUserRole.ADMIN)
  @ResponseMessage('Employee created successfully')
  async create(
    @CurrentCompanyId() companyId: string,
    @Body() createEmployeeDto: CreateEmployeeDto,
  ) {
    return this.employeeService.create(companyId, createEmployeeDto);
  }

  @Get()
  @CompanyRoles(CompanyUserRole.OWNER, CompanyUserRole.ADMIN)
  async findAll(
    @CurrentCompanyId() companyId: string,
    @Query() query: ListEmployeeDto,
  ) {
    return this.employeeService.findAll(companyId, query);
  }

  @Get(':id')
  @CompanyRoles(CompanyUserRole.OWNER, CompanyUserRole.ADMIN)
  async findOne(
    @CurrentCompanyId() companyId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.employeeService.findOne(companyId, id);
  }

  @Patch(':id')
  @CompanyRoles(CompanyUserRole.OWNER, CompanyUserRole.ADMIN)
  @ResponseMessage('Employee updated successfully')
  async update(
    @CurrentCompanyId() companyId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() updateEmployeeDto: UpdateEmployeeDto,
  ) {
    return this.employeeService.update(companyId, id, updateEmployeeDto);
  }

  @Patch(':id/change-status')
  @CompanyRoles(CompanyUserRole.OWNER, CompanyUserRole.ADMIN)
  @ResponseMessage((data: unknown) => {
    const employee = data as { status: EmployeeStatus };

    return employee.status === EmployeeStatus.ACTIVE
      ? 'Employee activated successfully'
      : 'Employee deactivated successfully';
  })
  async changeStatus(
    @CurrentCompanyId() companyId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.employeeService.changeStatus(companyId, id);
  }
}
