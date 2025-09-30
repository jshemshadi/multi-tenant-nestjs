import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  Req,
  BadRequestException,
} from '@nestjs/common';
import { Request } from 'express';
import { ProductService } from './product.service';
import { Product } from '../entities/product.entity';

@Controller('products')
export class ProductController {
  constructor(private readonly productService: ProductService) {}

  @Post()
  async createProduct(
    @Body() productData: Partial<Product>,
    @Req() req: Request
  ) {
    // Validate required fields
    if (!productData.name || !productData.price) {
      throw new BadRequestException('Name and price are required fields');
    }

    const connection = (req as any).connection;
    return await this.productService.createProduct(connection, productData);
  }

  @Get()
  async getAllProducts(@Req() req: Request) {
    const connection = (req as any).connection;
    return await this.productService.getAllProducts(connection);
  }

  @Get('active')
  async getActiveProducts(@Req() req: Request) {
    const connection = (req as any).connection;
    return await this.productService.getActiveProducts(connection);
  }

  @Get('category/:category')
  async getProductsByCategory(
    @Param('category') category: string,
    @Req() req: Request
  ) {
    const connection = (req as any).connection;
    return await this.productService.getProductsByCategory(
      connection,
      category
    );
  }

  @Get(':id')
  async getProduct(@Param('id') id: string, @Req() req: Request) {
    const connection = (req as any).connection;
    return await this.productService.getProductById(connection, id);
  }

  @Put(':id')
  async updateProduct(
    @Param('id') id: string,
    @Body() updateData: Partial<Product>,
    @Req() req: Request
  ) {
    const connection = (req as any).connection;
    return await this.productService.updateProduct(connection, id, updateData);
  }

  @Put(':id/stock')
  async updateStock(
    @Param('id') id: string,
    @Body() body: { quantity: number },
    @Req() req: Request
  ) {
    const connection = (req as any).connection;
    return await this.productService.updateStock(connection, id, body.quantity);
  }

  @Delete(':id')
  async deleteProduct(@Param('id') id: string, @Req() req: Request) {
    const connection = (req as any).connection;
    await this.productService.deleteProduct(connection, id);
    return { message: 'Product deleted successfully' };
  }
}
