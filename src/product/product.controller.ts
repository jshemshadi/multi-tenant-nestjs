import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  BadRequestException,
} from '@nestjs/common';
import { ProductService } from './product.service';
import { Product } from '../entities/product.entity';
import { TenantConnection } from '../database/decorators/connection.decorator';
import { Connection } from 'mongoose';

@Controller('products')
export class ProductController {
  constructor(private readonly productService: ProductService) {}

  @Post()
  async createProduct(
    @Body() productData: Partial<Product>,
    @TenantConnection() connection: Connection
  ) {
    // Validate required fields
    if (!productData.name || !productData.price) {
      throw new BadRequestException('Name and price are required fields');
    }

    return await this.productService.createProduct(connection, productData);
  }

  @Get()
  async getAllProducts(@TenantConnection() connection: Connection) {
    return await this.productService.getAllProducts(connection);
  }

  @Get('active')
  async getActiveProducts(@TenantConnection() connection: Connection) {
    return await this.productService.getActiveProducts(connection);
  }

  @Get('category/:category')
  async getProductsByCategory(
    @Param('category') category: string,
    @TenantConnection() connection: Connection
  ) {
    return await this.productService.getProductsByCategory(
      connection,
      category
    );
  }

  @Get(':id')
  async getProduct(
    @Param('id') id: string,
    @TenantConnection() connection: Connection
  ) {
    return await this.productService.getProductById(connection, id);
  }

  @Put(':id')
  async updateProduct(
    @Param('id') id: string,
    @Body() updateData: Partial<Product>,
    @TenantConnection() connection: Connection
  ) {
    return await this.productService.updateProduct(connection, id, updateData);
  }

  @Put(':id/stock')
  async updateStock(
    @Param('id') id: string,
    @Body() body: { quantity: number },
    @TenantConnection() connection: Connection
  ) {
    return await this.productService.updateStock(connection, id, body.quantity);
  }

  @Delete(':id')
  async deleteProduct(
    @Param('id') id: string,
    @TenantConnection() connection: Connection
  ) {
    await this.productService.deleteProduct(connection, id);
    return { message: 'Product deleted successfully' };
  }
}
