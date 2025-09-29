import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DatabaseService } from './database.service';
import { Tenant } from '../entities/tenant.entity';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: process.env.MASTER_DB_HOST || 'localhost',
      port: parseInt(process.env.MASTER_DB_PORT) || 5432,
      username: process.env.MASTER_DB_USERNAME || 'postgres',
      password: process.env.MASTER_DB_PASSWORD || 'Welcome110',
      database: process.env.MASTER_DB_NAME || 'master_db',
      entities: [Tenant],
      synchronize: process.env.NODE_ENV !== 'production',
      logging: false,
    }),
  ],
  providers: [DatabaseService],
  exports: [DatabaseService],
})
export class DatabaseModule {}
