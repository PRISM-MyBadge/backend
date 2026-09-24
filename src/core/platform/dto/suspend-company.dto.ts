import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class SuspendCompanyDto {
  @ApiPropertyOptional({
    description: 'Reason for suspending the company',
    example: 'Suspended pending compliance review',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
