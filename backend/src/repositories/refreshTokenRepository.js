import { RefreshToken } from '../models/index.js';

class RefreshTokenRepository {
  async findToken(token) {
    return RefreshToken.findOne({ where: { token, revoked: false } });
  }

  async createToken(userId, token, expiresAt) {
    return RefreshToken.create({ userId, token, expiresAt });
  }

  async revokeToken(token) {
    return RefreshToken.update({ revoked: true }, { where: { token } });
  }

  async revokeUserTokens(userId) {
    return RefreshToken.update({ revoked: true }, { where: { userId } });
  }
}

export default new RefreshTokenRepository();
