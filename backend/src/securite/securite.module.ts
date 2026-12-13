import { Global, Module } from '@nestjs/common';
import { ChiffrementService } from './chiffrement.service.js';

@Global()
@Module({
  providers: [ChiffrementService],
  exports: [ChiffrementService],
})
export class SecuriteModule {}