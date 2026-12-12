import { Module } from '@nestjs/common';
import { CollecteurService } from './collecteur.service.js';

@Module({
  providers: [CollecteurService],
})
export class CollecteurModule {}