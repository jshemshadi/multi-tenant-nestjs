import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Tenant, TenantDocument } from '../entities/tenant.entity';
import { RedisService } from '../redis/redis.service';
import { DatabaseService } from '../database/database.service';
import { TenantRepository } from '../database/repositories/tenant.repository';
import { RepositoryFactory } from '../database/repositories/repository.factory';

@Injectable()
export class TenantService {
  constructor(
    @InjectModel(Tenant.name)
    private readonly tenantModel: Model<TenantDocument>,
    private readonly redisService: RedisService,
    private readonly databaseService: DatabaseService,
    private readonly repositoryFactory: RepositoryFactory
  ) {}

  async createTenant(tenantData: Partial<Tenant>): Promise<Tenant> {
    const tenant = new this.tenantModel(tenantData);
    const savedTenant = await tenant.save();

    // Cache tenant configuration in Redis
    const tenantConfig = JSON.stringify({
      id: savedTenant._id.toString(),
      domain: savedTenant.domain,
      databaseUrl: savedTenant.databaseUrl,
      settings: savedTenant.settings,
    });

    // Cache by both ID and domain
    await this.redisService.set(
      `tenant:id:${savedTenant._id}`,
      tenantConfig,
      3600
    );
    await this.redisService.set(
      `tenant:domain:${savedTenant.domain}`,
      tenantConfig,
      3600
    );

    return savedTenant;
  }

  async getTenantByDomain(domain: string): Promise<Tenant | null> {
    return await this.tenantModel.findOne({ domain }).exec();
  }

  async getAllTenants(): Promise<Tenant[]> {
    return await this.tenantModel.find().exec();
  }

  async updateTenant(id: string, updateData: Partial<Tenant>): Promise<Tenant> {
    const updatedTenant = await this.tenantModel
      .findByIdAndUpdate(id, updateData, { new: true })
      .exec();

    if (updatedTenant) {
      // Update Redis cache
      const tenantConfig = JSON.stringify({
        id: updatedTenant._id.toString(),
        domain: updatedTenant.domain,
        databaseUrl: updatedTenant.databaseUrl,
        settings: updatedTenant.settings,
      });

      // Update both ID and domain cache
      await this.redisService.set(
        `tenant:id:${updatedTenant._id}`,
        tenantConfig,
        3600
      );
      await this.redisService.set(
        `tenant:domain:${updatedTenant.domain}`,
        tenantConfig,
        3600
      );
    }

    return updatedTenant!;
  }

  async deleteTenant(id: string): Promise<void> {
    const tenant = await this.tenantModel.findById(id).exec();
    if (tenant) {
      // Remove from Redis cache
      await this.redisService.del(`tenant:id:${tenant._id}`);
      await this.redisService.del(`tenant:domain:${tenant.domain}`);

      // Close database connection
      await this.databaseService.closeConnection(id);

      // Delete from database
      await this.tenantModel.findByIdAndDelete(id).exec();
    }
  }

  async activateTenant(id: string): Promise<Tenant> {
    return await this.updateTenant(id, { isActive: true });
  }

  async deactivateTenant(id: string): Promise<Tenant> {
    return await this.updateTenant(id, { isActive: false });
  }
}
