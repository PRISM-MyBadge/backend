import { Global, Module } from '@nestjs/common';

import { LocalFileStorageService } from './storage/local-file.storage.js';

@Global()
@Module({
  providers: [LocalFileStorageService],
  exports: [LocalFileStorageService],
})
export class CommonModule {}
