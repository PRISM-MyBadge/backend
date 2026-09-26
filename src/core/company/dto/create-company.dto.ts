import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MinLength,
} from 'class-validator';

export class CreateCompanyDto {
  @ApiProperty({})
  @IsString()
  @MinLength(2)
  name!: string;

  @ApiProperty({})
  @IsEmail()
  email!: string;

  @ApiProperty({})
  @IsString()
  @MinLength(7)
  contact!: string;

  @ApiProperty({})
  @IsOptional()
  @IsUrl()
  website?: string;

  @ApiProperty({})
  @IsString()
  @MinLength(3)
  @Matches(/^[a-z0-9-]+$/, {
    message: 'Slug can only contain lowercase letters, numbers, and hyphens',
  })
  slug!: string;

  @ApiProperty({})
  @IsString()
  @MinLength(2)
  ownerName!: string;

  @ApiProperty({})
  @IsEmail()
  ownerEmail!: string;

  @ApiProperty({})
  @IsString()
  @MinLength(8)
  ownerPassword!: string;
}
