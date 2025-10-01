import { Injectable } from '@nestjs/common';
import { Model } from 'mongoose';
import { User, UserDocument } from '../entities/user.entity';
import { DynamicModelProvider } from '../database/dynamic-model.provider';

@Injectable()
export class UserService {
  constructor(private readonly dynamicModelProvider: DynamicModelProvider) {}

  async createUser(userData: Partial<User>): Promise<User> {
    const userModel = this.dynamicModelProvider.getUserModel();
    const user = new userModel(userData);
    return await user.save();
  }

  async getAllUsers(): Promise<User[]> {
    const userModel = this.dynamicModelProvider.getUserModel();
    return await userModel.find().populate('orders').exec();
  }

  async getUserById(id: string): Promise<User | null> {
    const userModel = this.dynamicModelProvider.getUserModel();
    return await userModel.findById(id).populate('orders').exec();
  }

  async getUserByEmail(email: string): Promise<User | null> {
    const userModel = this.dynamicModelProvider.getUserModel();
    return await userModel.findOne({ email }).populate('orders').exec();
  }

  async updateUser(
    id: string,
    updateData: Partial<User>
  ): Promise<User | null> {
    const userModel = this.dynamicModelProvider.getUserModel();
    return await userModel
      .findByIdAndUpdate(id, updateData, { new: true })
      .exec();
  }

  async deleteUser(id: string): Promise<void> {
    const userModel = this.dynamicModelProvider.getUserModel();
    await userModel.findByIdAndDelete(id).exec();
  }

  async getActiveUsers(): Promise<User[]> {
    const userModel = this.dynamicModelProvider.getUserModel();
    return await userModel.find({ isActive: true }).populate('orders').exec();
  }
}
