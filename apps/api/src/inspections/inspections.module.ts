import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { InspectionsController } from './inspections.controller';
import { InspectionsService } from './inspections.service';

@Module({
  imports: [PrismaModule],
  controllers: [InspectionsController],
  providers: [
    InspectionsService,
    {
      provide: 'MediaService',
      useValue: null,
    },
  ],
  exports: [InspectionsService],
})
export class InspectionsModule {}
