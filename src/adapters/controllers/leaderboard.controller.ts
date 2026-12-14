import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { IUseCase } from '../../application/use-cases/IUseCase';
import type { GetLeaderboardInput } from '../../application/use-cases/leaderboard/GetLeaderboardUseCase';
import type { SubmitScoreInput } from '../../application/use-cases/leaderboard/SubmitScoreUseCase';
import type { LeaderboardEntry } from '../../domain/entities';
import { UnauthorizedError } from '../../domain/errors';
import type { LeaderboardResult } from '../../domain/leaderboard';
import { ProblemDetailsResponseDto } from '../dto/auth.dto';
import {
  LeaderboardEntryDto,
  LeaderboardQueryDto,
  LeaderboardResponseDto,
  SubmitScoreRequestDto,
} from '../dto/leaderboard.dto';
import {
  JwtAuthGuard,
  type AuthenticatedRequest,
} from '../guards/jwt-auth.guard';
import {
  toLeaderboardEntryDto,
  toLeaderboardResponseDto,
} from '../mappers/leaderboard.mapper';
import { GET_LEADERBOARD_USE_CASE, SUBMIT_SCORE_USE_CASE } from '../tokens';

@ApiTags('Leaderboard')
@Controller()
export class LeaderboardController {
  constructor(
    @Inject(SUBMIT_SCORE_USE_CASE)
    private readonly submitScoreUseCase: IUseCase<
      SubmitScoreInput,
      LeaderboardEntry
    >,
    @Inject(GET_LEADERBOARD_USE_CASE)
    private readonly getLeaderboardUseCase: IUseCase<
      GetLeaderboardInput,
      LeaderboardResult
    >,
  ) {}

  @Post('scores')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('bearerAuth')
  @ApiOperation({
    summary:
      'Submit a score for the authenticated player (gameId, optional levelId)',
  })
  @ApiCreatedResponse({
    description: 'Score recorded',
    type: LeaderboardEntryDto,
  })
  @ApiBadRequestResponse({
    description: 'Validation error (RFC 7807 application/problem+json)',
    type: ProblemDetailsResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid JWT (RFC 7807 application/problem+json)',
    type: ProblemDetailsResponseDto,
  })
  async submitScore(
    @Req() request: AuthenticatedRequest,
    @Body() body: SubmitScoreRequestDto,
  ): Promise<LeaderboardEntryDto> {
    const authUser = request.authUser;
    if (!authUser) {
      throw new UnauthorizedError('Authentication is required');
    }
    const entry = await this.submitScoreUseCase.execute({
      actorRole: authUser.role,
      userId: authUser.userId,
      gameId: body.gameId,
      ...(body.levelId !== undefined ? { levelId: body.levelId } : {}),
      score: body.score,
    });
    return toLeaderboardEntryDto(entry);
  }

  @Get('leaderboard')
  @ApiOperation({
    summary:
      'Top scores of one ranking (gameId mandatory, optional levelId), score DESC then oldest first',
  })
  @ApiOkResponse({
    description: 'Ranked leaderboard entries',
    type: LeaderboardResponseDto,
  })
  @ApiBadRequestResponse({
    description:
      'Missing or invalid gameId, levelId or limit (RFC 7807 application/problem+json)',
    type: ProblemDetailsResponseDto,
  })
  async getLeaderboard(
    @Query() query: LeaderboardQueryDto,
  ): Promise<LeaderboardResponseDto> {
    const result = await this.getLeaderboardUseCase.execute({
      gameId: query.gameId,
      ...(query.levelId !== undefined ? { levelId: query.levelId } : {}),
      ...(query.limit !== undefined ? { limit: query.limit } : {}),
    });
    return toLeaderboardResponseDto(result);
  }
}
