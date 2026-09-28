import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength } from 'class-validator';

export class CompanyLoginDto {
  @ApiProperty({})
  @IsEmail()
  email!: string;

  @ApiProperty({})
  @IsString()
  @MinLength(8)
  password!: string;
}
