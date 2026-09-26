import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class SearchDto {
  @ApiProperty({})
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}
