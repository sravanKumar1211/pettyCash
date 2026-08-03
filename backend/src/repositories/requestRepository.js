import { PettyCashRequest, User, RequestAuditLog, Cheque } from '../models/index.js';

class RequestRepository {
  async findById(id) {
    return PettyCashRequest.findByPk(id, {
      include: [
        { model: User, as: 'requester', attributes: ['id', 'name', 'email', 'role'] },
        { model: User, as: 'principal', attributes: ['id', 'name', 'email'] },
        { model: User, as: 'finance', attributes: ['id', 'name', 'email'] },
        {
          model: RequestAuditLog,
          as: 'auditLogs',
          include: [{ model: User, as: 'actor', attributes: ['id', 'name', 'role'] }],
        },
        {
          model: Cheque,
          as: 'cheque',
        },
      ],
      order: [[{ model: RequestAuditLog, as: 'auditLogs' }, 'createdAt', 'ASC']],
    });
  }

  async findAll(whereClause = {}) {
    return PettyCashRequest.findAll({
      where: whereClause,
      include: [
        { model: User, as: 'requester', attributes: ['id', 'name', 'email', 'role'] },
        { model: User, as: 'principal', attributes: ['id', 'name', 'email'] },
        { model: User, as: 'finance', attributes: ['id', 'name', 'email'] },
        { model: Cheque, as: 'cheque' },
      ],
      order: [['createdAt', 'DESC']],
    });
  }

  async create(requestData, options = {}) {
    return PettyCashRequest.create(requestData, options);
  }

  async update(request, updateData, options = {}) {
    return request.update(updateData, options);
  }
}

export default new RequestRepository();
