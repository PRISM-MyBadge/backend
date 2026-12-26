import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsOptional } from 'class-validator';
import { Transform } from 'class-transformer';
import { CompanyUserRole } from '../../../generated/prisma/client.js';
import { ListQueryDto } from '../../../common/dto/list-query.dto.js';

export class ListCompanyUserDto extends ListQueryDto {
  @ApiProperty({ enum: CompanyUserRole, required: false })
  @IsOptional()
  @IsEnum(CompanyUserRole)
  role?: CompanyUserRole;

  @ApiProperty({ type: Boolean, required: false })
  @IsOptional()
  @Transform(({ value }) => value === 'true')
  @IsBoolean()
  isActive?: boolean;
}
