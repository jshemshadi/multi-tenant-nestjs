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

    const dataSource = (req as any).dataSource;
    return await this.productService.createProduct(dataSource, productData);
  }

  @Get()
  async getAllProducts(@Req() req: Request) {
    const dataSource = (req as any).dataSource;
    return await this.productService.getAllProducts(dataSource);
  }

  @Get('active')
  async getActiveProducts(@Req() req: Request) {
    const dataSource = (req as any).dataSource;
    return await this.productService.getActiveProducts(dataSource);
  }

  @Get('category/:category')
  async getProductsByCategory(
    @Param('category') category: string,
    @Req() req: Request
  ) {
    const dataSource = (req as any).dataSource;
    return await this.productService.getProductsByCategory(
      dataSource,
      category
    );
  }

  @Get(':id')
  async getProduct(@Param('id') id: string, @Req() req: Request) {
    const dataSource = (req as any).dataSource;
    return await this.productService.getProductById(dataSource, id);
  }

  @Put(':id')
  async updateProduct(
    @Param('id') id: string,
    @Body() updateData: Partial<Product>,
    @Req() req: Request
  ) {
    const dataSource = (req as any).dataSource;
    return await this.productService.updateProduct(dataSource, id, updateData);
  }

  @Put(':id/stock')
  async updateStock(
    @Param('id') id: string,
    @Body() body: { quantity: number },
    @Req() req: Request
  ) {
    const dataSource = (req as any).dataSource;
    return await this.productService.updateStock(dataSource, id, body.quantity);
  }

  @Delete(':id')
  async deleteProduct(@Param('id') id: string, @Req() req: Request) {
    const dataSource = (req as any).dataSource;
    await this.productService.deleteProduct(dataSource, id);
    return { message: 'Product deleted successfully' };
  }
}
