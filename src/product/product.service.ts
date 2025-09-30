import { Injectable } from '@nestjs/common';
import { Connection } from 'mongoose';
import { Product, ProductDocument } from '../entities/product.entity';

@Injectable()
export class ProductService {
  async createProduct(
    connection: Connection,
    productData: Partial<Product>
  ): Promise<Product> {
    const ProductModel = connection.model<ProductDocument>('Product');
    const product = new ProductModel(productData);
    return await product.save();
  }

  async getAllProducts(connection: Connection): Promise<Product[]> {
    const ProductModel = connection.model<ProductDocument>('Product');
    return await ProductModel.find().populate('orders').exec();
  }

  async getProductById(
    connection: Connection,
    id: string
  ): Promise<Product | null> {
    const ProductModel = connection.model<ProductDocument>('Product');
    return await ProductModel.findById(id).populate('orders').exec();
  }

  async updateProduct(
    connection: Connection,
    id: string,
    updateData: Partial<Product>
  ): Promise<Product | null> {
    const ProductModel = connection.model<ProductDocument>('Product');
    return await ProductModel.findByIdAndUpdate(id, updateData, { new: true })
      .populate('orders')
      .exec();
  }

  async deleteProduct(connection: Connection, id: string): Promise<void> {
    const ProductModel = connection.model<ProductDocument>('Product');
    await ProductModel.findByIdAndDelete(id).exec();
  }

  async getActiveProducts(connection: Connection): Promise<Product[]> {
    const ProductModel = connection.model<ProductDocument>('Product');
    return await ProductModel.find({ isActive: true })
      .populate('orders')
      .exec();
  }

  async getProductsByCategory(
    connection: Connection,
    category: string
  ): Promise<Product[]> {
    const ProductModel = connection.model<ProductDocument>('Product');
    return await ProductModel.find({ category, isActive: true })
      .populate('orders')
      .exec();
  }

  async updateStock(
    connection: Connection,
    id: string,
    quantity: number
  ): Promise<Product | null> {
    const ProductModel = connection.model<ProductDocument>('Product');
    return await ProductModel.findByIdAndUpdate(
      id,
      { $inc: { stock: quantity } },
      { new: true }
    )
      .populate('orders')
      .exec();
  }
}
