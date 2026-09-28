import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsUUID } from 'class-validator';

import { IdCardStatus } from '../../../generated/prisma/client.js';
import { ListQueryDto } from '../../../common/dto/list-query.dto.js';

export class ListIdCardDto extends ListQueryDto {
  @ApiProperty({
    enum: IdCardStatus,
    required: false,
  })
  @IsOptional()
  @IsEnum(IdCardStatus)
  status?: IdCardStatus;

  @ApiProperty({
    required: false,
  })
  @IsOptional()
  @IsUUID()
  employeeId?: string;
}
