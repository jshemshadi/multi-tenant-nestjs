import { Injectable } from '@nestjs/common';
import { Model } from 'mongoose';
import { Order, OrderStatus } from '../entities/order.entity';
import { DynamicModelProvider } from '../database/dynamic-model.provider';

@Injectable()
export class OrderService {
  constructor(private readonly dynamicModelProvider: DynamicModelProvider) {}

  async createOrder(orderData: Partial<Order>): Promise<Order> {
    const orderModel = this.dynamicModelProvider.getOrderModel();
    const productModel = this.dynamicModelProvider.getProductModel();

    // Check product availability
    const product = await productModel
      .findById(orderData.productId!.toString())
      .exec();
    if (!product) {
      throw new Error('Product not found');
    }

    if (product.stock < orderData.quantity!) {
      throw new Error('Insufficient stock');
    }

    // Calculate total price
    const totalPrice = product.price * orderData.quantity!;

    const order = new orderModel({
      ...orderData,
      totalPrice,
    });

    const savedOrder = await order.save();

    // Update product stock
    await productModel
      .findByIdAndUpdate(orderData.productId!.toString(), {
        $inc: { stock: -orderData.quantity! },
      })
      .exec();

    return savedOrder;
  }

  async getAllOrders(): Promise<Order[]> {
    const orderModel = this.dynamicModelProvider.getOrderModel();
    return await orderModel.find().populate('user').populate('product').exec();
  }

  async getOrderById(id: string): Promise<Order | null> {
    const orderModel = this.dynamicModelProvider.getOrderModel();
    return await orderModel
      .findById(id)
      .populate('user')
      .populate('product')
      .exec();
  }

  async getOrdersByUser(userId: string): Promise<Order[]> {
    const orderModel = this.dynamicModelProvider.getOrderModel();
    return await orderModel
      .find({ userId })
      .populate('user')
      .populate('product')
      .exec();
  }

  async updateOrderStatus(
    id: string,
    status: OrderStatus
  ): Promise<Order | null> {
    const orderModel = this.dynamicModelProvider.getOrderModel();
    return await orderModel
      .findByIdAndUpdate(id, { status }, { new: true })
      .populate('user')
      .populate('product')
      .exec();
  }

  async updateOrder(
    id: string,
    updateData: Partial<Order>
  ): Promise<Order | null> {
    const orderModel = this.dynamicModelProvider.getOrderModel();
    return await orderModel
      .findByIdAndUpdate(id, updateData, { new: true })
      .populate('user')
      .populate('product')
      .exec();
  }

  async deleteOrder(id: string): Promise<void> {
    const orderModel = this.dynamicModelProvider.getOrderModel();
    await orderModel.findByIdAndDelete(id).exec();
  }

  async getOrdersByStatus(status: OrderStatus): Promise<Order[]> {
    const orderModel = this.dynamicModelProvider.getOrderModel();
    return await orderModel
      .find({ status })
      .populate('user')
      .populate('product')
      .exec();
  }
}
