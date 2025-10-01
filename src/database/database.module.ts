import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { DatabaseService } from './database.service';
import { Tenant, TenantSchema } from '../entities/tenant.entity';
import { DynamicModelProvider } from './dynamic-model.provider';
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
    DynamicModelProvider,
    SmartConnectionManager,
    ConnectionLifecycleManager,
    ConnectionCache,
    AutoCleanupManager,
    ConnectionPoolOptimizer,
  ],
  exports: [
    DatabaseService,
    DynamicModelProvider,
    SmartConnectionManager,
    ConnectionLifecycleManager,
    ConnectionCache,
    AutoCleanupManager,
    ConnectionPoolOptimizer,
  ],
})
export class DatabaseModule {}
