import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Tenant } from '../entities/tenant.entity';
import { RedisService } from '../redis/redis.service';
import { DatabaseService } from '../database/database.service';

@Injectable()
export class TenantService {
  constructor(
    @InjectRepository(Tenant)
    private readonly tenantRepository: Repository<Tenant>,
    private readonly redisService: RedisService,
    private readonly databaseService: DatabaseService,
  ) {}

  async createTenant(tenantData: Partial<Tenant>): Promise<Tenant> {
    const tenant = this.tenantRepository.create(tenantData);
    const savedTenant = await this.tenantRepository.save(tenant);
    
    // Cache tenant configuration in Redis
    const tenantConfig = JSON.stringify({
      id: savedTenant.id,
      domain: savedTenant.domain,
      databaseUrl: savedTenant.databaseUrl,
      settings: savedTenant.settings,
    });
    
    // Cache by both ID and domain
    await this.redisService.set(`tenant:id:${savedTenant.id}`, tenantConfig, 3600);
    await this.redisService.set(`tenant:domain:${savedTenant.domain}`, tenantConfig, 3600);
    
    return savedTenant;
  }

  async getTenantByDomain(domain: string): Promise<Tenant | null> {
    return await this.tenantRepository.findOne({ where: { domain } });
  }

  async getAllTenants(): Promise<Tenant[]> {
    return await this.tenantRepository.find();
  }

  async updateTenant(id: string, updateData: Partial<Tenant>): Promise<Tenant> {
    await this.tenantRepository.update(id, updateData);
    const updatedTenant = await this.tenantRepository.findOne({ where: { id } });
    
    if (updatedTenant) {
      // Update Redis cache
      const tenantConfig = JSON.stringify({
        id: updatedTenant.id,
        domain: updatedTenant.domain,
        databaseUrl: updatedTenant.databaseUrl,
        settings: updatedTenant.settings,
      });
      
      // Update both ID and domain cache
      await this.redisService.set(`tenant:id:${updatedTenant.id}`, tenantConfig, 3600);
      await this.redisService.set(`tenant:domain:${updatedTenant.domain}`, tenantConfig, 3600);
    }
    
    return updatedTenant!;
  }

  async deleteTenant(id: string): Promise<void> {
    const tenant = await this.tenantRepository.findOne({ where: { id } });
    if (tenant) {
      // Remove from Redis cache
      await this.redisService.del(`tenant:id:${tenant.id}`);
      await this.redisService.del(`tenant:domain:${tenant.domain}`);
      
      // Close database connection
      await this.databaseService.closeConnection(id);
      
      // Delete from database
      await this.tenantRepository.delete(id);
    }
  }

  async activateTenant(id: string): Promise<Tenant> {
    return await this.updateTenant(id, { isActive: true });
  }

  async deactivateTenant(id: string): Promise<Tenant> {
    return await this.updateTenant(id, { isActive: false });
  }
}
