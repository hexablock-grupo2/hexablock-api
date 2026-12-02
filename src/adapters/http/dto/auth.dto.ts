import { ApiProperty } from '@nestjs/swagger';
import { IsString } from 'class-validator';

export class RegisterRequestDto {
  @ApiProperty({ example: 'ana@example.com', description: 'A valid email; stored in lower case.' })
  @IsString()
  email!: string;

  @ApiProperty({
    example: 'ana_01',
    description: '3 to 20 letters, digits, underscores or hyphens.',
  })
  @IsString()
  username!: string;

  @ApiProperty({ example: 'correct-horse-battery', description: '8 to 72 bytes in UTF-8.' })
  @IsString()
  password!: string;
}

export class LoginRequestDto {
  @ApiProperty({ example: 'ana@example.com' })
  @IsString()
  email!: string;

  @ApiProperty({ example: 'correct-horse-battery' })
  @IsString()
  password!: string;
}

export class RefreshRequestDto {
  @ApiProperty({ description: 'The refresh token received at login or at the last refresh.' })
  @IsString()
  refreshToken!: string;
}

export class AuthTokensDto {
  @ApiProperty({ description: 'Short-lived token for the Authorization header.' })
  accessToken!: string;

  @ApiProperty({ description: 'Longer-lived token that only works on POST /auth/refresh.' })
  refreshToken!: string;
}
