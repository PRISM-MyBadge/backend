import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { CompanyUserRole } from '../../../generated/prisma/client.js';

export class UpdateCompanyUserDto {
  @ApiPropertyOptional({ minLength: 2, maxLength: 100 })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({ enum: [CompanyUserRole.ADMIN] })
  @IsOptional()
  @IsEnum(CompanyUserRole)
  role?: CompanyUserRole;
}
