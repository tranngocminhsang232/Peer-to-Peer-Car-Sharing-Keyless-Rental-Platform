import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { CarType, Transmission, VehicleStatus } from '@prisma/client';
import { OwnerVehiclesService } from './owner-vehicles.service';
import { CreateVehicleDto, normalizePlate } from './dto/owner-vehicle.dto';

describe('OwnerVehiclesService (Unit) - G1-04', () => {
  it('creates a draft with normalized plate, deduplicated amenities and ordered verified photos', async () => {
    let stored: any;
    let amenities: any[] = [];
    let photos: any[] = [];
    const fake: any = {
      vehicle: {
        findUnique: async () => null,
        create: async ({ data }: any) => {
          stored = { ...data, id: 'new-car', createdAt: new Date(), updatedAt: new Date() };
          return stored;
        },
        findUniqueOrThrow: async () => ({
          ...stored,
          amenities: amenities.map((a) => ({ amenityCode: a.amenityCode })),
          photos,
        }),
      },
      mediaObject: {
        findMany: async () => [{ id: 'first' }, { id: 'second' }],
        updateMany: async () => ({ count: 2 }),
      },
      vehicleAmenity: {
        createMany: async ({ data }: any) => {
          amenities = data;
        },
      },
      vehiclePhoto: {
        createMany: async ({ data }: any) => {
          photos = data;
        },
      },
      $transaction: async (work: any) => work(fake),
    };
    const result = await new OwnerVehiclesService(fake).createVehicle('owner', {
      brand: ' Toyota ',
      model: ' Vios ',
      year: 2024,
      licensePlate: '51k-123.45',
      city: 'Hà Nội',
      pickupAddress: ' Test address ',
      carType: CarType.SEDAN,
      transmission: Transmission.AUTO,
      seats: 5,
      description: 'Family car for regression testing',
      pricePerDayVnd: 800000,
      amenities: ['GPS', 'GPS'],
      photoMediaIds: ['second', 'first'],
    });
    assert.equal(result.status, VehicleStatus.DRAFT);
    assert.equal(result.plateNormalized, '51K-12345');
    assert.deepEqual(result.amenities, ['GPS']);
    assert.deepEqual(result.photos, [
      { mediaId: 'second', position: 0 },
      { mediaId: 'first', position: 1 },
    ]);
    assert.equal(stored.pricePerDayVnd, 800000n);
    assert.equal(result.brand, 'Toyota');
  });

  it('edits a vehicle without losing omitted fields and replaces explicitly supplied photo order', async () => {
    const stored: any = {
      id: 'car',
      ownerId: 'owner',
      brand: 'Toyota',
      model: 'Vios',
      year: 2024,
      plateNormalized: '51K-12345',
      pricePerDayVnd: 800000n,
      status: VehicleStatus.DRAFT,
      version: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    let photos: any[] = [{ mediaId: 'old', position: 0 }];
    let amenities: any[] = [{ amenityCode: 'GPS' }];
    const fake: any = {
      vehicle: {
        findUnique: async () => stored,
        update: async ({ data }: any) => {
          Object.assign(stored, data, { version: stored.version + data.version.increment });
        },
        findUniqueOrThrow: async () => ({ ...stored, photos, amenities }),
      },
      vehiclePhoto: {
        deleteMany: async () => {
          photos = [];
        },
        createMany: async ({ data }: any) => {
          photos = data;
        },
      },
      vehicleAmenity: {
        deleteMany: async () => {
          amenities = [];
        },
        createMany: async ({ data }: any) => {
          amenities = data;
        },
      },
      mediaObject: {
        findMany: async () => [{ id: 'new' }],
        updateMany: async () => ({ count: 1 }),
      },
      $transaction: async (work: any) => work(fake),
    };
    const service = new OwnerVehiclesService(fake);
    const edited = await service.updateVehicle('car', 'owner', {
      model: ' Updated ',
      pricePerDayVnd: 900000,
      photoMediaIds: ['new'],
      amenities: ['BLUETOOTH', 'BLUETOOTH'],
    });
    assert.equal(edited.brand, 'Toyota');
    assert.equal(edited.model, 'Updated');
    assert.equal(edited.pricePerDayVnd, 900000);
    assert.equal(edited.version, 2);
    assert.deepEqual(edited.photos, [{ mediaId: 'new', position: 0 }]);
    assert.deepEqual(edited.amenities, ['BLUETOOTH']);
    fake.$transaction = async () => assert.fail('Other owners must not write vehicle data');
    await assert.rejects(
      service.updateVehicle('car', 'other-owner', { pricePerDayVnd: 1 }),
      ForbiddenException,
    );
  });

  it('returns each vehicle uploaded cover instead of an assumed static filename', async () => {
    const now = new Date();
    const base = { pricePerDayVnd: 800000n, createdAt: now, updatedAt: now };
    const fakePrisma = {
      vehicle: {
        findMany: async () => [
          {
            ...base,
            id: 'a',
            photos: [
              {
                mediaId: 'photo-a',
                position: 0,
                media: {
                  state: 'VERIFIED',
                  finalKey: 'finalized/vehicle_photo/photo-a.png',
                  stagingKey: 'staging/photo-a.png',
                },
              },
            ],
          },
          {
            ...base,
            id: 'b',
            photos: [
              {
                mediaId: 'photo-b',
                position: 0,
                media: {
                  state: 'VERIFIED',
                  finalKey: 'finalized/vehicle_photo/photo-b.jpg',
                  stagingKey: 'staging/photo-b.jpg',
                },
              },
            ],
          },
          { ...base, id: 'empty', photos: [] },
          {
            ...base,
            id: 'pending',
            photos: [
              {
                mediaId: 'pending',
                position: 0,
                media: {
                  state: 'STAGING',
                  finalKey: null,
                  stagingKey: 'staging/pending.png',
                },
              },
            ],
          },
        ],
      },
    } as any;
    const result = await new OwnerVehiclesService(fakePrisma).getOwnerVehicles('owner');
    assert.equal(result[0]?.coverImageUrl, '/api/v1/media/finalized/vehicle_photo/photo-a.png');
    assert.equal(result[1]?.coverImageUrl, '/api/v1/media/finalized/vehicle_photo/photo-b.jpg');
    assert.equal(result[2]?.coverImageUrl, null);
    assert.equal(result[3]?.coverImageUrl, null);
  });

  it('1. normalizePlate correctly standardizes various Vietnamese plate formats', () => {
    assert.equal(normalizePlate('51K-123.45'), '51K-12345');
    assert.equal(normalizePlate('30A 99999'), '30A-99999');
    assert.equal(normalizePlate('51k10001'), '51K-10001');
    assert.equal(normalizePlate('43A-100.12'), '43A-10012');
  });

  it('2. createVehicle rejects duplicate license plate with 409 CONFLICT', async () => {
    const fakePrisma = {
      vehicle: {
        findUnique: async () => ({ id: 'existing-id', plateNormalized: '51K-10001' }),
      },
    } as any;

    const service = new OwnerVehiclesService(fakePrisma);
    const dto: CreateVehicleDto = {
      brand: 'Toyota',
      model: 'Vios',
      year: 2022,
      licensePlate: '51K-100.01',
      city: 'TP. Hồ Chí Minh',
      pickupAddress: '123 Đường Số 1',
      carType: CarType.SEDAN,
      transmission: Transmission.AUTO,
      seats: 5,
      description: 'Xe mới tiết kiệm nhiên liệu.',
      pricePerDayVnd: 800000,
    };

    await assert.rejects(
      async () => service.createVehicle('owner-1', dto),
      (err: any) =>
        err instanceof ConflictException && (err.getResponse() as any).code === 'CONFLICT',
    );
  });

  it('3. createVehicle rejects if photoMediaIds are not verified (400 VALIDATION_ERROR)', async () => {
    const fakePrisma = {
      vehicle: {
        findUnique: async () => null,
      },
      mediaObject: {
        findMany: async () => [], // None verified
      },
    } as any;

    const service = new OwnerVehiclesService(fakePrisma);
    const dto: CreateVehicleDto = {
      brand: 'Toyota',
      model: 'Vios',
      year: 2022,
      licensePlate: '51K-99999',
      city: 'TP. Hồ Chí Minh',
      pickupAddress: '123 Đường Số 1',
      carType: CarType.SEDAN,
      transmission: Transmission.AUTO,
      seats: 5,
      description: 'Xe mới tiết kiệm nhiên liệu.',
      pricePerDayVnd: 800000,
      photoMediaIds: ['50000000-0000-0000-0000-000000000001'],
    };

    await assert.rejects(
      async () => service.createVehicle('owner-1', dto),
      (err: any) =>
        err instanceof BadRequestException &&
        (err.getResponse() as any).code === 'VALIDATION_ERROR',
    );
  });

  it('4. getOwnerVehicleById rejects non-existent vehicle (404 NOT_FOUND)', async () => {
    const fakePrisma = {
      vehicle: {
        findUnique: async () => null,
      },
    } as any;

    const service = new OwnerVehiclesService(fakePrisma);

    await assert.rejects(
      async () => service.getOwnerVehicleById('non-existent-id', 'owner-1'),
      (err: any) => err instanceof NotFoundException,
    );
  });

  it('5. getOwnerVehicleById rejects if requesting user is not owner (403 FORBIDDEN)', async () => {
    const fakePrisma = {
      vehicle: {
        findUnique: async () => ({
          id: 'v-1',
          ownerId: 'owner-real',
        }),
      },
    } as any;

    const service = new OwnerVehiclesService(fakePrisma);

    await assert.rejects(
      async () => service.getOwnerVehicleById('v-1', 'attacker-owner'),
      (err: any) => err instanceof ForbiddenException,
    );
  });

  it('6. publishVehicle rejects if vehicle has 0 photos (422 UNPROCESSABLE_ENTITY)', async () => {
    const fakePrisma = {
      vehicle: {
        findUnique: async () => ({
          id: 'v-1',
          ownerId: 'owner-1',
          status: VehicleStatus.DRAFT,
          photos: [], // 0 photos
        }),
      },
    } as any;

    const service = new OwnerVehiclesService(fakePrisma);

    await assert.rejects(
      async () => service.publishVehicle('v-1', 'owner-1'),
      (err: any) =>
        err instanceof UnprocessableEntityException &&
        (err.getResponse() as any).code === 'PUBLISH_REQUIREMENTS_NOT_MET',
    );
  });

  it('7. publishVehicle updates status to PUBLISHED when vehicle has photos', async () => {
    let updatedStatus: any = null;
    const fakePrisma = {
      vehicle: {
        findUnique: async () => ({
          id: 'v-1',
          ownerId: 'owner-1',
          status: VehicleStatus.DRAFT,
          photos: [{ mediaId: 'm-1', position: 0 }],
        }),
        update: async ({ data }: any) => {
          updatedStatus = data.status;
          return {
            id: 'v-1',
            ownerId: 'owner-1',
            brand: 'Toyota',
            model: 'Vios',
            year: 2022,
            plateNormalized: '51K-10001',
            city: 'TP. Hồ Chí Minh',
            pickupAddress: '123 Đường Số 1',
            carType: CarType.SEDAN,
            transmission: Transmission.AUTO,
            seats: 5,
            description: 'Xe gia đình.',
            pricePerDayVnd: BigInt(800000),
            keylessSupported: false,
            status: data.status,
            version: 2,
            createdAt: new Date(),
            updatedAt: new Date(),
            amenities: [],
            photos: [{ mediaId: 'm-1', position: 0 }],
          };
        },
      },
    } as any;

    const service = new OwnerVehiclesService(fakePrisma);
    const result = await service.publishVehicle('v-1', 'owner-1');

    assert.equal(updatedStatus, VehicleStatus.PUBLISHED);
    assert.equal(result.status, VehicleStatus.PUBLISHED);
    assert.equal(result.version, 2);
  });
});
