import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service.js';

import type { CreateEmployeeDto } from './dto/create-employee.dto.js';
import type { ListEmployeeDto } from './dto/list-employee.dto.js';
import type { PaginatedResponse } from '../../common/types/paginated-response.type.js';
import { getPagination } from '../../common/utils/pagination.util.js';
import { UpdateEmployeeDto } from './dto/update-employee.dto.js';
import { EmployeeStatus } from '../../generated/prisma/enums.js';
import { LocalFileStorageService } from '../../common/storage/local-file.storage.js';

@Injectable()
export class EmployeeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly fileStorage: LocalFileStorageService,
  ) {}

  async create(companyId: string, createEmployeeDto: CreateEmployeeDto) {
    const employeeId = createEmployeeDto.employeeId.trim();

    const existingEmployee = await this.prisma.employee.findUnique({
      where: {
        companyId_employeeId: {
          companyId,
          employeeId,
        },
      },
    });

    if (existingEmployee) {
      throw new ConflictException('Employee ID is already in use');
    }

    return this.prisma.employee.create({
      data: {
        companyId,
        employeeId,
        fullName: createEmployeeDto.fullName.trim(),
        department: createEmployeeDto.department.trim(),
        designation: createEmployeeDto.designation.trim(),
        joiningDate: new Date(createEmployeeDto.joiningDate),
      },
      select: {
        id: true,
        employeeId: true,
        fullName: true,
        photoUrl: true,
        department: true,
        designation: true,
        joiningDate: true,
        status: true,
        createdAt: true,
      },
    });
  }

  async findAll(companyId: string, query: ListEmployeeDto) {
    const { page, limit, skip } = getPagination(
      this.configService,
      query.page,
      query.limit,
    );

    const search = query.search?.trim();

    const where = {
      companyId,

      ...(query.status
        ? {
            status: query.status,
          }
        : {}),

      ...(search
        ? {
            OR: [
              {
                employeeId: {
                  contains: search,
                  mode: 'insensitive' as const,
                },
              },
              {
                fullName: {
                  contains: search,
                  mode: 'insensitive' as const,
                },
              },
              {
                department: {
                  contains: search,
                  mode: 'insensitive' as const,
                },
              },
              {
                designation: {
                  contains: search,
                  mode: 'insensitive' as const,
                },
              },
            ],
          }
        : {}),
    };

    const [employees, total] = await this.prisma.$transaction([
      this.prisma.employee.findMany({
        where,
        skip,
        take: limit,
        orderBy: {
          createdAt: 'desc',
        },
        select: {
          id: true,
          employeeId: true,
          fullName: true,
          photoUrl: true,
          department: true,
          designation: true,
          joiningDate: true,
          status: true,
          createdAt: true,
          updatedAt: true,
        },
      }),

      this.prisma.employee.count({
        where,
      }),
    ]);

    return {
      data: employees,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(companyId: string, id: string) {
    const employee = await this.prisma.employee.findFirst({
      where: {
        id,
        companyId,
      },
      select: {
        id: true,
        employeeId: true,
        fullName: true,
        photoUrl: true,
        department: true,
        designation: true,
        joiningDate: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        idCards: {
          where: {
            status: 'ACTIVE',
          },
          select: {
            id: true,
            issueDate: true,
            status: true,
            createdAt: true,
            updatedAt: true,
          },
          orderBy: {
            createdAt: 'desc',
          },
          take: 1,
        },
      },
    });

    if (!employee) {
      throw new NotFoundException('Employee not found');
    }

    const [employeeData] = employee.idCards;

    return {
      id: employee.id,
      employeeId: employee.employeeId,
      fullName: employee.fullName,
      photoUrl: employee.photoUrl,
      department: employee.department,
      designation: employee.designation,
      joiningDate: employee.joiningDate,
      status: employee.status,
      currentCard: employeeData ?? null,
      createdAt: employee.createdAt,
      updatedAt: employee.updatedAt,
    };
  }

  async update(
    companyId: string,
    id: string,
    updateEmployeeDto: UpdateEmployeeDto,
  ) {
    const employee = await this.prisma.employee.findFirst({
      where: {
        id,
        companyId,
      },
    });

    if (!employee) {
      throw new NotFoundException('Employee not found');
    }

    return this.prisma.employee.update({
      where: {
        id,
      },
      data: {
        ...(updateEmployeeDto.fullName !== undefined
          ? {
              fullName: updateEmployeeDto.fullName.trim(),
            }
          : {}),
        ...(updateEmployeeDto.department !== undefined
          ? {
              department: updateEmployeeDto.department.trim(),
            }
          : {}),
        ...(updateEmployeeDto.designation !== undefined
          ? {
              designation: updateEmployeeDto.designation.trim(),
            }
          : {}),
        ...(updateEmployeeDto.joiningDate !== undefined
          ? {
              joiningDate: new Date(updateEmployeeDto.joiningDate),
            }
          : {}),
      },
      select: {
        id: true,
        employeeId: true,
        fullName: true,
        photoUrl: true,
        department: true,
        designation: true,
        joiningDate: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  async changeStatus(companyId: string, id: string) {
    const employee = await this.prisma.employee.findFirst({
      where: {
        id,
        companyId,
      },
      select: {
        id: true,
        status: true,
      },
    });

    if (!employee) {
      throw new NotFoundException('Employee not found');
    }

    const newStatus =
      employee.status === EmployeeStatus.ACTIVE
        ? EmployeeStatus.INACTIVE
        : EmployeeStatus.ACTIVE;

    return this.prisma.employee.update({
      where: {
        id: employee.id,
      },
      data: {
        status: newStatus,
      },
      select: {
        id: true,
        employeeId: true,
        fullName: true,
        photoUrl: true,
        department: true,
        designation: true,
        joiningDate: true,
        status: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  async updatePhoto(companyId: string, id: string, photo: Express.Multer.File) {
    const employee = await this.prisma.employee.findFirst({
      where: {
        id,
        companyId,
      },
      select: {
        id: true,
        photoUrl: true,
      },
    });

    if (!employee) {
      throw new NotFoundException('Employee not found');
    }

    const photoUrl = await this.fileStorage.saveEmployeePhoto(
      companyId,
      id,
      photo,
    );

    try {
      const updatedEmployee = await this.prisma.employee.update({
        where: {
          id: employee.id,
        },
        data: {
          photoUrl,
        },
        select: {
          id: true,
          employeeId: true,
          fullName: true,
          photoUrl: true,
          department: true,
          designation: true,
          joiningDate: true,
          status: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      if (employee.photoUrl) {
        await this.fileStorage.deleteFile(employee.photoUrl);
      }

      return updatedEmployee;
    } catch (error) {
      await this.fileStorage.deleteFile(photoUrl);
      throw error;
    }
  }

  async findIdCards(companyId: string, employeeId: string) {
    const employee = await this.prisma.employee.findFirst({
      where: {
        id: employeeId,
        companyId,
      },
      select: {
        id: true,
      },
    });

    if (!employee) {
      throw new NotFoundException('Employee not found');
    }

    return this.prisma.idCard.findMany({
      where: {
        companyId,
        employeeId,
      },
      select: {
        id: true,
        issueDate: true,
        status: true,
        revokedAt: true,
        revokedReason: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }
}
