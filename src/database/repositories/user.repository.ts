import { Injectable } from '@nestjs/common';
import { Connection } from 'mongoose';
import { BaseRepository } from '../base.repository';
import { User, UserDocument, UserSchema } from '../../entities/user.entity';

@Injectable()
export class UserRepository extends BaseRepository<UserDocument> {
  constructor(connection: Connection) {
    super(connection, 'User', UserSchema);
  }

  async findByEmail(email: string): Promise<User | null> {
    return await this.findOne({ email });
  }

  async findActiveUsers(): Promise<User[]> {
    return await this.find({ isActive: true });
  }

  async findUsersWithOrders(): Promise<User[]> {
    return await this.model.find().populate('orders').exec();
  }

  async findUserWithOrdersById(id: string): Promise<User | null> {
    if (!id || id === 'undefined' || id === 'null') {
      throw new Error('Invalid ID provided to findUserWithOrdersById');
    }
    return await this.model.findById(id).populate('orders').exec();
  }
}
