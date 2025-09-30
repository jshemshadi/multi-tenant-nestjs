import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  Req,
  BadRequestException,
} from '@nestjs/common';
import { Request } from 'express';
import { OrderService } from './order.service';
import { Order, OrderStatus } from '../entities/order.entity';

@Controller('orders')
export class OrderController {
  constructor(private readonly orderService: OrderService) {}

  @Post()
  async createOrder(@Body() orderData: Partial<Order>, @Req() req: Request) {
    // Validate required fields
    if (!orderData.userId || !orderData.productId || !orderData.quantity) {
      throw new BadRequestException(
        'userId, productId, and quantity are required fields'
      );
    }

    if (orderData.quantity <= 0) {
      throw new BadRequestException('Quantity must be greater than 0');
    }

    const connection = (req as any).connection;
    return await this.orderService.createOrder(connection, orderData);
  }

  @Get()
  async getAllOrders(@Req() req: Request) {
    const connection = (req as any).connection;
    return await this.orderService.getAllOrders(connection);
  }

  @Get('user/:userId')
  async getOrdersByUser(@Param('userId') userId: string, @Req() req: Request) {
    const connection = (req as any).connection;
    return await this.orderService.getOrdersByUser(connection, userId);
  }

  @Get('status/:status')
  async getOrdersByStatus(
    @Param('status') status: OrderStatus,
    @Req() req: Request
  ) {
    const connection = (req as any).connection;
    return await this.orderService.getOrdersByStatus(connection, status);
  }

  @Get(':id')
  async getOrder(@Param('id') id: string, @Req() req: Request) {
    const connection = (req as any).connection;
    return await this.orderService.getOrderById(connection, id);
  }

  @Put(':id')
  async updateOrder(
    @Param('id') id: string,
    @Body() updateData: Partial<Order>,
    @Req() req: Request
  ) {
    const connection = (req as any).connection;
    return await this.orderService.updateOrder(connection, id, updateData);
  }

  @Put(':id/status')
  async updateOrderStatus(
    @Param('id') id: string,
    @Body() body: { status: OrderStatus },
    @Req() req: Request
  ) {
    const connection = (req as any).connection;
    return await this.orderService.updateOrderStatus(
      connection,
      id,
      body.status
    );
  }

  @Delete(':id')
  async deleteOrder(@Param('id') id: string, @Req() req: Request) {
    const connection = (req as any).connection;
    await this.orderService.deleteOrder(connection, id);
    return { message: 'Order deleted successfully' };
  }
}
