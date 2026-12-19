import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiCreatedResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../auth/roles';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { CategoriesService } from './categories.service';

@ApiTags('Categories')
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get() @ApiOperation({ summary: 'List active categories' }) @ApiOkResponse({ schema: { example: { data: [{ id: '0f54a35e-6cc8-4221-b271-6f1f1c208a44', nameEn: 'Cakes', nameDe: 'Kuchen', sortOrder: 1, isActive: true }] } } })
  list() { return this.categories.list(); }

  @Get(':id') @ApiOperation({ summary: 'Get an active category and its public menu products' }) @ApiParam({ name: 'id', example: '0f54a35e-6cc8-4221-b271-6f1f1c208a44' }) @ApiOkResponse({ description: 'Category with publicly available products', schema: { example: { id: '0f54a35e-6cc8-4221-b271-6f1f1c208a44', nameEn: 'Cakes', nameDe: 'Kuchen', sortOrder: 1, isActive: true, products: [{ id: '5a13de9b-3a2e-4fd2-b645-770b2d3a6701', nameEn: 'Chocolate Cake', nameDe: 'Schokoladenkuchen', descriptionEn: 'Rich chocolate cake', descriptionDe: 'Schokoladenkuchen', imageUrl: null, isVegan: false, sortOrder: 1, variants: [{ id: '22a2f421-4b19-4d4d-96e6-bb0de8ddc8bf', size: 'Large', price: 20, sortOrder: 0 }] }] } } }) @ApiNotFoundResponse({ description: 'Category not found or inactive' })
  findOne(@Param('id', ParseUUIDPipe) id: string) { return this.categories.findOne(id); }

  @Post() @UseGuards(JwtAuthGuard, RolesGuard) @Roles(UserRole.ADMIN) @ApiBearerAuth() @ApiOperation({ summary: 'Create a category (ADMIN)' }) @ApiBody({ type: CreateCategoryDto, examples: { cake: { value: { nameEn: 'Cakes', nameDe: 'Kuchen', sortOrder: 1 } } } }) @ApiCreatedResponse({ schema: { example: { id: '0f54a35e-6cc8-4221-b271-6f1f1c208a44', nameEn: 'Cakes', nameDe: 'Kuchen', sortOrder: 1, isActive: true } } }) @ApiResponse({ status: 401, description: 'Bearer token required' }) @ApiResponse({ status: 403, description: 'ADMIN role required' })
  create(@Body() input: CreateCategoryDto) { return this.categories.create(input); }

  @Patch(':id') @UseGuards(JwtAuthGuard, RolesGuard) @Roles(UserRole.ADMIN) @ApiBearerAuth() @ApiOperation({ summary: 'Update category fields (ADMIN)' }) @ApiParam({ name: 'id', example: '0f54a35e-6cc8-4221-b271-6f1f1c208a44' }) @ApiBody({ type: UpdateCategoryDto, examples: { update: { value: { nameEn: 'Celebration Cakes', isActive: true } } } }) @ApiOkResponse({ schema: { example: { id: '0f54a35e-6cc8-4221-b271-6f1f1c208a44', nameEn: 'Celebration Cakes', nameDe: 'Kuchen', sortOrder: 1, isActive: true } } }) @ApiNotFoundResponse() @ApiResponse({ status: 401, description: 'Bearer token required' }) @ApiResponse({ status: 403, description: 'ADMIN role required' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() input: UpdateCategoryDto) { return this.categories.update(id, input); }

  @Delete(':id') @UseGuards(JwtAuthGuard, RolesGuard) @Roles(UserRole.ADMIN) @ApiBearerAuth() @ApiOperation({ summary: 'Delete category and detach its products (ADMIN)' }) @ApiParam({ name: 'id', example: '0f54a35e-6cc8-4221-b271-6f1f1c208a44' }) @ApiOkResponse({ schema: { example: { message: 'Category deleted' } } }) @ApiNotFoundResponse() @ApiResponse({ status: 401, description: 'Bearer token required' }) @ApiResponse({ status: 403, description: 'ADMIN role required' })
  remove(@Param('id', ParseUUIDPipe) id: string) { return this.categories.remove(id); }
}
