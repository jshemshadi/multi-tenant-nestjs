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
import { OrderService } from './order.service';
import { Order, OrderStatus } from '../entities/order.entity';
import { TenantConnection } from '../database/decorators/connection.decorator';
import { Connection } from 'mongoose';

@Controller('orders')
export class OrderController {
  constructor(private readonly orderService: OrderService) {}

  @Post()
  async createOrder(
    @Body() orderData: Partial<Order>,
    @TenantConnection() connection: Connection
  ) {
    // Validate required fields
    if (!orderData.userId || !orderData.productId || !orderData.quantity) {
      throw new BadRequestException(
        'userId, productId, and quantity are required fields'
      );
    }

    if (orderData.quantity <= 0) {
      throw new BadRequestException('Quantity must be greater than 0');
    }

    return await this.orderService.createOrder(connection, orderData);
  }

  @Get()
  async getAllOrders(@TenantConnection() connection: Connection) {
    return await this.orderService.getAllOrders(connection);
  }

  @Get('user/:userId')
  async getOrdersByUser(
    @Param('userId') userId: string,
    @TenantConnection() connection: Connection
  ) {
    return await this.orderService.getOrdersByUser(connection, userId);
  }

  @Get('status/:status')
  async getOrdersByStatus(
    @Param('status') status: OrderStatus,
    @TenantConnection() connection: Connection
  ) {
    return await this.orderService.getOrdersByStatus(connection, status);
  }

  @Get(':id')
  async getOrder(
    @Param('id') id: string,
    @TenantConnection() connection: Connection
  ) {
    return await this.orderService.getOrderById(connection, id);
  }

  @Put(':id')
  async updateOrder(
    @Param('id') id: string,
    @Body() updateData: Partial<Order>,
    @TenantConnection() connection: Connection
  ) {
    return await this.orderService.updateOrder(connection, id, updateData);
  }

  @Put(':id/status')
  async updateOrderStatus(
    @Param('id') id: string,
    @Body() body: { status: OrderStatus },
    @TenantConnection() connection: Connection
  ) {
    return await this.orderService.updateOrderStatus(
      connection,
      id,
      body.status
    );
  }

  @Delete(':id')
  async deleteOrder(
    @Param('id') id: string,
    @TenantConnection() connection: Connection
  ) {
    await this.orderService.deleteOrder(connection, id);
    return { message: 'Order deleted successfully' };
  }
}
