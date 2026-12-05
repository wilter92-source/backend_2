export class CurrentUserDTO {
  constructor(user) {
    this.id = String(user._id);
    this.first_name = user.first_name;
    this.last_name = user.last_name;
    this.email = user.email;
    this.role = user.role;
  }
}
