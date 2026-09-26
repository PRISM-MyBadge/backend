import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsNotEmpty, IsString, MinLength } from 'class-validator';

export class CreateEmployeeDto {
  @ApiProperty({})
  @IsString()
  @IsNotEmpty()
  employeeId!: string;

  @ApiProperty({})
  @IsString()
  @MinLength(2)
  fullName!: string;

  @ApiProperty({})
  @IsString()
  @IsNotEmpty()
  department!: string;

  @ApiProperty({})
  @IsString()
  @IsNotEmpty()
  designation!: string;

  @ApiProperty({})
  @IsDateString()
  joiningDate!: string;
}
