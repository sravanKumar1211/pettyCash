class UserDto {
  constructor(user) {
    this.id = user.id;
    this.name = user.name;
    this.email = user.email;
    this.role = user.role;
    this.isVerified = user.isVerified;
    this.createdAt = user.createdAt;
  }

  static render(user) {
    if (!user) return null;
    return new UserDto(user);
  }
}

export default UserDto;
