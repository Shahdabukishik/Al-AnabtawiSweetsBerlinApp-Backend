import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthenticatedIdentity } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../auth/roles';
import { CreateAddressDto } from './dto/create-address.dto';
import { UpdateAddressDto } from './dto/update-address.dto';
import { AddressesService } from './addresses.service';

@ApiTags('Addresses')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.CUSTOMER)
@Controller('addresses')
export class AddressesController {
  constructor(private readonly addresses: AddressesService) {}

  @Get()
  @ApiOperation({
    summary: 'List the authenticated customer’s saved addresses',
  })
  @ApiOkResponse({
    schema: {
      example: {
        data: [
          {
            id: '0f54a35e-6cc8-4221-b271-6f1f1c208a44',
            label: 'Home',
            addressLine: 'Alexanderplatz 10, Apartment 3',
            city: 'Berlin',
            additionalDetails: 'Ring the bell twice',
            isDefault: true,
            createdAt: '2026-12-19T10:00:00Z',
            updatedAt: '2026-12-19T10:00:00Z',
          },
        ],
      },
    },
  })
  list(@CurrentUser() user: AuthenticatedIdentity) {
    return this.addresses.list(user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one saved address owned by the customer' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse()
  @ApiNotFoundResponse({ description: 'Address not found' })
  findOne(
    @CurrentUser() user: AuthenticatedIdentity,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.addresses.findOne(user.id, id);
  }

  @Post()
  @ApiOperation({ summary: 'Save a delivery address' })
  @ApiBody({
    type: CreateAddressDto,
    examples: {
      home: {
        value: {
          label: 'Home',
          addressLine: 'Alexanderplatz 10, Apartment 3',
          city: 'Berlin',
          additionalDetails: 'Ring the bell twice',
          isDefault: true,
        },
      },
    },
  })
  @ApiCreatedResponse()
  @ApiResponse({ status: 401, description: 'Customer authentication required' })
  create(
    @CurrentUser() user: AuthenticatedIdentity,
    @Body() input: CreateAddressDto,
  ) {
    return this.addresses.create(user.id, input);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a saved address' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiBody({ type: UpdateAddressDto })
  @ApiOkResponse()
  @ApiNotFoundResponse({ description: 'Address not found' })
  update(
    @CurrentUser() user: AuthenticatedIdentity,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: UpdateAddressDto,
  ) {
    return this.addresses.update(user.id, id, input);
  }

  @Delete(':id')
  @HttpCode(200)
  @ApiOperation({ summary: 'Delete a saved address' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({
    schema: { example: { message: 'Address deleted successfully' } },
  })
  @ApiNotFoundResponse({ description: 'Address not found' })
  remove(
    @CurrentUser() user: AuthenticatedIdentity,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.addresses.remove(user.id, id);
  }
}
