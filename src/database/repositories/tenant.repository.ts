import { Injectable } from '@nestjs/common';
import { Connection } from 'mongoose';
import { BaseRepository } from '../base.repository';
import {
  Tenant,
  TenantDocument,
  TenantSchema,
} from '../../entities/tenant.entity';

@Injectable()
export class TenantRepository extends BaseRepository<TenantDocument> {
  constructor(connection: Connection) {
    super(connection, 'Tenant', TenantSchema);
  }

  async findByDomain(domain: string): Promise<Tenant | null> {
    return await this.findOne({ domain });
  }

  async findActiveTenants(): Promise<Tenant[]> {
    return await this.find({ isActive: true });
  }
}
