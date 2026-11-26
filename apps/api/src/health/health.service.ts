import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface HealthCheckResult {
  status: 'UP' | 'DOWN';
  timestamp: string;
  services: {
    database: 'UP' | 'DOWN';
  };
}

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(private readonly prisma: PrismaService) {}

  async check(): Promise<HealthCheckResult> {
    const timestamp = new Date().toISOString();
    try {
      // Kiểm tra kết nối cơ sở dữ liệu bằng truy vấn kiểm tra kết nối
      await this.prisma.$queryRaw`SELECT 1`;
      return {
        status: 'UP',
        timestamp,
        services: {
          database: 'UP',
        },
      };
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Unknown database error';
      this.logger.warn(`Health check failure: database connection unavailable (${errorMsg})`);
      throw new ServiceUnavailableException({
        code: 'DATABASE_UNAVAILABLE',
        message: 'Database connection failed or not ready',
        details: {
          database: 'DOWN',
        },
      });
    }
  }
}
