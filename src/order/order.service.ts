import { Injectable } from '@nestjs/common';
import { Connection } from 'mongoose';
import { Order, OrderStatus, OrderDocument } from '../entities/order.entity';
import { Product, ProductDocument } from '../entities/product.entity';

@Injectable()
export class OrderService {
  async createOrder(
    connection: Connection,
    orderData: Partial<Order>
  ): Promise<Order> {
    const OrderModel = connection.model<OrderDocument>('Order');
    const ProductModel = connection.model<ProductDocument>('Product');

    // Check product availability
    const product = await ProductModel.findById(orderData.productId).exec();
    if (!product) {
      throw new Error('Product not found');
    }

    if (product.stock < orderData.quantity!) {
      throw new Error('Insufficient stock');
    }

    // Calculate total price
    const totalPrice = product.price * orderData.quantity!;

    const order = new OrderModel({
      ...orderData,
      totalPrice,
    });

    const savedOrder = await order.save();

    // Update product stock
    await ProductModel.findByIdAndUpdate(orderData.productId, {
      $inc: { stock: -orderData.quantity! },
    }).exec();

    return savedOrder;
  }

  async getAllOrders(connection: Connection): Promise<Order[]> {
    const OrderModel = connection.model<OrderDocument>('Order');
    return await OrderModel.find().populate('userId productId').exec();
  }

  async getOrderById(
    connection: Connection,
    id: string
  ): Promise<Order | null> {
    const OrderModel = connection.model<OrderDocument>('Order');
    return await OrderModel.findById(id).populate('userId productId').exec();
  }

  async getOrdersByUser(
    connection: Connection,
    userId: string
  ): Promise<Order[]> {
    const OrderModel = connection.model<OrderDocument>('Order');
    return await OrderModel.find({ userId })
      .populate('userId productId')
      .exec();
  }

  async updateOrderStatus(
    connection: Connection,
    id: string,
    status: OrderStatus
  ): Promise<Order | null> {
    const OrderModel = connection.model<OrderDocument>('Order');
    return await OrderModel.findByIdAndUpdate(id, { status }, { new: true })
      .populate('userId productId')
      .exec();
  }

  async updateOrder(
    connection: Connection,
    id: string,
    updateData: Partial<Order>
  ): Promise<Order | null> {
    const OrderModel = connection.model<OrderDocument>('Order');
    return await OrderModel.findByIdAndUpdate(id, updateData, { new: true })
      .populate('userId productId')
      .exec();
  }

  async deleteOrder(connection: Connection, id: string): Promise<void> {
    const OrderModel = connection.model<OrderDocument>('Order');
    await OrderModel.findByIdAndDelete(id).exec();
  }

  async getOrdersByStatus(
    connection: Connection,
    status: OrderStatus
  ): Promise<Order[]> {
    const OrderModel = connection.model<OrderDocument>('Order');
    return await OrderModel.find({ status })
      .populate('userId productId')
      .exec();
  }
}
