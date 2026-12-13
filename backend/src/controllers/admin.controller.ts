import type { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { fileTypeFromBuffer } from 'file-type';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { HttpError, success } from '../utils/http.js';

export async function dashboard(_req: Request, res: Response) {
  const [
    orders,
    customers,
    products,
    revenue,
    recentOrders,
    escrowTotal,
    escrowLocked,
    escrowDispatched,
    escrowReleased,
    escrowDisputed,
    escrowVolume,
    recentEscrows
  ] = await Promise.all([
    prisma.order.count(),
    prisma.user.count({ where: { role: 'CUSTOMER' } }),
    prisma.product.count(),
    prisma.order.aggregate({ where: { status: { not: 'CANCELLED' } }, _sum: { total: true } }),
    prisma.order.findMany({ take: 8, orderBy: { createdAt: 'desc' }, include: { items: true } }),
    prisma.escrowRecord.count(),
    prisma.escrowRecord.count({ where: { status: 'FUNDS_LOCKED' } }),
    prisma.escrowRecord.count({ where: { status: 'DISPATCHED' } }),
    prisma.escrowRecord.count({ where: { status: 'RELEASED' } }),
    prisma.escrowRecord.count({ where: { status: 'DISPUTED' } }),
    prisma.escrowRecord.aggregate({ _sum: { amount: true } }),
    prisma.escrowRecord.findMany({
      take: 25,
      orderBy: { createdAt: 'desc' },
      include: {
        order: {
          select: {
            orderNumber: true,
            customerName: true,
            customerPhone: true,
            total: true,
            paymentMethod: true,
            status: true,
            createdAt: true,
            items: {
              select: {
                productNameEn: true,
                productNameKm: true,
                quantity: true
              }
            }
          }
        }
      }
    })
  ]);

  const escrowStats = {
    total: escrowTotal,
    fundsLocked: escrowLocked,
    dispatched: escrowDispatched,
    released: escrowReleased,
    disputed: escrowDisputed,
    totalVolume: escrowVolume._sum.amount ?? new Prisma.Decimal(0)
  };

  res.json(success({
    orders,
    customers,
    products,
    revenue: revenue._sum.total ?? new Prisma.Decimal(0),
    recentOrders,
    escrowStats,
    recentEscrows
  }));
}

export async function adminOrders(_req: Request, res: Response) {
  res.json(success(await prisma.order.findMany({ take: 100, orderBy: { createdAt: 'desc' }, include: { items: true, payment: true } })));
}

export async function createProduct(req: Request, res: Response) {
  const { imageUrl, ...data } = req.body;
  const item = await prisma.product.create({ data: { ...data, price: new Prisma.Decimal(data.price), compareAtPrice: data.compareAtPrice ? new Prisma.Decimal(data.compareAtPrice) : null, ...(imageUrl ? { images: { create: { url: imageUrl } } } : {}) }, include: { images: true, category: true } });
  res.status(201).json(success(item));
}

export async function updateProduct(req: Request, res: Response) {
  const { imageUrl, ...data } = req.body;
  const item = await prisma.$transaction(async (tx) => {
    const current = await tx.product.findUnique({ where: { id: req.params.id } });
    if (!current) throw new HttpError(404, 'Product not found');
    await tx.product.update({ where: { id: current.id }, data: { ...data, price: new Prisma.Decimal(data.price), compareAtPrice: data.compareAtPrice ? new Prisma.Decimal(data.compareAtPrice) : null } });
    if (imageUrl) {
      const firstImage = await tx.productImage.findFirst({ where: { productId: current.id }, orderBy: { sortOrder: 'asc' } });
      if (firstImage) await tx.productImage.update({ where: { id: firstImage.id }, data: { url: imageUrl, altEn: data.nameEn, altKm: data.nameKm } });
      else await tx.productImage.create({ data: { productId: current.id, url: imageUrl, altEn: data.nameEn, altKm: data.nameKm } });
    }
    return tx.product.findUnique({ where: { id: current.id }, include: { images: true, category: true } });
  });
  res.json(success(item));
}

export async function deleteProduct(req: Request, res: Response) {
  await prisma.product.update({ where: { id: req.params.id }, data: { isActive: false } });
  res.json(success({ deleted: true }));
}

export async function adminCustomers(_req: Request, res: Response) {
  const items = await prisma.user.findMany({ where: { role: 'CUSTOMER' }, select: { id: true, name: true, email: true, phone: true, walletBalance: true, createdAt: true, _count: { select: { orders: true } } }, orderBy: { createdAt: 'desc' }, take: 100 });
  res.json(success(items));
}

export async function adminAccounts(_req: Request, res: Response) {
  const accounts = await prisma.user.findMany({
    where: { role: { in: ['ADMIN', 'SUPER_ADMIN'] } },
    select: { id: true, name: true, email: true, role: true, createdAt: true },
    orderBy: { createdAt: 'desc' }
  });
  res.json(success(accounts));
}

export async function createAdminAccount(req: Request, res: Response) {
  const { name, email, password } = req.body as { name: string; email: string; password: string };
  try {
    const account = await prisma.user.create({
      data: { name, email, role: 'ADMIN', passwordHash: await bcrypt.hash(password, 12) },
      select: { id: true, name: true, email: true, role: true, createdAt: true }
    });
    res.status(201).json(success(account));
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new HttpError(409, 'An account with this email already exists');
    }
    throw error;
  }
}

