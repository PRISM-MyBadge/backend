import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';

import { EmployeeStatus } from '../../../generated/prisma/client.js';
import { ListQueryDto } from '../../../common/dto/list-query.dto.js';

export class ListEmployeeDto extends ListQueryDto {
  @ApiProperty({
    enum: EmployeeStatus,
    required: false,
  })
  @IsOptional()
  @IsEnum(EmployeeStatus)
  status?: EmployeeStatus;
}
