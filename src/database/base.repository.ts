import {
  Connection,
  Model,
  Document,
  FilterQuery,
  UpdateQuery,
} from 'mongoose';

export abstract class BaseRepository<T extends Document> {
  protected model: Model<T>;

  constructor(connection: Connection, modelName: string, schema: any) {
    this.model = connection.model<T>(modelName, schema);
  }

  async create(data: Partial<T>): Promise<T> {
    const document = new this.model(data);
    return await document.save();
  }

  async findById(id: string): Promise<T | null> {
    if (!id || id === 'undefined' || id === 'null') {
      throw new Error('Invalid ID provided to findById');
    }
    return await this.model.findById(id).exec();
  }

  async findOne(filter: FilterQuery<T>): Promise<T | null> {
    return await this.model.findOne(filter).exec();
  }

  async find(filter: FilterQuery<T> = {}): Promise<T[]> {
    return await this.model.find(filter).exec();
  }

  async findByIdAndUpdate(
    id: string,
    update: UpdateQuery<T>,
    options: any = { new: true }
  ): Promise<T | null> {
    if (!id || id === 'undefined' || id === 'null') {
      throw new Error('Invalid ID provided to findByIdAndUpdate');
    }
    return (await this.model
      .findByIdAndUpdate(id, update, options)
      .exec()) as T | null;
  }

  async findOneAndUpdate(
    filter: FilterQuery<T>,
    update: UpdateQuery<T>,
    options: any = { new: true }
  ): Promise<T | null> {
    return (await this.model
      .findOneAndUpdate(filter, update, options)
      .exec()) as unknown as T | null;
  }

  async findByIdAndDelete(id: string): Promise<T | null> {
    if (!id || id === 'undefined' || id === 'null') {
      throw new Error('Invalid ID provided to findByIdAndDelete');
    }
    return await this.model.findByIdAndDelete(id).exec();
  }

  async deleteOne(filter: FilterQuery<T>): Promise<boolean> {
    const result = await this.model.deleteOne(filter).exec();
    return result.deletedCount > 0;
  }

  async count(filter: FilterQuery<T> = {}): Promise<number> {
    return await this.model.countDocuments(filter).exec();
  }

  async exists(filter: FilterQuery<T>): Promise<boolean> {
    const result = await this.model.exists(filter).exec();
    return result !== null;
  }
}
