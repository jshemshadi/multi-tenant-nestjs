import { Injectable } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { Order, OrderStatus } from '../entities/order.entity';
import { Product } from '../entities/product.entity';

@Injectable()
export class OrderService {
  async createOrder(dataSource: DataSource, orderData: Partial<Order>): Promise<Order> {
    const orderRepository = dataSource.getRepository(Order);
    const productRepository = dataSource.getRepository(Product);
    
    // Check product availability
    const product = await productRepository.findOne({ where: { id: orderData.productId } });
    if (!product) {
      throw new Error('Product not found');
    }
    
    if (product.stock < orderData.quantity!) {
      throw new Error('Insufficient stock');
    }
    
    // Calculate total price
    const totalPrice = product.price * orderData.quantity!;
    
    const order = orderRepository.create({
      ...orderData,
      totalPrice,
    });
    
    const savedOrder = await orderRepository.save(order);
    
    // Update product stock
    product.stock -= orderData.quantity!;
    await productRepository.save(product);
    
    return savedOrder;
  }

  async getAllOrders(dataSource: DataSource): Promise<Order[]> {
    const orderRepository = dataSource.getRepository(Order);
    return await orderRepository.find({
      relations: ['user', 'product'],
    });
  }

  async getOrderById(dataSource: DataSource, id: string): Promise<Order | null> {
    const orderRepository = dataSource.getRepository(Order);
    return await orderRepository.findOne({
      where: { id },
      relations: ['user', 'product'],
    });
  }

  async getOrdersByUser(dataSource: DataSource, userId: string): Promise<Order[]> {
    const orderRepository = dataSource.getRepository(Order);
    return await orderRepository.find({
      where: { userId },
      relations: ['user', 'product'],
    });
  }

  async updateOrderStatus(dataSource: DataSource, id: string, status: OrderStatus): Promise<Order | null> {
    const orderRepository = dataSource.getRepository(Order);
    await orderRepository.update(id, { status });
    return await this.getOrderById(dataSource, id);
  }

  async updateOrder(dataSource: DataSource, id: string, updateData: Partial<Order>): Promise<Order | null> {
    const orderRepository = dataSource.getRepository(Order);
    await orderRepository.update(id, updateData);
    return await this.getOrderById(dataSource, id);
  }

  async deleteOrder(dataSource: DataSource, id: string): Promise<void> {
    const orderRepository = dataSource.getRepository(Order);
    await orderRepository.delete(id);
  }

  async getOrdersByStatus(dataSource: DataSource, status: OrderStatus): Promise<Order[]> {
    const orderRepository = dataSource.getRepository(Order);
    return await orderRepository.find({
      where: { status },
      relations: ['user', 'product'],
    });
  }
}
