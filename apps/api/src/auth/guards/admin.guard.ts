import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../decorators/current-user.decorator';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    const user = request.user?.id
      ? await this.prisma.user.findUnique({
          where: { id: request.user.id },
          select: { isAdmin: true },
        })
      : null;
    if (!user?.isAdmin)
      throw new ForbiddenException({
        code: 'ADMIN_REQUIRED',
        message: 'Chỉ quản trị viên được thực hiện thao tác này.',
      });
    return true;
  }
}
