import { Module } from '@nestjs/common';
import { AlertesService } from './alertes.service.js';

@Module({
  providers: [AlertesService],
})
export class AlertesModule {}