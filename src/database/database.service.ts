import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { MongooseModule, MongooseModuleOptions } from '@nestjs/mongoose';
import { Connection, createConnection } from 'mongoose';
import { User, UserSchema } from '../entities/user.entity';
import { Product, ProductSchema } from '../entities/product.entity';
import { Order, OrderSchema } from '../entities/order.entity';

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private connections: Map<string, Connection> = new Map();

  async getConnection(
    tenantId: string,
    databaseUrl: string
  ): Promise<Connection> {
    if (this.connections.has(tenantId)) {
      return this.connections.get(tenantId)!;
    }

    const connection = await createConnection(databaseUrl, {
      maxPoolSize: 50,
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
    });

    // Register schemas for this connection
    connection.model('User', UserSchema);
    connection.model('Product', ProductSchema);
    connection.model('Order', OrderSchema);

    this.connections.set(tenantId, connection);
    console.log(`MongoDB connection created for tenant: ${tenantId}`);

    return connection;
  }

  async closeConnection(tenantId: string): Promise<void> {
    const connection = this.connections.get(tenantId);
    if (connection) {
      await connection.close();
      this.connections.delete(tenantId);
      console.log(`MongoDB connection closed for tenant: ${tenantId}`);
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
