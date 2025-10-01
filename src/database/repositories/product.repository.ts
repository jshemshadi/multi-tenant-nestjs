import { Injectable } from '@nestjs/common';
import { Connection } from 'mongoose';
import { BaseRepository } from '../base.repository';
import {
  Product,
  ProductDocument,
  ProductSchema,
} from '../../entities/product.entity';

@Injectable()
export class ProductRepository extends BaseRepository<ProductDocument> {
  constructor(connection: Connection) {
    super(connection, 'Product', ProductSchema);
  }

  async findActiveProducts(): Promise<Product[]> {
    return await this.find({ isActive: true });
  }

  async findByCategory(category: string): Promise<Product[]> {
    return await this.find({ category, isActive: true });
  }

  async findProductsWithOrders(): Promise<Product[]> {
    return await this.model.find().populate('orders').exec();
  }

  async findProductWithOrdersById(id: string): Promise<Product | null> {
    if (!id || id === 'undefined' || id === 'null') {
      throw new Error('Invalid ID provided to findProductWithOrdersById');
    }
    return await this.model.findById(id).populate('orders').exec();
  }

  async updateStock(id: string, quantity: number): Promise<Product | null> {
    return await this.findByIdAndUpdate(id, {
      $inc: { stock: quantity },
    });
  }
}
