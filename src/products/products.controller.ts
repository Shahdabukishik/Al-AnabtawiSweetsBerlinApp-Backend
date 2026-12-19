import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiCreatedResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiParam, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../auth/auth.types';
import { OptionalJwtAuthGuard } from '../auth/optional-jwt-auth.guard';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../auth/roles';
import { CreateProductDto } from './dto/create-product.dto';
import { QueryProductsDto, PRODUCT_SORTS } from './dto/query-products.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { UpdateProductVisibilityDto } from './dto/update-product-visibility.dto';
import { ProductsService } from './products.service';
import {
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';

import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';

import {
  ApiConsumes,
} from '@nestjs/swagger';

@ApiTags('Products') @Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) { }
  private isAdmin(req: AuthenticatedRequest) { return req.user?.role === UserRole.ADMIN; }

  @Get('featured') @ApiOperation({ summary: 'List featured public products' }) @ApiOkResponse({ description: 'Featured products ordered by sort order' })
  featured() { return this.products.featured(); }

  @Get() @UseGuards(OptionalJwtAuthGuard) @ApiBearerAuth() @ApiOperation({ summary: 'List products with search, filters, sorting, and pagination (optional bearer token exposes ADMIN catalog)' })
  @ApiQuery({ name: 'categoryId', required: false, example: '0f54a35e-6cc8-4221-b271-6f1f1c208a44' }) @ApiQuery({ name: 'search', required: false, example: 'chocolate' }) @ApiQuery({ name: 'isVegan', required: false, type: Boolean, example: true }) @ApiQuery({ name: 'sortBy', required: false, enum: PRODUCT_SORTS, example: 'price_asc' }) @ApiQuery({ name: 'page', required: false, type: Number, example: 1 }) @ApiQuery({ name: 'limit', required: false, type: Number, example: 20 })
  @ApiOkResponse({ description: 'Product page including total, page, limit, and totalPages', schema: { example: { data: [{ id: '5a13de9b-3a2e-4fd2-b645-770b2d3a6701', nameEn: 'Chocolate Cake', nameDe: 'Schokoladenkuchen', descriptionEn: 'Rich chocolate cake', descriptionDe: 'Schokoladenkuchen', categoryId: '0f54a35e-6cc8-4221-b271-6f1f1c208a44', category: { id: '0f54a35e-6cc8-4221-b271-6f1f1c208a44', nameEn: 'Cakes', nameDe: 'Kuchen' }, imageUrl: null, isVegan: false, sortOrder: 1, variants: [{ id: '22a2f421-4b19-4d4d-96e6-bb0de8ddc8bf', size: 'Large', price: 20, sortOrder: 0 }] }], meta: { total: 1, page: 1, limit: 20, totalPages: 1 } } } })
  list(@Query() query: QueryProductsDto, @Req() req: AuthenticatedRequest) { return this.products.list(query, this.isAdmin(req)); }

  @Get(':id') @UseGuards(OptionalJwtAuthGuard) @ApiBearerAuth() @ApiOperation({ summary: 'Get product details (optional bearer token exposes ADMIN products)' }) @ApiParam({ name: 'id', example: '5a13de9b-3a2e-4fd2-b645-770b2d3a6701' }) @ApiOkResponse({ description: 'Product with category and variants', schema: { example: { id: '5a13de9b-3a2e-4fd2-b645-770b2d3a6701', nameEn: 'Chocolate Cake', nameDe: 'Schokoladenkuchen', descriptionEn: 'Rich chocolate cake', descriptionDe: 'Schokoladenkuchen', categoryId: '0f54a35e-6cc8-4221-b271-6f1f1c208a44', category: { id: '0f54a35e-6cc8-4221-b271-6f1f1c208a44', nameEn: 'Cakes', nameDe: 'Kuchen' }, imageUrl: null, isVegan: false, sortOrder: 1, variants: [{ id: '22a2f421-4b19-4d4d-96e6-bb0de8ddc8bf', size: 'Large', price: 20, sortOrder: 0 }] } } }) @ApiNotFoundResponse({ description: 'Product not found or not publicly visible' })
  findOne(@Param('id', ParseUUIDPipe) id: string, @Req() req: AuthenticatedRequest) { return this.products.findOne(id, this.isAdmin(req)); }


  @Patch(':id/visibility') @UseGuards(JwtAuthGuard, RolesGuard) @Roles(UserRole.ADMIN) @ApiBearerAuth() @ApiOperation({ summary: 'Update visibility settings only (ADMIN)' }) @ApiParam({ name: 'id', example: '5a13de9b-3a2e-4fd2-b645-770b2d3a6701' }) @ApiBody({ type: UpdateProductVisibilityDto, examples: { hide: { value: { visibility: 'HIDDEN', showOnHome: false, showOnMenu: false } } } }) @ApiOkResponse({ schema: { example: { id: '5a13de9b-3a2e-4fd2-b645-770b2d3a6701', visibility: 'HIDDEN', showOnHome: false, showOnMenu: false } } }) @ApiNotFoundResponse() @ApiResponse({ status: 401, description: 'Bearer token required' }) @ApiResponse({ status: 403, description: 'ADMIN role required' })
  updateVisibility(@Param('id', ParseUUIDPipe) id: string, @Body() input: UpdateProductVisibilityDto) { return this.products.updateVisibility(id, input); }


  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @UseInterceptors(
    FileInterceptor('image', {
      storage: memoryStorage(),
      limits: {
        files: 1,
        fileSize: 5 * 1024 * 1024,
      },
    }),
  )
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Create product with image upload (ADMIN)' })
  @ApiBody({
    schema: {
      type: 'object',
      required: [
        'nameEn',
        'nameDe',
        'variants',
      ],
      properties: {
        nameEn: { type: 'string' },
        nameDe: { type: 'string' },
        descriptionEn: { type: 'string' },
        descriptionDe: { type: 'string' },
        categoryId: { type: 'string', format: 'uuid' },
        isVegan: { type: 'boolean' },
        image: { type: 'string', format: 'binary' },
        showOnHome: { type: 'boolean' },
        showOnMenu: { type: 'boolean' },
        visibility: {
          type: 'string',
          enum: ['VISIBLE', 'HIDDEN'],
        },
        sortOrder: { type: 'number' },
        variants: {
          type: 'string',
          example: '[{"size":"Small","price":10},{"size":"Large","price":20}]',
          description: 'JSON string containing product variants',
        },
      },
    },
  })
  @ApiCreatedResponse({ description: 'Created product with its public image URL', schema: { example: { id: '5a13de9b-3a2e-4fd2-b645-770b2d3a6701', nameEn: 'Chocolate Cake', nameDe: 'Schokoladenkuchen', imageUrl: 'https://project.supabase.co/storage/v1/object/public/product-images/products/7f8d51d9-5f4d-478e-b2ae-f29877b92af7.webp', isVegan: false, visibility: 'VISIBLE', showOnHome: false, showOnMenu: true, sortOrder: 0, variants: [{ id: '22a2f421-4b19-4d4d-96e6-bb0de8ddc8bf', size: 'Small', price: 10, sortOrder: 0 }] } } })
  create(
    @Body() input: CreateProductDto,
    @UploadedFile() image?: Express.Multer.File,
  ) {
    return this.products.create(input, image);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @UseInterceptors(
    FileInterceptor('image', {
      storage: memoryStorage(),
      limits: {
        files: 1,
        fileSize: 5 * 1024 * 1024,
      },
    }),
  )
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Update product with optional image replacement (ADMIN)' })
  @ApiParam({
    name: 'id',
    example: '5a13de9b-3a2e-4fd2-b645-770b2d3a6701',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        nameEn: { type: 'string' },
        nameDe: { type: 'string' },
        descriptionEn: { type: 'string' },
        descriptionDe: { type: 'string' },
        categoryId: { type: 'string', format: 'uuid' },
        isVegan: { type: 'boolean' },
        image: { type: 'string', format: 'binary' },
        showOnHome: { type: 'boolean' },
        showOnMenu: { type: 'boolean' },
        visibility: {
          type: 'string',
          enum: ['VISIBLE', 'HIDDEN'],
        },
        sortOrder: { type: 'number' },
        variants: {
          type: 'string',
          example: '[{"size":"Small","price":10},{"size":"Large","price":20}]',
          description: 'JSON string containing product variants',
        },
      },
    },
  })
  @ApiOkResponse({ description: 'Updated product; the image URL changes only when an image file is uploaded', schema: { example: { id: '5a13de9b-3a2e-4fd2-b645-770b2d3a6701', nameEn: 'Chocolate Cake', nameDe: 'Schokoladenkuchen', imageUrl: 'https://project.supabase.co/storage/v1/object/public/product-images/products/7f8d51d9-5f4d-478e-b2ae-f29877b92af7.webp', isVegan: false, visibility: 'VISIBLE', showOnHome: false, showOnMenu: true, sortOrder: 0, variants: [{ id: '22a2f421-4b19-4d4d-96e6-bb0de8ddc8bf', size: 'Small', price: 10, sortOrder: 0 }] } } })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdateProductDto,
    @UploadedFile() image?: Express.Multer.File,
  ) {
    return this.products.update(id, input, image);
  }


  @Delete(':id') @UseGuards(JwtAuthGuard, RolesGuard) @Roles(UserRole.ADMIN) @ApiBearerAuth() @ApiOperation({ summary: 'Delete or archive a product while preserving order history (ADMIN)' }) @ApiParam({ name: 'id', example: '5a13de9b-3a2e-4fd2-b645-770b2d3a6701' }) @ApiOkResponse({ schema: { examples: { deleted: { value: { message: 'Product deleted' } }, archived: { value: { message: 'Product archived to preserve order history' } } } } }) @ApiNotFoundResponse() @ApiResponse({ status: 401, description: 'Bearer token required' }) @ApiResponse({ status: 403, description: 'ADMIN role required' })
  remove(@Param('id', ParseUUIDPipe) id: string) { return this.products.remove(id); }
}
