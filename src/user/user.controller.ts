import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Req,
  BadRequestException,
} from '@nestjs/common';
import { Request } from 'express';
import { UserService } from './user.service';
import { User } from '../entities/user.entity';

@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Post()
  async createUser(@Body() userData: Partial<User>, @Req() req: Request) {
    // Validate required fields
    if (!userData.email || !userData.firstName || !userData.lastName) {
      throw new BadRequestException(
        'Email, firstName, and lastName are required fields'
      );
    }

    const connection = (req as any).connection;
    return await this.userService.createUser(connection, userData);
  }

  @Get()
  async getAllUsers(@Req() req: Request) {
    const connection = (req as any).connection;
    return await this.userService.getAllUsers(connection);
  }

  @Get('active')
  async getActiveUsers(@Req() req: Request) {
    const connection = (req as any).connection;
    return await this.userService.getActiveUsers(connection);
  }

  @Get(':id')
  async getUser(@Param('id') id: string, @Req() req: Request) {
    const connection = (req as any).connection;
    return await this.userService.getUserById(connection, id);
  }

  @Put(':id')
  async updateUser(
    @Param('id') id: string,
    @Body() updateData: Partial<User>,
    @Req() req: Request
  ) {
    const connection = (req as any).connection;
    return await this.userService.updateUser(connection, id, updateData);
  }

  @Delete(':id')
  async deleteUser(@Param('id') id: string, @Req() req: Request) {
    const connection = (req as any).connection;
    await this.userService.deleteUser(connection, id);
    return { message: 'User deleted successfully' };
  }
}
