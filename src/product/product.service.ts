import { Injectable } from '@nestjs/common';
import { Connection } from 'mongoose';
import { Product } from '../entities/product.entity';
import { ProductRepository } from '../database/repositories/product.repository';
import { RepositoryFactory } from '../database/repositories/repository.factory';

@Injectable()
export class ProductService {
  constructor(private readonly repositoryFactory: RepositoryFactory) {}

  async createProduct(
    connection: Connection,
    productData: Partial<Product>
  ): Promise<Product> {
    const productRepository =
      this.repositoryFactory.createProductRepository(connection);
    return await productRepository.create(productData);
  }

  async getAllProducts(connection: Connection): Promise<Product[]> {
    const productRepository =
      this.repositoryFactory.createProductRepository(connection);
    return await productRepository.findProductsWithOrders();
  }

  async getProductById(
    connection: Connection,
    id: string
  ): Promise<Product | null> {
    const productRepository =
      this.repositoryFactory.createProductRepository(connection);
    return await productRepository.findProductWithOrdersById(id);
  }

  async updateProduct(
    connection: Connection,
    id: string,
    updateData: Partial<Product>
  ): Promise<Product | null> {
    const productRepository =
      this.repositoryFactory.createProductRepository(connection);
    return await productRepository.findByIdAndUpdate(id, updateData);
  }

  async deleteProduct(connection: Connection, id: string): Promise<void> {
    const productRepository =
      this.repositoryFactory.createProductRepository(connection);
    await productRepository.findByIdAndDelete(id);
  }

  async getActiveProducts(connection: Connection): Promise<Product[]> {
    const productRepository =
      this.repositoryFactory.createProductRepository(connection);
    return await productRepository.findActiveProducts();
  }

  async getProductsByCategory(
    connection: Connection,
    category: string
  ): Promise<Product[]> {
    const productRepository =
      this.repositoryFactory.createProductRepository(connection);
    return await productRepository.findByCategory(category);
  }

  async updateStock(
    connection: Connection,
    id: string,
    quantity: number
  ): Promise<Product | null> {
    const productRepository =
      this.repositoryFactory.createProductRepository(connection);
    return await productRepository.updateStock(id, quantity);
  }
}
