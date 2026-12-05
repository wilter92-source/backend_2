import { CurrentUserDTO } from '../dto/current-user.dto.js';
import { usersService } from '../services/users.service.js';

export async function getUsers(req, res, next) {
  try {
    const users = await usersService.list();
    res
      .status(200)
      .json({ status: 'success', payload: users.map((user) => new CurrentUserDTO(user)) });
  } catch (error) {
    next(error);
  }
}

export async function updateUserRole(req, res, next) {
  try {
    const user = await usersService.updateRole(req.user.id, req.params.id, req.body?.role);
    res.status(200).json({ status: 'success', payload: new CurrentUserDTO(user) });
  } catch (error) {
    next(error);
  }
}
