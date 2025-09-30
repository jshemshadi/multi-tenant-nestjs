import { Injectable } from '@nestjs/common';
import { Connection } from 'mongoose';
import { UserRepository } from './user.repository';
import { ProductRepository } from './product.repository';
import { OrderRepository } from './order.repository';
import { TenantRepository } from './tenant.repository';

@Injectable()
export class RepositoryFactory {
  createUserRepository(connection: Connection): UserRepository {
    return new UserRepository(connection);
  }

  createProductRepository(connection: Connection): ProductRepository {
    return new ProductRepository(connection);
  }

  createOrderRepository(connection: Connection): OrderRepository {
    return new OrderRepository(connection);
  }

  createTenantRepository(connection: Connection): TenantRepository {
    return new TenantRepository(connection);
  }
}
