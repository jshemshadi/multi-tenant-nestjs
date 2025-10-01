import { Injectable } from '@nestjs/common';
import { Connection } from 'mongoose';
import { BaseRepository } from '../base.repository';
import {
  Order,
  OrderDocument,
  OrderSchema,
  OrderStatus,
} from '../../entities/order.entity';

@Injectable()
export class OrderRepository extends BaseRepository<OrderDocument> {
  constructor(connection: Connection) {
    super(connection, 'Order', OrderSchema);
  }

  async findByUser(userId: string): Promise<Order[]> {
    return await this.model
      .find({ userId })
      .populate('userId productId')
      .exec();
  }

  async findByStatus(status: OrderStatus): Promise<Order[]> {
    return await this.model
      .find({ status })
      .populate('userId productId')
      .exec();
  }

  async findOrdersWithDetails(): Promise<Order[]> {
    return await this.model.find().populate('userId productId').exec();
  }

  async findOrderWithDetailsById(id: string): Promise<Order | null> {
    if (!id || id === 'undefined' || id === 'null') {
      throw new Error('Invalid ID provided to findOrderWithDetailsById');
    }
    return await this.model.findById(id).populate('userId productId').exec();
  }

  async updateStatus(id: string, status: OrderStatus): Promise<Order | null> {
    return await this.findByIdAndUpdate(id, { status });
  }
}
