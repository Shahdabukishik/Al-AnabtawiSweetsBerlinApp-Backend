import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min, ValidateIf } from 'class-validator';
import { Type } from 'class-transformer';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthenticatedIdentity } from '../auth/auth.types';
import type { AuthenticatedRequest } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../auth/roles';
import { ReviewsService } from './reviews.service';
class ReviewDto {
  @Type(() => Number) @IsInt() @Min(1) @Max(5) rating!: number;
  @ValidateIf((_, v) => v !== undefined && v !== null) @IsString() @MaxLength(2000) comment?: string | null;
}
class ReviewQueryDto { @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1; @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20; }
@ApiTags('Reviews')
@Controller()
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}
  @Post('orders/:orderId/review') @UseGuards(JwtAuthGuard, RolesGuard) @Roles(UserRole.CUSTOMER) @ApiBearerAuth()
  create(@CurrentUser() user: AuthenticatedIdentity, @Param('orderId', ParseUUIDPipe) orderId: string, @Body() dto: ReviewDto) { return this.reviews.create(user.id, orderId, dto); }
  @Get('reviews/stats') stats() { return this.reviews.stats(); }
  @Get('reviews') list(@Query() query: ReviewQueryDto) { return this.reviews.list(query.page, query.limit); }
  @Get('reviews/:id') get(@Param('id', ParseUUIDPipe) id: string) { return this.reviews.get(id); }
  @Patch('reviews/:id') @UseGuards(JwtAuthGuard, RolesGuard) @Roles(UserRole.CUSTOMER) @ApiBearerAuth()
  update(@CurrentUser() user: AuthenticatedIdentity, @Param('id', ParseUUIDPipe) id: string, @Body() dto: Partial<ReviewDto>) { return this.reviews.update(user.id, id, dto); }
  @Delete('reviews/:id') @UseGuards(JwtAuthGuard, RolesGuard) @Roles(UserRole.CUSTOMER, UserRole.ADMIN) @ApiBearerAuth()
  remove(@CurrentUser() user: AuthenticatedIdentity, @Param('id', ParseUUIDPipe) id: string, @Req() req: AuthenticatedRequest) { return this.reviews.remove(user.id, id, { role: req.user?.role }); }
}
