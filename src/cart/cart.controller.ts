import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthenticatedIdentity } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AddCartItemDto } from './dto/add-cart-item.dto';
import { MergeCartDto } from './dto/merge-cart.dto';
import { UpdateCartItemDto } from './dto/update-cart-item.dto';
import { CustomPlateDto } from './dto/custom-plate.dto';
import { CartService } from './cart.service';

@ApiTags('Cart')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('cart')
export class CartController {
  constructor(private readonly cart: CartService) {}

  @Get()
  @ApiOperation({ summary: 'Get the authenticated user cart with current prices' })
  @ApiResponse({ status: 200, schema: { example: { items: [], totalItems: 0, totalPrice: 0 } } })
  get(@CurrentUser() user: AuthenticatedIdentity) { return this.cart.get(user.id); }

  @Post('items')
  @ApiOperation({ summary: 'Add a product variant to the cart' })
  @ApiResponse({ status: 201, description: 'Cart item added' })
  add(@CurrentUser() user: AuthenticatedIdentity, @Body() input: AddCartItemDto) { return this.cart.add(user.id, input); }

  @Post('custom-plates')
  @ApiOperation({ summary: 'Add a custom sweet plate to the cart' })
  addCustomPlate(@CurrentUser() user: AuthenticatedIdentity, @Body() input: CustomPlateDto) { return this.cart.addCustomPlate(user.id, input); }

  @Patch('custom-plates/:itemId')
  @ApiOperation({ summary: 'Replace a custom sweet plate configuration' })
  updateCustomPlate(@CurrentUser() user: AuthenticatedIdentity, @Param('itemId') itemId: string, @Body() input: CustomPlateDto) { return this.cart.updateCustomPlate(user.id, itemId, input); }

  @Delete('custom-plates/:itemId')
  @HttpCode(200)
  @ApiOperation({ summary: 'Delete a custom sweet plate' })
  deleteCustomPlate(@CurrentUser() user: AuthenticatedIdentity, @Param('itemId') itemId: string) { return this.cart.deleteCustomPlate(user.id, itemId); }

  @Patch('items/:itemId')
  @ApiOperation({ summary: 'Set a cart item quantity' })
  @ApiResponse({ status: 200, description: 'Cart updated' })
  update(@CurrentUser() user: AuthenticatedIdentity, @Param('itemId') itemId: string, @Body() input: UpdateCartItemDto) { return this.cart.update(user.id, itemId, input.quantity); }

  @Delete('items/:itemId')
  @HttpCode(200)
  @ApiOperation({ summary: 'Remove an item from the cart' })
  @ApiResponse({ status: 200, schema: { example: { message: 'Cart item deleted' } } })
  removeItem(@CurrentUser() user: AuthenticatedIdentity, @Param('itemId') itemId: string) { return this.cart.removeItem(user.id, itemId); }

  @Delete()
  @HttpCode(200)
  @ApiOperation({ summary: 'Remove all items from the cart' })
  @ApiResponse({ status: 200, schema: { example: { message: 'Cart cleared' } } })
  clear(@CurrentUser() user: AuthenticatedIdentity) { return this.cart.clear(user.id); }

  @Post('merge')
  @HttpCode(200)
  @ApiOperation({ summary: 'Merge frontend guest cart items into the authenticated user cart' })
  @ApiResponse({ status: 200, schema: { example: { cart: { items: [], totalItems: 0, totalPrice: 0 }, rejectedItems: [] } } })
  merge(@CurrentUser() user: AuthenticatedIdentity, @Body() input: MergeCartDto) { return this.cart.merge(user.id, input.items); }
}
