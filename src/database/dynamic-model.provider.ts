import { Injectable, ExecutionContext } from '@nestjs/common';
import { Connection, Model } from 'mongoose';
import { DatabaseService } from './database.service';

@Injectable()
export class DynamicModelProvider {
  constructor(private readonly databaseService: DatabaseService) {}

  /**
   * Get the current connection from the execution context
   */
  private getCurrentConnection(context?: ExecutionContext): Connection {
    if (context) {
      // For HTTP requests
      if (context.getType() === 'http') {
        const request = context.switchToHttp().getRequest();
        return (request as any).connection;
      }

      // For WebSocket requests
      if (context.getType() === 'ws') {
        const client = context.switchToWs().getClient();
        return (client as any).connection;
      }
    }

    // Fallback: try to get from current request context
    try {
      const { REQUEST } = require('@nestjs/core');
      const request = REQUEST;
      if (!request) {
        throw new Error('Request context not available');
      }
      return (request as any).connection;
    } catch (error) {
      throw new Error(
        'Unable to determine current connection. Make sure tenant middleware is properly configured.'
      );
    }
  }

  /**
   * Get a model for the current tenant connection
   */
  getModel(
    modelName: string,
    schema: any,
    context?: ExecutionContext
  ): Model<any> {
    const connection = this.getCurrentConnection(context);
    return connection.model(modelName, schema) as Model<any>;
  }

  /**
   * Get User model for current tenant
   */
  getUserModel(context?: ExecutionContext): Model<any> {
    const { UserSchema } = require('../../entities/user.entity');
    return this.getModel('User', UserSchema, context);
  }

  /**
   * Get Product model for current tenant
   */
  getProductModel(context?: ExecutionContext): Model<any> {
    const { ProductSchema } = require('../../entities/product.entity');
    return this.getModel('Product', ProductSchema, context);
  }

  /**
   * Get Order model for current tenant
   */
  getOrderModel(context?: ExecutionContext): Model<any> {
    const { OrderSchema } = require('../../entities/order.entity');
    return this.getModel('Order', OrderSchema, context);
  }
}
