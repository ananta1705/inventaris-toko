import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class DraftProductDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(5)
  @MaxLength(1000)
  text: string;
}
