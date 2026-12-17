import { Request } from 'express';
import { BaseController } from '../../controllers/base.controller.js';
import { RoleService } from './roles.service.js';

export class RoleController extends BaseController {
  private roleService = new RoleService();

  getAll = this.handleRequest(async () => {
    return await this.roleService.getAll();
  });

  getById = this.handleRequest(async (req: Request) => {
    return await this.roleService.getById(this.getParam(req, 'id'));
  });

  create = this.handleRequest(async (req: Request) => {
    return await this.roleService.create(req.body);
  });

  update = this.handleRequest(async (req: Request) => {
    return await this.roleService.update(this.getParam(req, 'id'), req.body);
  });

  delete = this.handleRequest(async (req: Request) => {
    return await this.roleService.delete(this.getParam(req, 'id'));
  });

  updatePermissions = this.handleRequest(async (req: Request) => {
    const { permissionIds } = req.body;
    return await this.roleService.updatePermissions(this.getParam(req, 'id'), permissionIds);
  });
}
