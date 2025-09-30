import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  BadRequestException,
} from '@nestjs/common';
import { UserService } from './user.service';
import { User } from '../entities/user.entity';
import { TenantConnection } from '../database/decorators/connection.decorator';
import { Connection } from 'mongoose';

@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Post()
  async createUser(
    @Body() userData: Partial<User>,
    @TenantConnection() connection: Connection
  ) {
    // Validate required fields
    if (!userData.email || !userData.firstName || !userData.lastName) {
      throw new BadRequestException(
        'Email, firstName, and lastName are required fields'
      );
    }

    return await this.userService.createUser(connection, userData);
  }

  @Get()
  async getAllUsers(@TenantConnection() connection: Connection) {
    return await this.userService.getAllUsers(connection);
  }

  @Get('active')
  async getActiveUsers(@TenantConnection() connection: Connection) {
    return await this.userService.getActiveUsers(connection);
  }

  @Get(':id')
  async getUser(
    @Param('id') id: string,
    @TenantConnection() connection: Connection
  ) {
    return await this.userService.getUserById(connection, id);
  }

  @Put(':id')
  async updateUser(
    @Param('id') id: string,
    @Body() updateData: Partial<User>,
    @TenantConnection() connection: Connection
  ) {
    return await this.userService.updateUser(connection, id, updateData);
  }

  @Delete(':id')
  async deleteUser(
    @Param('id') id: string,
    @TenantConnection() connection: Connection
  ) {
    await this.userService.deleteUser(connection, id);
    return { message: 'User deleted successfully' };
  }
}
