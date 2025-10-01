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

@Controller('orders')
export class OrderController {
  constructor(private readonly orderService: OrderService) {}

  @Post()
  async createOrder(@Body() orderData: Partial<Order>) {
    // Validate required fields
    if (!orderData.userId || !orderData.productId || !orderData.quantity) {
      throw new BadRequestException(
        'userId, productId, and quantity are required fields'
      );
    }

    if (orderData.quantity <= 0) {
      throw new BadRequestException('Quantity must be greater than 0');
    }

    return await this.orderService.createOrder(orderData);
  }

  @Get()
  async getAllOrders() {
    return await this.orderService.getAllOrders();
  }

  @Get('user/:userId')
  async getOrdersByUser(@Param('userId') userId: string) {
    return await this.orderService.getOrdersByUser(userId);
  }

  @Get('status/:status')
  async getOrdersByStatus(@Param('status') status: OrderStatus) {
    return await this.orderService.getOrdersByStatus(status);
  }

  @Get(':id')
  async getOrder(@Param('id') id: string) {
    return await this.orderService.getOrderById(id);
  }

  @Put(':id')
  async updateOrder(
    @Param('id') id: string,
    @Body() updateData: Partial<Order>
  ) {
    return await this.orderService.updateOrder(id, updateData);
  }

  @Put(':id/status')
  async updateOrderStatus(
    @Param('id') id: string,
    @Body() body: { status: OrderStatus }
  ) {
    return await this.orderService.updateOrderStatus(id, body.status);
  }

  @Delete(':id')
  async deleteOrder(@Param('id') id: string) {
    await this.orderService.deleteOrder(id);
    return { message: 'Order deleted successfully' };
  }
}
