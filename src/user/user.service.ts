import { Injectable } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { User } from '../entities/user.entity';

@Injectable()
export class UserService {
  async createUser(dataSource: DataSource, userData: Partial<User>): Promise<User> {
    const userRepository = dataSource.getRepository(User);
    const user = userRepository.create(userData);
    return await userRepository.save(user);
  }

  async getAllUsers(dataSource: DataSource): Promise<User[]> {
    const userRepository = dataSource.getRepository(User);
    return await userRepository.find({
      relations: ['orders'],
    });
  }

  async getUserById(dataSource: DataSource, id: string): Promise<User | null> {
    const userRepository = dataSource.getRepository(User);
    return await userRepository.findOne({
      where: { id },
      relations: ['orders'],
    });
  }

  async getUserByEmail(dataSource: DataSource, email: string): Promise<User | null> {
    const userRepository = dataSource.getRepository(User);
    return await userRepository.findOne({ where: { email } });
  }

  async updateUser(dataSource: DataSource, id: string, updateData: Partial<User>): Promise<User | null> {
    const userRepository = dataSource.getRepository(User);
    await userRepository.update(id, updateData);
    return await this.getUserById(dataSource, id);
  }

  async deleteUser(dataSource: DataSource, id: string): Promise<void> {
    const userRepository = dataSource.getRepository(User);
    await userRepository.delete(id);
  }

  async getActiveUsers(dataSource: DataSource): Promise<User[]> {
    const userRepository = dataSource.getRepository(User);
    return await userRepository.find({
      where: { isActive: true },
      relations: ['orders'],
    });
  }
}
