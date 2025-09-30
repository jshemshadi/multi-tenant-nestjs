import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { DatabaseService } from './database.service';
import { Tenant, TenantSchema } from '../entities/tenant.entity';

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
  providers: [DatabaseService],
  exports: [DatabaseService],
})
export class DatabaseModule {}
