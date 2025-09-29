import { Injectable } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { Product } from '../entities/product.entity';

@Injectable()
export class ProductService {
  async createProduct(dataSource: DataSource, productData: Partial<Product>): Promise<Product> {
    const productRepository = dataSource.getRepository(Product);
    const product = productRepository.create(productData);
    return await productRepository.save(product);
  }

  async getAllProducts(dataSource: DataSource): Promise<Product[]> {
    const productRepository = dataSource.getRepository(Product);
    return await productRepository.find({
      relations: ['orders'],
    });
  }

  async getProductById(dataSource: DataSource, id: string): Promise<Product | null> {
    const productRepository = dataSource.getRepository(Product);
    return await productRepository.findOne({
      where: { id },
      relations: ['orders'],
    });
  }

  async updateProduct(dataSource: DataSource, id: string, updateData: Partial<Product>): Promise<Product | null> {
    const productRepository = dataSource.getRepository(Product);
    await productRepository.update(id, updateData);
    return await this.getProductById(dataSource, id);
  }

  async deleteProduct(dataSource: DataSource, id: string): Promise<void> {
    const productRepository = dataSource.getRepository(Product);
    await productRepository.delete(id);
  }

  async getActiveProducts(dataSource: DataSource): Promise<Product[]> {
    const productRepository = dataSource.getRepository(Product);
    return await productRepository.find({
      where: { isActive: true },
      relations: ['orders'],
    });
  }

  async getProductsByCategory(dataSource: DataSource, category: string): Promise<Product[]> {
    const productRepository = dataSource.getRepository(Product);
    return await productRepository.find({
      where: { category, isActive: true },
      relations: ['orders'],
    });
  }

  async updateStock(dataSource: DataSource, id: string, quantity: number): Promise<Product | null> {
    const productRepository = dataSource.getRepository(Product);
    const product = await this.getProductById(dataSource, id);
    if (product) {
      product.stock += quantity;
      return await productRepository.save(product);
    }
    return null;
  }
}
