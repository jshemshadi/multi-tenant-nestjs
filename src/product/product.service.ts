import { Injectable } from '@nestjs/common';
import { Model } from 'mongoose';
import { Product } from '../entities/product.entity';
import { DynamicModelProvider } from '../database/dynamic-model.provider';

@Injectable()
export class ProductService {
  constructor(private readonly dynamicModelProvider: DynamicModelProvider) {}

  async createProduct(productData: Partial<Product>): Promise<Product> {
    const productModel = this.dynamicModelProvider.getProductModel();
    const product = new productModel(productData);
    return await product.save();
  }

  async getAllProducts(): Promise<Product[]> {
    const productModel = this.dynamicModelProvider.getProductModel();
    return await productModel.find().populate('orders').exec();
  }

  async getProductById(id: string): Promise<Product | null> {
    const productModel = this.dynamicModelProvider.getProductModel();
    return await productModel.findById(id).populate('orders').exec();
  }

  async updateProduct(
    id: string,
    updateData: Partial<Product>
  ): Promise<Product | null> {
    const productModel = this.dynamicModelProvider.getProductModel();
    return await productModel
      .findByIdAndUpdate(id, updateData, { new: true })
      .exec();
  }

  async deleteProduct(id: string): Promise<void> {
    const productModel = this.dynamicModelProvider.getProductModel();
    await productModel.findByIdAndDelete(id).exec();
  }

  async getActiveProducts(): Promise<Product[]> {
    const productModel = this.dynamicModelProvider.getProductModel();
    return await productModel
      .find({ isActive: true })
      .populate('orders')
      .exec();
  }

  async getProductsByCategory(category: string): Promise<Product[]> {
    const productModel = this.dynamicModelProvider.getProductModel();
    return await productModel.find({ category }).populate('orders').exec();
  }

  async updateStock(id: string, quantity: number): Promise<Product | null> {
    const productModel = this.dynamicModelProvider.getProductModel();
    return await productModel
      .findByIdAndUpdate(id, { $inc: { stock: quantity } }, { new: true })
      .exec();
  }
}
