import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { IUseCase } from '../../application/use-cases/IUseCase';
import type { LoginUserInput } from '../../application/use-cases/auth/LoginUserUseCase';
import type {
  AuthOutput,
  RegisterUserInput,
} from '../../application/use-cases/auth/RegisterUserUseCase';
import {
  AuthResponseDto,
  LoginRequestDto,
  ProblemDetailsResponseDto,
  RegisterRequestDto,
} from '../dto/auth.dto';
import { toAuthResponseDto } from '../mappers/auth.mapper';
import { LOGIN_USER_USE_CASE, REGISTER_USER_USE_CASE } from '../tokens';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    @Inject(REGISTER_USER_USE_CASE)
    private readonly registerUser: IUseCase<RegisterUserInput, AuthOutput>,
    @Inject(LOGIN_USER_USE_CASE)
    private readonly loginUser: IUseCase<LoginUserInput, AuthOutput>,
  ) {}

  @Post('register')
  @ApiOperation({ summary: 'Register a new player account and issue a JWT' })
  @ApiCreatedResponse({
    description: 'Account created and JWT issued',
    type: AuthResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Validation error (RFC 7807 application/problem+json)',
    type: ProblemDetailsResponseDto,
  })
  @ApiConflictResponse({
    description: 'Email already registered (RFC 7807 application/problem+json)',
    type: ProblemDetailsResponseDto,
  })
  async register(@Body() body: RegisterRequestDto): Promise<AuthResponseDto> {
    const result = await this.registerUser.execute({
      email: body.email,
      password: body.password,
      ...(body.username !== undefined ? { username: body.username } : {}),
    });
    return toAuthResponseDto(result);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Authenticate an existing account and issue a JWT' })
  @ApiOkResponse({
    description: 'Authenticated successfully',
    type: AuthResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Validation error (RFC 7807 application/problem+json)',
    type: ProblemDetailsResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Invalid credentials (RFC 7807 application/problem+json)',
    type: ProblemDetailsResponseDto,
  })
  async login(@Body() body: LoginRequestDto): Promise<AuthResponseDto> {
    const result = await this.loginUser.execute({
      email: body.email,
      password: body.password,
    });
    return toAuthResponseDto(result);
  }
}
