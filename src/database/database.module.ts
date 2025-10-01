import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { DatabaseService } from './database.service';
import { Tenant, TenantSchema } from '../entities/tenant.entity';
import { RepositoryFactory } from './repositories/repository.factory';
import { SmartConnectionManager } from './smart-connection-manager';
import { ConnectionLifecycleManager } from './connection-lifecycle-manager';
import { ConnectionCache } from './connection-cache';
import { AutoCleanupManager } from './auto-cleanup-manager';
import { ConnectionPoolOptimizer } from './connection-pool-optimizer';

@Module({
  imports: [
    MongooseModule.forRoot(
      process.env.MASTER_DB_URL || 'mongodb://localhost:27017/master_db',
      {
        maxPoolSize: 50,
        serverSelectionTimeoutMS: 10000,
        socketTimeoutMS: 45000,
      }
    ),
    MongooseModule.forFeature([{ name: Tenant.name, schema: TenantSchema }]),
  ],
  providers: [
    DatabaseService,
    RepositoryFactory,
    SmartConnectionManager,
    ConnectionLifecycleManager,
    ConnectionCache,
    AutoCleanupManager,
    ConnectionPoolOptimizer,
  ],
  exports: [
    DatabaseService,
    RepositoryFactory,
    SmartConnectionManager,
    ConnectionLifecycleManager,
    ConnectionCache,
    AutoCleanupManager,
    ConnectionPoolOptimizer,
  ],
})
export class DatabaseModule {}
