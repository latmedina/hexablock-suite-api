import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { IUseCase } from '../../application/use-cases/IUseCase';
import type { GetLevelInput } from '../../application/use-cases/levels/GetLevelUseCase';
import type {
  ListLevelsInput,
  ListLevelsOutput,
} from '../../application/use-cases/levels/ListLevelsUseCase';
import type { UpsertLevelInput } from '../../application/use-cases/levels/UpsertLevelUseCase';
import type { LevelDefinition } from '../../domain/entities';
import { UnauthorizedError } from '../../domain/errors';
import { ProblemDetailsResponseDto } from '../dto/auth.dto';
import {
  LevelDefinitionResponseDto,
  LevelListResponseDto,
  ListLevelsQueryDto,
  UpsertLevelRequestDto,
} from '../dto/levels.dto';
import {
  AdminRoleGuard,
  JwtAuthGuard,
  type AuthenticatedRequest,
} from '../guards/jwt-auth.guard';
import { toLevelDefinitionDto, toLevelListDto } from '../mappers/levels.mapper';
import {
  GET_LEVEL_USE_CASE,
  LIST_LEVELS_USE_CASE,
  UPSERT_LEVEL_USE_CASE,
} from '../tokens';

@ApiTags('Levels')
@Controller('levels')
export class LevelsController {
  constructor(
    @Inject(LIST_LEVELS_USE_CASE)
    private readonly listLevelsUseCase: IUseCase<
      ListLevelsInput,
      ListLevelsOutput
    >,
    @Inject(GET_LEVEL_USE_CASE)
    private readonly getLevelUseCase: IUseCase<GetLevelInput, LevelDefinition>,
    @Inject(UPSERT_LEVEL_USE_CASE)
    private readonly upsertLevelUseCase: IUseCase<
      UpsertLevelInput,
      LevelDefinition
    >,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'List level definitions for a gameId ordered by level order',
  })
  @ApiOkResponse({
    description: 'Ordered generic LevelDefinition list',
    type: LevelListResponseDto,
  })
  @ApiBadRequestResponse({
    description:
      'Missing or invalid gameId (RFC 7807 application/problem+json)',
    type: ProblemDetailsResponseDto,
  })
  async listLevelsByQuery(
    @Query() query: ListLevelsQueryDto,
  ): Promise<LevelListResponseDto> {
    const result = await this.listLevelsUseCase.execute({
      gameId: query.gameId,
    });
    return toLevelListDto(result.gameId, result.levels);
  }

  @Get(':gameId')
  @ApiOperation({
    summary: 'List level definitions for a gameId path parameter',
  })
  @ApiParam({ name: 'gameId', example: 'hexa-sort' })
  @ApiOkResponse({
    description: 'Ordered generic LevelDefinition list',
    type: LevelListResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Invalid gameId (RFC 7807 application/problem+json)',
    type: ProblemDetailsResponseDto,
  })
  async listLevelsByPath(
    @Param('gameId') gameId: string,
  ): Promise<LevelListResponseDto> {
    const result = await this.listLevelsUseCase.execute({ gameId });
    return toLevelListDto(result.gameId, result.levels);
  }

  @Get(':gameId/:levelId')
  @ApiOperation({
    summary: 'Get one generic LevelDefinition by gameId and levelId',
  })
  @ApiParam({ name: 'gameId', example: 'hexa-sort' })
  @ApiParam({ name: 'levelId', example: 'sort-01' })
  @ApiOkResponse({
    description: 'Matching LevelDefinition',
    type: LevelDefinitionResponseDto,
  })
  @ApiBadRequestResponse({
    description:
      'Invalid gameId or levelId (RFC 7807 application/problem+json)',
    type: ProblemDetailsResponseDto,
  })
  @ApiNotFoundResponse({
    description: 'Level not found (RFC 7807 application/problem+json)',
    type: ProblemDetailsResponseDto,
  })
  async getLevel(
    @Param('gameId') gameId: string,
    @Param('levelId') levelId: string,
  ): Promise<LevelDefinitionResponseDto> {
    const level = await this.getLevelUseCase.execute({ gameId, levelId });
    return toLevelDefinitionDto(level);
  }

  @Put(':gameId/:levelId')
  @UseGuards(JwtAuthGuard, AdminRoleGuard)
  @ApiBearerAuth('bearerAuth')
  @ApiOperation({
    summary:
      'Create or update a level definition (admin only; validates spec per gameId)',
  })
  @ApiParam({ name: 'gameId', example: 'hexa-sort' })
  @ApiParam({ name: 'levelId', example: 'sort-01' })
  @ApiOkResponse({
    description: 'Level created or updated',
    type: LevelDefinitionResponseDto,
  })
  @ApiBadRequestResponse({
    description:
      'Invalid header or mismatched gameId spec (RFC 7807 application/problem+json)',
    type: ProblemDetailsResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid JWT (RFC 7807 application/problem+json)',
    type: ProblemDetailsResponseDto,
  })
  @ApiForbiddenResponse({
    description: 'Admin role required (RFC 7807 application/problem+json)',
    type: ProblemDetailsResponseDto,
  })
  async upsertLevel(
    @Req() request: AuthenticatedRequest,
    @Param('gameId') gameId: string,
    @Param('levelId') levelId: string,
    @Body() body: UpsertLevelRequestDto,
  ): Promise<LevelDefinitionResponseDto> {
    const actorRole = request.authUser?.role;
    if (!actorRole) {
      throw new UnauthorizedError('Authentication is required');
    }
    const saved = await this.upsertLevelUseCase.execute({
      actorRole,
      gameId,
      levelId,
      order: body.order,
      version: body.version,
      spec: body.spec,
    });
    return toLevelDefinitionDto(saved);
  }
}
