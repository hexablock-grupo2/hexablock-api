import { Body, Controller, HttpCode, Inject, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ErrorCodes } from '../../application/errors/error-codes';
import { Login } from '../../application/messages/auth/login';
import { RefreshTokens } from '../../application/messages/auth/refresh-tokens';
import { RegisterUser } from '../../application/messages/auth/register-user';
import { ICommandService } from '../../application/ports/driving/command-service';
import { AuthTokens } from '../../domain/users/auth-tokens';
import { unwrap } from './app-error.exception';
import {
  AuthTokensDto,
  LoginRequestDto,
  RefreshRequestDto,
  RegisterRequestDto,
} from './dto/auth.dto';
import { USE_CASE_TOKENS } from './injection-tokens';
import { toTokensDto } from './mappers/http-mappers';
import { ApiErrors } from './swagger/api-errors.decorator';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    @Inject(USE_CASE_TOKENS.register) private readonly registerUser: ICommandService<RegisterUser>,
    @Inject(USE_CASE_TOKENS.login) private readonly loginUser: ICommandService<Login, AuthTokens>,
    @Inject(USE_CASE_TOKENS.refresh)
    private readonly refreshTokens: ICommandService<RefreshTokens, AuthTokens>,
  ) {}

  @Post('register')
  @ApiOperation({ summary: 'Create a player account' })
  @ApiCreatedResponse({ description: 'The account was created. The body is empty.' })
  @ApiErrors(ErrorCodes.validationFailed, ErrorCodes.emailTaken, ErrorCodes.usernameTaken)
  async register(@Body() body: RegisterRequestDto): Promise<void> {
    unwrap(
      await this.registerUser.execute({
        email: body.email,
        username: body.username,
        password: body.password,
      }),
    );
  }

  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Log in with email and password' })
  @ApiOkResponse({ type: AuthTokensDto })
  @ApiErrors(ErrorCodes.validationFailed, ErrorCodes.invalidCredentials)
  async login(@Body() body: LoginRequestDto): Promise<AuthTokensDto> {
    const tokens = unwrap(
      await this.loginUser.execute({ email: body.email, password: body.password }),
    );
    return toTokensDto(tokens);
  }

  @Post('refresh')
  @HttpCode(200)
  @ApiOperation({ summary: 'Trade a refresh token for a new token pair' })
  @ApiOkResponse({ type: AuthTokensDto })
  @ApiErrors(ErrorCodes.validationFailed, ErrorCodes.unauthenticated)
  async refresh(@Body() body: RefreshRequestDto): Promise<AuthTokensDto> {
    const tokens = unwrap(await this.refreshTokens.execute({ refreshToken: body.refreshToken }));
    return toTokensDto(tokens);
  }
}
