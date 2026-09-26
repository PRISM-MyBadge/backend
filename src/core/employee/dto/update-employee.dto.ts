import { ApiProperty } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

export class UpdateEmployeeDto {
  @ApiProperty({})
  @IsOptional()
  @IsString()
  @MinLength(2)
  fullName?: string;

  @ApiProperty({})
  @IsOptional()
  @IsString()
  department?: string;

  @ApiProperty({})
  @IsOptional()
  @IsString()
  designation?: string;

  @ApiProperty({})
  @IsOptional()
  @IsDateString()
  joiningDate?: string;
}
