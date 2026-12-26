import { BadRequestException, Injectable } from '@nestjs/common';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { randomUUID } from 'node:crypto';

@Injectable()
export class LocalFileStorageService {
  private readonly uploadDirectory = join(process.cwd(), 'uploads');

  async saveEmployeePhoto(
    companyId: string,
    employeeId: string,
    file: Express.Multer.File,
  ): Promise<string> {
    const extension = this.getExtension(file.mimetype);

    if (!extension) {
      throw new BadRequestException('Unsupported image type');
    }

    const directory = join(
      this.uploadDirectory,
      'companies',
      companyId,
      'employees',
      employeeId,
    );

    await mkdir(directory, {
      recursive: true,
    });

    const filename = `${randomUUID()}${extension}`;

    const filePath = join(directory, filename);

    await writeFile(filePath, file.buffer);

    return `/uploads/companies/${companyId}/employees/${employeeId}/${filename}`;
  }

  async saveCompanyLogo(
    companyId: string,
    file: Express.Multer.File,
  ): Promise<string> {
    const extension = this.getExtension(file.mimetype);
    if (!extension) {
      throw new BadRequestException('Unsupported image type');
    }

    const directory = join(this.uploadDirectory, 'companies', companyId, 'logo');
    await mkdir(directory, { recursive: true });

    const filename = `${randomUUID()}${extension}`;
    await writeFile(join(directory, filename), file.buffer);

    return `/uploads/companies/${companyId}/logo/${filename}`;
  }

  async deleteFile(fileUrl: string | null): Promise<void> {
    if (!fileUrl || !fileUrl.startsWith('/uploads/')) {
      return;
    }

    const relativePath = fileUrl.replace(/^\/uploads\//, '');

    const filePath = join(this.uploadDirectory, relativePath);

    try {
      await unlink(filePath);
    } catch {
      // Ignore missing files.
    }
  }

  private getExtension(mimetype: string): string | null {
    switch (mimetype) {
      case 'image/jpeg':
        return '.jpg';

      case 'image/png':
        return '.png';

      case 'image/webp':
        return '.webp';

      default:
        return null;
    }
  }
}
