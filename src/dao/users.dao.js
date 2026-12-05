import { User } from '../models/User.js';

export const usersDao = {
  findByEmail(email) {
    return User.exists({ email });
  },
  findById(id) {
    return User.findById(id).select('email role');
  },
  findCredentialsByEmail(email) {
    return User.findOne({ email }).select('email role +password');
  },
  findAll() {
    return User.find().select('first_name last_name email role');
  },
  updateRole(id, role) {
    return User.findByIdAndUpdate(id, { role }, { new: true, runValidators: true }).select(
      'first_name last_name email role'
    );
  },
  create(user) {
    return User.create(user);
  }
};
