import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { DataSource, DataSourceOptions } from 'typeorm';
import { User } from '../entities/user.entity';
import { Product } from '../entities/product.entity';
import { Order } from '../entities/order.entity';

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private connections: Map<string, DataSource> = new Map();

  async getConnection(
    tenantId: string,
    databaseUrl: string
  ): Promise<DataSource> {
    if (this.connections.has(tenantId)) {
      return this.connections.get(tenantId)!;
    }

    const options: DataSourceOptions = {
      type: 'postgres',
      url: databaseUrl,
      entities: [User, Product, Order],
      synchronize: process.env.NODE_ENV !== 'production',
      logging: false,
      poolSize: 50,
      maxQueryExecutionTime: 10000,
      extra: {
        max: 50,
        min: 5,
        acquire: 30000,
        idle: 10000,
      },
    };

    const dataSource = new DataSource(options);
    await dataSource.initialize();

    this.connections.set(tenantId, dataSource);
    console.log(`Database connection created for tenant: ${tenantId}`);

    return dataSource;
  }

  async closeConnection(tenantId: string): Promise<void> {
    const connection = this.connections.get(tenantId);
    if (connection && connection.isInitialized) {
      await connection.destroy();
      this.connections.delete(tenantId);
      console.log(`Database connection closed for tenant: ${tenantId}`);
    }
  }

  async closeAllConnections(): Promise<void> {
    const promises = Array.from(this.connections.keys()).map((tenantId) =>
      this.closeConnection(tenantId)
    );
    await Promise.all(promises);
  }

  getActiveConnections(): string[] {
    return Array.from(this.connections.keys());
  }

  async onModuleDestroy() {
    await this.closeAllConnections();
  }
}
