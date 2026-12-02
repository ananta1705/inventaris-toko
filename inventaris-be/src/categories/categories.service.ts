import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.category.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: { select: { products: true } },
      },
    });
  }

  async create(dto: CreateCategoryDto) {
    const trimmedName = dto.name.trim();
    if (!trimmedName) {
      throw new BadRequestException('Nama kategori tidak boleh kosong');
    }

    const existing = await this.prisma.category.findUnique({
      where: { name: trimmedName },
    });
    if (existing) {
      throw new ConflictException('Kategori sudah ada');
    }

    return this.prisma.category.create({
      data: { name: trimmedName },
      include: {
        _count: { select: { products: true } },
      },
    });
  }

  async remove(id: string) {
    const category = await this.prisma.category.findUnique({
      where: { id },
      include: { _count: { select: { products: true } } },
    });
    if (!category) {
      throw new NotFoundException('Kategori tidak ditemukan');
    }
    if (category._count.products > 0) {
      throw new ConflictException('Kategori masih digunakan oleh produk');
    }

    await this.prisma.category.delete({ where: { id } });
  }
}
