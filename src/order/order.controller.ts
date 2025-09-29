import { Controller, Get, Post, Put, Delete, Body, Param, Query, Req } from '@nestjs/common';
import { Request } from 'express';
import { OrderService } from './order.service';
import { Order, OrderStatus } from '../entities/order.entity';

@Controller('orders')
export class OrderController {
  constructor(private readonly orderService: OrderService) {}

  @Post()
  async createOrder(@Body() orderData: Partial<Order>, @Req() req: Request) {
    const dataSource = (req as any).dataSource;
    return await this.orderService.createOrder(dataSource, orderData);
  }

  @Get()
  async getAllOrders(@Req() req: Request) {
    const dataSource = (req as any).dataSource;
    return await this.orderService.getAllOrders(dataSource);
  }

  @Get('user/:userId')
  async getOrdersByUser(@Param('userId') userId: string, @Req() req: Request) {
    const dataSource = (req as any).dataSource;
    return await this.orderService.getOrdersByUser(dataSource, userId);
  }

  @Get('status/:status')
  async getOrdersByStatus(@Param('status') status: OrderStatus, @Req() req: Request) {
    const dataSource = (req as any).dataSource;
    return await this.orderService.getOrdersByStatus(dataSource, status);
  }

  @Get(':id')
  async getOrder(@Param('id') id: string, @Req() req: Request) {
    const dataSource = (req as any).dataSource;
    return await this.orderService.getOrderById(dataSource, id);
  }

  @Put(':id')
  async updateOrder(@Param('id') id: string, @Body() updateData: Partial<Order>, @Req() req: Request) {
    const dataSource = (req as any).dataSource;
    return await this.orderService.updateOrder(dataSource, id, updateData);
  }

  @Put(':id/status')
  async updateOrderStatus(@Param('id') id: string, @Body() body: { status: OrderStatus }, @Req() req: Request) {
    const dataSource = (req as any).dataSource;
    return await this.orderService.updateOrderStatus(dataSource, id, body.status);
  }

  @Delete(':id')
  async deleteOrder(@Param('id') id: string, @Req() req: Request) {
    const dataSource = (req as any).dataSource;
    await this.orderService.deleteOrder(dataSource, id);
    return { message: 'Order deleted successfully' };
  }
}
