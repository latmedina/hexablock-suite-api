import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { IUseCase } from '../../application/use-cases/IUseCase';
import type { GetProgressInput } from '../../application/use-cases/progress/GetProgressUseCase';
import type { SyncProgressInput } from '../../application/use-cases/progress/SyncProgressUseCase';
import type { Progress } from '../../domain/entities';
import { UnauthorizedError } from '../../domain/errors';
import { ProblemDetailsResponseDto } from '../dto/auth.dto';
import {
  ProgressResponseDto,
  SyncProgressRequestDto,
} from '../dto/progress.dto';
import {
  JwtAuthGuard,
  type AuthenticatedRequest,
} from '../guards/jwt-auth.guard';
import { toProgressResponseDto } from '../mappers/progress.mapper';
import { GET_PROGRESS_USE_CASE, SYNC_PROGRESS_USE_CASE } from '../tokens';

@ApiTags('Progress')
@ApiBearerAuth('bearerAuth')
@UseGuards(JwtAuthGuard)
@Controller('progress')
export class ProgressController {
  constructor(
    @Inject(GET_PROGRESS_USE_CASE)
    private readonly getProgressUseCase: IUseCase<GetProgressInput, Progress>,
    @Inject(SYNC_PROGRESS_USE_CASE)
    private readonly syncProgressUseCase: IUseCase<SyncProgressInput, Progress>,
  ) {}

  @Get(':gameId')
  @ApiOperation({
    summary: 'Get authenticated player progress for one gameId',
  })
  @ApiParam({ name: 'gameId', example: 'hexa-sort' })
  @ApiOkResponse({
    description: 'Player progress for the requested gameId',
    type: ProgressResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Invalid gameId (RFC 7807 application/problem+json)',
    type: ProblemDetailsResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid JWT (RFC 7807 application/problem+json)',
    type: ProblemDetailsResponseDto,
  })
  @ApiNotFoundResponse({
    description: 'Progress not found (RFC 7807 application/problem+json)',
    type: ProblemDetailsResponseDto,
  })
  async getProgress(
    @Req() request: AuthenticatedRequest,
    @Param('gameId') gameId: string,
  ): Promise<ProgressResponseDto> {
    const authUser = request.authUser;
    if (!authUser) {
      throw new UnauthorizedError('Authentication is required');
    }
    const progress = await this.getProgressUseCase.execute({
      actorRole: authUser.role,
      userId: authUser.userId,
      gameId,
    });
    return toProgressResponseDto(progress);
  }

  @Put(':gameId')
  @ApiOperation({
    summary:
      'Idempotently sync authenticated player progress for one gameId keeping maximum marks',
  })
  @ApiParam({ name: 'gameId', example: 'hexa-sort' })
  @ApiOkResponse({
    description: 'Reconciled progress saved on the server',
    type: ProgressResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Validation error (RFC 7807 application/problem+json)',
    type: ProblemDetailsResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid JWT (RFC 7807 application/problem+json)',
    type: ProblemDetailsResponseDto,
  })
  async syncProgress(
    @Req() request: AuthenticatedRequest,
    @Param('gameId') gameId: string,
    @Body() body: SyncProgressRequestDto,
  ): Promise<ProgressResponseDto> {
    const authUser = request.authUser;
    if (!authUser) {
      throw new UnauthorizedError('Authentication is required');
    }
    const progress = await this.syncProgressUseCase.execute({
      actorRole: authUser.role,
      userId: authUser.userId,
      gameId,
      highScore: body.highScore,
      levels: body.levels,
    });
    return toProgressResponseDto(progress);
  }
}
