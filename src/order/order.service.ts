import { Injectable } from '@nestjs/common';
import { Connection } from 'mongoose';
import { Order, OrderStatus } from '../entities/order.entity';
import { OrderRepository } from '../database/repositories/order.repository';
import { ProductRepository } from '../database/repositories/product.repository';
import { RepositoryFactory } from '../database/repositories/repository.factory';

@Injectable()
export class OrderService {
  constructor(private readonly repositoryFactory: RepositoryFactory) {}

  async createOrder(
    connection: Connection,
    orderData: Partial<Order>
  ): Promise<Order> {
    const orderRepository =
      this.repositoryFactory.createOrderRepository(connection);
    const productRepository =
      this.repositoryFactory.createProductRepository(connection);

    // Check product availability
    const product = await productRepository.findById(
      orderData.productId!.toString()
    );
    if (!product) {
      throw new Error('Product not found');
    }

    if (product.stock < orderData.quantity!) {
      throw new Error('Insufficient stock');
    }

    // Calculate total price
    const totalPrice = product.price * orderData.quantity!;

    const order = await orderRepository.create({
      ...orderData,
      totalPrice,
    });

    // Update product stock
    await productRepository.updateStock(
      orderData.productId!.toString(),
      -orderData.quantity!
    );

    return order;
  }

  async getAllOrders(connection: Connection): Promise<Order[]> {
    const orderRepository =
      this.repositoryFactory.createOrderRepository(connection);
    return await orderRepository.findOrdersWithDetails();
  }

  async getOrderById(
    connection: Connection,
    id: string
  ): Promise<Order | null> {
    const orderRepository =
      this.repositoryFactory.createOrderRepository(connection);
    return await orderRepository.findOrderWithDetailsById(id);
  }

  async getOrdersByUser(
    connection: Connection,
    userId: string
  ): Promise<Order[]> {
    const orderRepository =
      this.repositoryFactory.createOrderRepository(connection);
    return await orderRepository.findByUser(userId);
  }

  async updateOrderStatus(
    connection: Connection,
    id: string,
    status: OrderStatus
  ): Promise<Order | null> {
    const orderRepository =
      this.repositoryFactory.createOrderRepository(connection);
    return await orderRepository.updateStatus(id, status);
  }

  async updateOrder(
    connection: Connection,
    id: string,
    updateData: Partial<Order>
  ): Promise<Order | null> {
    const orderRepository =
      this.repositoryFactory.createOrderRepository(connection);
    return await orderRepository.findByIdAndUpdate(id, updateData);
  }

  async deleteOrder(connection: Connection, id: string): Promise<void> {
    const orderRepository =
      this.repositoryFactory.createOrderRepository(connection);
    await orderRepository.findByIdAndDelete(id);
  }

  async getOrdersByStatus(
    connection: Connection,
    status: OrderStatus
  ): Promise<Order[]> {
    const orderRepository =
      this.repositoryFactory.createOrderRepository(connection);
    return await orderRepository.findByStatus(status);
  }
}
