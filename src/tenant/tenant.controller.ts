import { Controller, Get, Post, Put, Delete, Body, Param, Query } from '@nestjs/common';
import { TenantService } from './tenant.service';
import { Tenant } from '../entities/tenant.entity';

@Controller('tenants')
export class TenantController {
  constructor(private readonly tenantService: TenantService) {}

  @Post()
  async createTenant(@Body() tenantData: Partial<Tenant>) {
    return await this.tenantService.createTenant(tenantData);
  }

  @Get()
  async getAllTenants() {
    return await this.tenantService.getAllTenants();
  }

  @Get(':id')
  async getTenant(@Param('id') id: string) {
    return await this.tenantService.getTenantByDomain(id);
  }

  @Put(':id')
  async updateTenant(@Param('id') id: string, @Body() updateData: Partial<Tenant>) {
    return await this.tenantService.updateTenant(id, updateData);
  }

  @Delete(':id')
  async deleteTenant(@Param('id') id: string) {
    await this.tenantService.deleteTenant(id);
    return { message: 'Tenant deleted successfully' };
  }

  @Put(':id/activate')
  async activateTenant(@Param('id') id: string) {
    return await this.tenantService.activateTenant(id);
  }

  @Put(':id/deactivate')
  async deactivateTenant(@Param('id') id: string) {
    return await this.tenantService.deactivateTenant(id);
  }
}
