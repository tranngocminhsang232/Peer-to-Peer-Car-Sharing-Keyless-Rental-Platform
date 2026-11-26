import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ServiceUnavailableException } from '@nestjs/common';
import { HealthService } from './health.service';
import type { PrismaService } from '../prisma/prisma.service';

describe('HealthService (Unit) - M4-F06 Readiness & Health Check', () => {
  it('1. should return UP when database connection is healthy', async () => {
    const mockPrisma = {
      $queryRaw: async () => [{ 1: 1 }],
    } as unknown as PrismaService;

    const service = new HealthService(mockPrisma);
    const result = await service.check();

    assert.equal(result.status, 'UP');
    assert.equal(result.services.database, 'UP');
    assert.ok(result.timestamp);
  });

  it('2. should throw ServiceUnavailableException when database query fails', async () => {
    const mockPrisma = {
      $queryRaw: async () => {
        throw new Error('Connection terminated unexpectedly');
      },
    } as unknown as PrismaService;

    const service = new HealthService(mockPrisma);

    await assert.rejects(
      async () => service.check(),
      (err: unknown) => {
        assert.ok(err instanceof ServiceUnavailableException);
        const res = err.getResponse() as Record<string, unknown>;
        assert.equal(res.code, 'DATABASE_UNAVAILABLE');
        assert.deepEqual(res.details, { database: 'DOWN' });
        return true;
      },
    );
  });
});
