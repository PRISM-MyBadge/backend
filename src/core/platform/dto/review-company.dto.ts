import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

import { CompanyStatus } from '../../../generated/prisma/client.js';

export class ReviewCompanyDto {
  @ApiProperty({})
  @IsEnum(CompanyStatus)
  status!: CompanyStatus;

  @ApiProperty({})
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
