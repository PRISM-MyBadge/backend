import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';

export class ChangeCompanyUserStatusDto {
  @ApiProperty({ type: Boolean })
  @IsBoolean()
  isActive!: boolean;
}
