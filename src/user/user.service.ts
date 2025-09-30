import { Injectable } from '@nestjs/common';
import { Connection, Model } from 'mongoose';
import { User, UserDocument } from '../entities/user.entity';

@Injectable()
export class UserService {
  async createUser(
    connection: Connection,
    userData: Partial<User>
  ): Promise<User> {
    const UserModel = connection.model<UserDocument>('User');
    const user = new UserModel(userData);
    return await user.save();
  }

  async getAllUsers(connection: Connection): Promise<User[]> {
    const UserModel = connection.model<UserDocument>('User');
    return await UserModel.find().populate('orders').exec();
  }

  async getUserById(connection: Connection, id: string): Promise<User | null> {
    const UserModel = connection.model<UserDocument>('User');
    return await UserModel.findById(id).populate('orders').exec();
  }

  async getUserByEmail(
    connection: Connection,
    email: string
  ): Promise<User | null> {
    const UserModel = connection.model<UserDocument>('User');
    return await UserModel.findOne({ email }).exec();
  }

  async updateUser(
    connection: Connection,
    id: string,
    updateData: Partial<User>
  ): Promise<User | null> {
    const UserModel = connection.model<UserDocument>('User');
    return await UserModel.findByIdAndUpdate(id, updateData, { new: true })
      .populate('orders')
      .exec();
  }

  async deleteUser(connection: Connection, id: string): Promise<void> {
    const UserModel = connection.model<UserDocument>('User');
    await UserModel.findByIdAndDelete(id).exec();
  }

  async getActiveUsers(connection: Connection): Promise<User[]> {
    const UserModel = connection.model<UserDocument>('User');
    return await UserModel.find({ isActive: true }).populate('orders').exec();
  }
}
