import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { QueryProductDto } from './dto/query-product.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';

const DEFAULT_TAKE = 20;

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(query: QueryProductDto) {
    return this.prisma.product.findMany({
      where: {
        categoryId: query.categoryId,
        name: query.search
          ? { contains: query.search, mode: 'insensitive' }
          : undefined,
        // lowStock disaring di basis data: stock <= minStock (bandingkan 2 kolom)
        stock: query.lowStock
          ? { lte: this.prisma.product.fields.minStock }
          : undefined,
      },
      include: { category: true },
      // Opsi 12.6.2: ambil kolom seperlunya. HATI-HATI: form edit di frontend
      // memakai description & categoryId, jangan dihilangkan.
      // select: {
      //   id: true, name: true, sku: true, description: true, price: true,
      //   stock: true, minStock: true, categoryId: true,
      //   createdAt: true, updatedAt: true,
      //   category: { select: { id: true, name: true } },
      // },
      orderBy: { createdAt: 'desc' },
      skip: query.skip ?? 0,
      take: query.take ?? DEFAULT_TAKE,
    });
  }

  async findOne(id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: { category: true },
    });
    if (!product) {
      throw new NotFoundException('Produk tidak ditemukan');
    }
    return product;
  }

  async create(dto: CreateProductDto) {
    const trimmedName = dto.name.trim();
    if (!trimmedName) {
      throw new BadRequestException('Nama produk tidak boleh kosong');
    }

    try {
      return await this.prisma.product.create({
        data: {
          name: trimmedName,
          sku: dto.sku?.trim() || undefined,
          description: dto.description?.trim() || undefined,
          price: dto.price,
          stock: dto.stock,
          minStock: dto.minStock,
          categoryId: dto.categoryId,
        },
        include: { category: true },
      });
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async update(id: string, dto: UpdateProductDto) {
    const data: Prisma.ProductUncheckedUpdateInput = {};
    if (dto.name !== undefined) {
      const trimmedName = dto.name.trim();
      if (!trimmedName) {
        throw new BadRequestException('Nama produk tidak boleh kosong');
      }
      data.name = trimmedName;
    }
    if (dto.sku !== undefined) {
      data.sku = dto.sku.trim() || null;
    }
    if (dto.description !== undefined) {
      data.description = dto.description.trim() || null;
    }
    if (dto.price !== undefined) data.price = dto.price;
    if (dto.stock !== undefined) data.stock = dto.stock;
    if (dto.minStock !== undefined) data.minStock = dto.minStock;
    if (dto.categoryId !== undefined) data.categoryId = dto.categoryId;

    try {
      return await this.prisma.product.update({
        where: { id },
        data,
        include: { category: true },
      });
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async remove(id: string) {
    try {
      await this.prisma.product.delete({ where: { id } });
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  private handlePrismaError(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        throw new ConflictException('SKU produk sudah terdaftar');
      }
      if (error.code === 'P2003') {
        throw new BadRequestException('Kategori tidak ditemukan');
      }
      if (error.code === 'P2025') {
        throw new NotFoundException('Produk tidak ditemukan');
      }
    }
    throw error;
  }
}
