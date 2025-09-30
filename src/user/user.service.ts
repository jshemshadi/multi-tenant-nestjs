import { Injectable } from '@nestjs/common';
import { Connection } from 'mongoose';
import { User } from '../entities/user.entity';
import { UserRepository } from '../database/repositories/user.repository';
import { RepositoryFactory } from '../database/repositories/repository.factory';

@Injectable()
export class UserService {
  constructor(private readonly repositoryFactory: RepositoryFactory) {}

  async createUser(
    connection: Connection,
    userData: Partial<User>
  ): Promise<User> {
    const userRepository =
      this.repositoryFactory.createUserRepository(connection);
    return await userRepository.create(userData);
  }

  async getAllUsers(connection: Connection): Promise<User[]> {
    const userRepository =
      this.repositoryFactory.createUserRepository(connection);
    return await userRepository.findUsersWithOrders();
  }

  async getUserById(connection: Connection, id: string): Promise<User | null> {
    const userRepository =
      this.repositoryFactory.createUserRepository(connection);
    return await userRepository.findUserWithOrdersById(id);
  }

  async getUserByEmail(
    connection: Connection,
    email: string
  ): Promise<User | null> {
    const userRepository =
      this.repositoryFactory.createUserRepository(connection);
    return await userRepository.findByEmail(email);
  }

  async updateUser(
    connection: Connection,
    id: string,
    updateData: Partial<User>
  ): Promise<User | null> {
    const userRepository =
      this.repositoryFactory.createUserRepository(connection);
    return await userRepository.findByIdAndUpdate(id, updateData);
  }

  async deleteUser(connection: Connection, id: string): Promise<void> {
    const userRepository =
      this.repositoryFactory.createUserRepository(connection);
    await userRepository.findByIdAndDelete(id);
  }

  async getActiveUsers(connection: Connection): Promise<User[]> {
    const userRepository =
      this.repositoryFactory.createUserRepository(connection);
    return await userRepository.findActiveUsers();
  }
}