export async function adminCustomerWallet(req: Request, res: Response) {
  const customer = await prisma.user.findFirst({
    where: { id: req.params.id, role: 'CUSTOMER' },
    select: {
      walletBalance: true,
      walletTransactions: {
        orderBy: { createdAt: 'desc' },
        take: 50,
        select: {
          id: true,
          type: true,
          amount: true,
          balanceAfter: true,
          note: true,
          createdAt: true,
          actor: { select: { name: true, email: true } },
          order: { select: { orderNumber: true } }
        }
      }
    }
  });
  if (!customer) throw new HttpError(404, 'Customer not found');
  res.json(success({ balance: customer.walletBalance, transactions: customer.walletTransactions }));
}

export async function adjustCustomerWallet(req: Request, res: Response) {
  const { direction, note } = req.body as { direction: 'CREDIT' | 'DEBIT'; note: string };
  const amount = new Prisma.Decimal(req.body.amount);
  const result = await prisma.$transaction(async (tx) => {
    const customer = await tx.user.findFirst({
      where: { id: req.params.id, role: 'CUSTOMER' },
      select: { id: true, walletBalance: true }
    });
    if (!customer) throw new HttpError(404, 'Customer not found');
    const maxBalance = new Prisma.Decimal('9999999999.99');
    if (direction === 'CREDIT' && customer.walletBalance.add(amount).greaterThan(maxBalance)) {
      throw new HttpError(409, 'Wallet balance limit exceeded');
    }

    const updated = await tx.user.updateMany({
      where: {
        id: customer.id,
        role: 'CUSTOMER',
        walletBalance: direction === 'DEBIT'
          ? { gte: amount }
          : { lte: maxBalance.sub(amount) }
      },
      data: { walletBalance: direction === 'CREDIT' ? { increment: amount } : { decrement: amount } }
    });
    if (updated.count !== 1) {
      throw new HttpError(409, direction === 'DEBIT' ? 'Customer has insufficient wallet balance' : 'Wallet balance limit exceeded');
    }

    const updatedCustomer = await tx.user.findUniqueOrThrow({
      where: { id: customer.id },
      select: { walletBalance: true }
    });
    await tx.walletTransaction.create({
      data: {
        userId: customer.id,
        actorUserId: req.auth!.userId,
        type: direction === 'CREDIT' ? 'ADMIN_CREDIT' : 'ADMIN_DEBIT',
        amount,
        balanceAfter: updatedCustomer.walletBalance,
        note
      }
    });
    return updatedCustomer;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  res.json(success(result));
}

export async function createCategory(req: Request, res: Response) {
  const item = await prisma.category.create({ data: req.body });
  res.status(201).json(success(item));
}

export async function updateCategory(req: Request, res: Response) {
  const item = await prisma.category.update({ where: { id: req.params.id }, data: req.body });
  res.json(success(item));
}

export async function deleteCategory(req: Request, res: Response) {
  const productCount = await prisma.product.count({ where: { categoryId: req.params.id } });
  if (productCount) throw new HttpError(409, 'Move products to another category before deleting this category');
  await prisma.category.delete({ where: { id: req.params.id } });
  res.json(success({ deleted: true }));
}

export async function addProductImage(req: Request, res: Response) {
  if (!req.file) throw new HttpError(400, 'Choose an image to upload');
  const detected = await fileTypeFromBuffer(req.file.buffer);
  if (!detected || !['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(detected.mime)) {
    throw new HttpError(400, 'The uploaded file is not a supported image');
  }
  const product = await prisma.product.findUnique({ where: { id: req.params.id }, select: { id: true, nameEn: true, nameKm: true } });
  if (!product) throw new HttpError(404, 'Product not found');
  const filename = `${randomUUID()}.${detected.ext}`;
  const directory = path.resolve(process.cwd(), 'uploads', 'products');
  await mkdir(directory, { recursive: true });
  const filePath = path.join(directory, filename);
  await writeFile(filePath, req.file.buffer, { flag: 'wx' });
  const baseUrl = process.env.PUBLIC_API_URL ?? `http://localhost:${process.env.PORT ?? 4000}`;
  let image;
  try {
    image = await prisma.productImage.create({ data: { productId: product.id, url: `${baseUrl}/uploads/products/${filename}`, altEn: product.nameEn, altKm: product.nameKm } });
  } catch (error) {
    await unlink(filePath).catch(() => undefined);
    throw error;
  }
  res.status(201).json(success(image));
}

export async function removeProductImage(req: Request, res: Response) {
  const image = await prisma.productImage.findFirst({ where: { id: req.params.imageId, productId: req.params.id } });
  if (!image) throw new HttpError(404, 'Product image not found');
  await prisma.productImage.delete({ where: { id: image.id } });
  const publicOrigin = new URL(process.env.PUBLIC_API_URL ?? `http://localhost:${process.env.PORT ?? 4000}`).origin;
  const imageUrl = new URL(image.url);
  const filename = path.basename(imageUrl.pathname);
  if (imageUrl.origin === publicOrigin && imageUrl.pathname.startsWith('/uploads/products/') && filename !== '.' && filename !== '/') {
    await unlink(path.resolve(process.cwd(), 'uploads', 'products', filename)).catch(() => undefined);
  }
  res.json(success({ removed: true }));
}