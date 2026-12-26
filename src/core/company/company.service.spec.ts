import { EmailService } from '../email/email.service.js';
import { LocalFileStorageService } from '../../common/storage/local-file.storage.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ReservedSlugService } from './services/reserved-slug.service.js';
import { ProtectedTermService } from './services/protected-term.service.js';
import { CompanyService } from './company.service.js';
import { vi } from 'vitest';

describe('CompanyService logo replacement', () => {
  const prisma = {
    company: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  };
  const fileStorage = {
    saveCompanyLogo: vi.fn(),
    deleteFile: vi.fn(),
  };
  const service = new CompanyService(
    prisma as unknown as PrismaService,
    {} as ReservedSlugService,
    {} as ProtectedTermService,
    fileStorage as unknown as LocalFileStorageService,
    {} as EmailService,
  );
  const logoFile = {
    mimetype: 'image/png',
    buffer: Buffer.from('test image'),
  } as Express.Multer.File;

  beforeEach(() => {
    vi.clearAllMocks();
    prisma.company.findUnique.mockResolvedValue({
      id: 'company-id',
      logoUrl: '/uploads/companies/company-id/logo/old.png',
    });
    fileStorage.saveCompanyLogo.mockResolvedValue(
      '/uploads/companies/company-id/logo/new.png',
    );
    fileStorage.deleteFile.mockResolvedValue(undefined);
  });

  it('updates the database before removing the previous logo', async () => {
    prisma.company.update.mockResolvedValue({
      id: 'company-id',
      name: 'Company',
      logoUrl: '/uploads/companies/company-id/logo/new.png',
      updatedAt: new Date(),
    });

    await service.updateLogo('company-id', logoFile);

    expect(prisma.company.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'company-id' },
        data: { logoUrl: '/uploads/companies/company-id/logo/new.png' },
      }),
    );
    expect(fileStorage.deleteFile).toHaveBeenCalledWith(
      '/uploads/companies/company-id/logo/old.png',
    );
    expect(prisma.company.update.mock.invocationCallOrder[0]).toBeLessThan(
      fileStorage.deleteFile.mock.invocationCallOrder[0],
    );
  });

  it('removes the newly saved file and keeps the old logo if the update fails', async () => {
    const updateError = new Error('Database update failed');
    prisma.company.update.mockRejectedValue(updateError);

    await expect(service.updateLogo('company-id', logoFile)).rejects.toBe(
      updateError,
    );

    expect(fileStorage.deleteFile).toHaveBeenCalledWith(
      '/uploads/companies/company-id/logo/new.png',
    );
    expect(fileStorage.deleteFile).not.toHaveBeenCalledWith(
      '/uploads/companies/company-id/logo/old.png',
    );
  });
});
