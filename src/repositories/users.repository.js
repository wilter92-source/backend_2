import { usersDao } from '../dao/users.dao.js';

export class UsersRepository {
  constructor(dao) {
    this.dao = dao;
  }

  findByEmail(email) {
    return this.dao.findByEmail(email);
  }

  findById(id) {
    return this.dao.findById(id);
  }

  findCredentialsByEmail(email) {
    return this.dao.findCredentialsByEmail(email);
  }

  findAll() {
    return this.dao.findAll();
  }

  updateRole(id, role) {
    return this.dao.updateRole(id, role);
  }

  create(user) {
    return this.dao.create(user);
  }
}

export const usersRepository = new UsersRepository(usersDao);
