import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class CreateIdCardDto {
  @ApiProperty({})
  @IsUUID()
  employeeId!: string;
}
