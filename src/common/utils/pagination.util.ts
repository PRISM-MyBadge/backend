import { ConfigService } from '@nestjs/config';

export interface PaginationOptions {
  page: number;
  limit: number;
  skip: number;
}

export function getPagination(
  configService: ConfigService,
  page?: number,
  limit?: number,
): PaginationOptions {
  const defaultPage = configService.getOrThrow<number>(
    'PAGINATION_DEFAULT_PAGE',
  );

  const defaultLimit = configService.getOrThrow<number>(
    'PAGINATION_DEFAULT_LIMIT',
  );

  const maxLimit = configService.getOrThrow<number>('PAGINATION_MAX_LIMIT');

  const normalizedPage = page ?? defaultPage;

  const normalizedLimit = Math.min(limit ?? defaultLimit, maxLimit);

  return {
    page: normalizedPage,
    limit: normalizedLimit,
    skip: (normalizedPage - 1) * normalizedLimit,
  };
}
