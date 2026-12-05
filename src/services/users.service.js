import { roles } from '../config/roles.js';
import { usersRepository } from '../repositories/users.repository.js';
import { HttpError } from '../utils/HttpError.js';
import { validateObjectId } from '../utils/objectId.js';

export class UsersService {
  constructor(repository) {
    this.repository = repository;
  }

  list() {
    return this.repository.findAll();
  }

  async updateRole(currentUserId, userId, role) {
    validateObjectId(userId);
    if (!roles.includes(role)) throw new HttpError(400, 'Rol inválido');
    if (currentUserId === userId.toLowerCase()) {
      throw new HttpError(403, 'No puedes cambiar tu propio rol');
    }

    const user = await this.repository.updateRole(userId, role);
    if (!user) throw new HttpError(404, 'Usuario no encontrado');
    return user;
  }
}

export const usersService = new UsersService(usersRepository);
