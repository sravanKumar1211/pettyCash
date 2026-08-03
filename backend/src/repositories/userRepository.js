import { User } from '../models/index.js';

class UserRepository {
  async findById(id) {
    return User.findByPk(id);
  }

  async findByEmail(email) {
    return User.findOne({ where: { email } });
  }

  async findByVerificationToken(token) {
    return User.findOne({ where: { verificationToken: token } });
  }

  async findByResetToken(token) {
    return User.findOne({ where: { resetPasswordToken: token } });
  }

  async create(userData) {
    return User.create(userData);
  }

  async update(user, updateData) {
    return user.update(updateData);
  }
}

export default new UserRepository();
