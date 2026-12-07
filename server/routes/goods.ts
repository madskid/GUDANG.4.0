import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticateToken, requireWriteAccess, AuthRequest } from '../middleware/auth.js';
import { normalizeBody, isRole } from '../../src/utils/text.js';
import { logActivity } from '../lib/activityLog.js';

const router = Router();
router.use(authenticateToken);

const tenantWhere = (req: AuthRequest) => {
  if (isRole(req.user?.role, 'superadmin')) return {};
  if (isRole(req.user?.role, 'pengawas')) return {};
  return { companyId: req.user?.companyId };
};

// Tenant filter for variant operations (scoped through the parent item).
const variantWhere = (req: AuthRequest) => {
  const base = tenantWhere(req) as { companyId?: string };
  return base.companyId ? { item: { companyId: base.companyId } } : {};
};

// ---- Goods Items ----
router.get('/', async (req: AuthRequest, res) => {
  try {
    const goods = await prisma.goodsItem.findMany({
      where: tenantWhere(req),
      include: { variants: { orderBy: { brand: 'asc' } } },
      orderBy: { name: 'asc' },
    });
    res.json(goods);
  } catch (error) {
    console.error('Error fetching goods:', error);
    res.status(500).json({ message: 'Failed to fetch goods' });
  }
});

router.post('/', requireWriteAccess, async (req: AuthRequest, res) => {
  try {
    const normalized = normalizeBody(req.body);
    const { name, category, stock, minStock, unit, companyId } = normalized;
    const targetCompanyId = isRole(req.user?.role, 'superadmin') 
      ? (companyId || req.user?.companyId) 
      : req.user?.companyId;

    if (!targetCompanyId) {
      res.status(400).json({ message: 'Company ID harus diisi' });
      return;
    }
    if (!name) {
      res.status(400).json({ message: 'Nama barang harus diisi' });
      return;
    }

    const duplicate = await prisma.goodsItem.findFirst({
      where: { companyId: targetCompanyId, name },
    });
    if (duplicate) {
      res.status(400).json({ message: 'Barang dengan nama ini sudah ada di sistem!' });
      return;
    }

    const item = await prisma.goodsItem.create({
      data: {
        adminId: req.user!.id,
        companyId: targetCompanyId,
        name,
        category,
        stock: Math.max(0, Number(stock) || 0),
        minStock: Math.max(0, Number(minStock) || 0),
        unit,
      },
    });
    await logActivity({
      req,
      action: 'CREATE',
      entity: 'GOODS',
      companyId: item.companyId,
      description: `Menambahkan barang "${item.name}" (${item.stock} ${item.unit})`,
    });
    res.status(201).json(item);
  } catch (error) {
    console.error('Error creating goods item:', error);
    res.status(500).json({ message: 'Failed to create goods item' });
  }
});

router.put('/:id', requireWriteAccess, async (req: AuthRequest, res) => {
  try {
    const item = await prisma.goodsItem.findFirst({ where: { id: req.params.id, ...tenantWhere(req) } });
    if (!item) {
      res.status(404).json({ message: 'Barang tidak ditemukan' });
      return;
    }

    const normalized = normalizeBody(req.body);
    const { name, category, minStock, unit } = normalized;
    const nextName = name !== undefined ? String(name).trim() : item.name;
    if (!nextName) {
      res.status(400).json({ message: 'Nama barang harus diisi' });
      return;
    }

    const duplicate = await prisma.goodsItem.findFirst({
      where: {
        companyId: item.companyId,
        name: nextName,
        NOT: { id: item.id },
      },
    });
    if (duplicate) {
      res.status(400).json({ message: 'Barang dengan nama ini sudah ada di sistem!' });
      return;
    }

    const updated = await prisma.goodsItem.update({
      where: { id: item.id },
      data: {
        name: nextName,
        category: category !== undefined ? String(category).trim() : item.category,
        minStock: minStock !== undefined ? Math.max(0, Number(minStock) || 0) : item.minStock,
        unit: unit !== undefined ? String(unit).trim() : item.unit,
      },
    });
    await logActivity({
      req,
      action: 'UPDATE',
      entity: 'GOODS',
      companyId: updated.companyId,
      description: `Memperbarui barang "${updated.name}"`,
    });
    res.json(updated);
  } catch (error) {
    console.error('Error updating goods item:', error);
    res.status(500).json({ message: 'Failed to update goods item' });
  }
});

router.delete('/:id', requireWriteAccess, async (req: AuthRequest, res) => {
  try {
    const item = await prisma.goodsItem.findFirst({ where: { id: req.params.id, ...tenantWhere(req) } });
    if (!item) {
      res.status(404).json({ message: 'Not found' });
      return;
    }
    await prisma.goodsItem.delete({ where: { id: req.params.id } });
    await logActivity({
      req,
      action: 'DELETE',
      entity: 'GOODS',
      companyId: item.companyId,
      description: `Menghapus barang "${item.name}"`,
    });
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting goods item:', error);
    res.status(500).json({ message: 'Failed to delete goods item' });
  }
});

// ---- Goods Variants ----
router.get('/:id/variants', async (req: AuthRequest, res) => {
  try {
    const item = await prisma.goodsItem.findFirst({ where: { id: req.params.id, ...tenantWhere(req) } });
    if (!item) {
      res.status(404).json({ message: 'Barang tidak ditemukan' });
      return;
    }
    const variants = await prisma.goodsVariant.findMany({
      where: { itemId: item.id },
      orderBy: { brand: 'asc' },
    });
    res.json(variants);
  } catch (error) {
    console.error('Error fetching goods variants:', error);
    res.status(500).json({ message: 'Failed to fetch goods variants' });
  }
});

router.post('/:id/variants', requireWriteAccess, async (req: AuthRequest, res) => {
  try {
    const item = await prisma.goodsItem.findFirst({ where: { id: req.params.id, ...tenantWhere(req) } });
    if (!item) {
      res.status(404).json({ message: 'Barang tidak ditemukan' });
      return;
    }

    const normalized = normalizeBody(req.body);
    const brand = String(normalized.brand ?? '').trim();
    const typeSeries = String(normalized.typeSeries ?? '').trim();
    if (!brand) {
      res.status(400).json({ message: 'Merek / keterangan harus diisi' });
      return;
    }

    const variant = await prisma.goodsVariant.create({
      data: { itemId: item.id, brand, typeSeries },
    });
    await logActivity({
      req,
      action: 'CREATE',
      entity: 'GOODS',
      companyId: item.companyId,
      description: `Menambahkan variasi "${brand}${typeSeries ? ` ${typeSeries}` : ''}" untuk barang "${item.name}"`,
    });
    res.status(201).json(variant);
  } catch (error) {
    console.error('Error creating goods variant:', error);
    res.status(500).json({ message: 'Failed to create goods variant' });
  }
});

router.put('/variants/:variantId', requireWriteAccess, async (req: AuthRequest, res) => {
  try {
    const variant = await prisma.goodsVariant.findFirst({
      where: { id: req.params.variantId, ...variantWhere(req) },
      include: { item: true },
    });
    if (!variant) {
      res.status(404).json({ message: 'Variasi tidak ditemukan' });
      return;
    }

    const normalized = normalizeBody(req.body);
    const brand = normalized.brand !== undefined ? String(normalized.brand).trim() : variant.brand;
    if (!brand) {
      res.status(400).json({ message: 'Merek / keterangan harus diisi' });
      return;
    }

    const updated = await prisma.goodsVariant.update({
      where: { id: variant.id },
      data: {
        brand,
        typeSeries: normalized.typeSeries !== undefined ? String(normalized.typeSeries).trim() : variant.typeSeries,
      },
    });
    await logActivity({
      req,
      action: 'UPDATE',
      entity: 'GOODS',
      companyId: variant.item.companyId,
      description: `Memperbarui variasi "${updated.brand}${updated.typeSeries ? ` ${updated.typeSeries}` : ''}" untuk barang "${variant.item.name}"`,
    });
    res.json(updated);
  } catch (error) {
    console.error('Error updating goods variant:', error);
    res.status(500).json({ message: 'Failed to update goods variant' });
  }
});

router.delete('/variants/:variantId', requireWriteAccess, async (req: AuthRequest, res) => {
  try {
    const variant = await prisma.goodsVariant.findFirst({
      where: { id: req.params.variantId, ...variantWhere(req) },
      include: { item: true },
    });
    if (!variant) {
      res.status(404).json({ message: 'Variasi tidak ditemukan' });
      return;
    }

    await prisma.goodsVariant.delete({ where: { id: variant.id } });
    await logActivity({
      req,
      action: 'DELETE',
      entity: 'GOODS',
      companyId: variant.item.companyId,
      description: `Menghapus variasi "${variant.brand}${variant.typeSeries ? ` ${variant.typeSeries}` : ''}" dari barang "${variant.item.name}"`,
    });
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting goods variant:', error);
    res.status(500).json({ message: 'Failed to delete goods variant' });
  }
});

// ---- Goods Transactions ----
router.get('/transactions', async (req: AuthRequest, res) => {
  try {
    const transactions = await prisma.goodsTransaction.findMany({
      where: tenantWhere(req),
      orderBy: { date: 'desc' },
    });
    res.json(transactions);
  } catch (error) {
    console.error('Error fetching transactions:', error);
    res.status(500).json({ message: 'Failed to fetch transactions' });
  }
});

router.post('/transactions', requireWriteAccess, async (req: AuthRequest, res) => {
  try {
    const normalized = normalizeBody(req.body);
    const { itemId, type, quantity, notes, pic, variantId } = normalized;
    const txType = String(type ?? '').toUpperCase();
    const qty = Number(quantity);
    if (!itemId) {
      res.status(400).json({ message: 'Barang harus dipilih' });
      return;
    }
    if (txType !== 'IN' && txType !== 'OUT') {
      res.status(400).json({ message: 'Tipe transaksi tidak valid' });
      return;
    }
    if (isNaN(qty) || qty <= 0) {
      res.status(400).json({ message: 'Jumlah kuantitas tidak valid' });
      return;
    }
    if (txType === 'OUT' && !pic) {
      res.status(400).json({ message: 'Penanggung jawab wajib diisi untuk barang keluar' });
      return;
    }

    const result = await prisma.$transaction(async (tx) => {
      const goodsItem = await tx.goodsItem.findFirst({ where: { id: itemId, ...tenantWhere(req) } });
      if (!goodsItem) throw new Error('Barang tidak ditemukan');

      let resolvedVariant = null;
      if (variantId) {
        resolvedVariant = await tx.goodsVariant.findFirst({ where: { id: String(variantId), itemId } });
        if (!resolvedVariant) throw new Error('Variasi tidak ditemukan untuk barang ini');
      }

      if (txType === 'OUT' && goodsItem.stock < qty) {
        throw new Error(`Stok tidak mencukupi. Stok saat ini: ${goodsItem.stock}`);
      }

      if (txType === 'OUT' && resolvedVariant) {
        const variantTxs = await tx.goodsTransaction.findMany({
          where: { itemId, variantId: resolvedVariant.id },
          select: { type: true, quantity: true },
        });
        const variantNet = variantTxs.reduce(
          (sum, t) => sum + (t.type === 'IN' ? t.quantity : -t.quantity),
          0
        );
        if (qty > variantNet) {
          throw new Error(
            `Stok varian ${resolvedVariant.brand}${resolvedVariant.typeSeries ? ` ${resolvedVariant.typeSeries}` : ''} tidak mencukupi. Stok varian saat ini: ${variantNet}`
          );
        }
      }

      const newStock = txType === 'IN'
        ? goodsItem.stock + qty
        : goodsItem.stock - qty;

      await tx.goodsItem.update({ where: { id: itemId }, data: { stock: newStock } });
      return tx.goodsTransaction.create({
        data: {
          adminId: req.user!.id,
          companyId: goodsItem.companyId,
          itemId,
          type: txType,
          quantity: qty,
          notes: notes ?? '',
          pic,
          variantId: resolvedVariant ? resolvedVariant.id : null,
        },
      });
    });
    const goodsName = await prisma.goodsItem.findUnique({ where: { id: itemId }, select: { name: true, unit: true } });
    const variantInfo = result.variantId
      ? await prisma.goodsVariant.findUnique({ where: { id: result.variantId }, select: { brand: true, typeSeries: true } })
      : null;
    const variantLabel = variantInfo
      ? ` (${variantInfo.brand}${variantInfo.typeSeries ? ` ${variantInfo.typeSeries}` : ''})`
      : '';
    await logActivity({
      req,
      action: 'CREATE',
      entity: 'TRANSACTION',
      companyId: result.companyId,
      description: `Mencatat transaksi ${txType === 'IN' ? 'masuk' : 'keluar'} ${qty} ${goodsName?.unit ?? ''}${variantLabel} untuk barang "${goodsName?.name ?? itemId}"`,
    });
    res.status(201).json(result);
  } catch (error: any) {
    console.error('Error creating transaction:', error);
    res.status(400).json({ message: error.message || 'Failed to create transaction' });
  }
});

export default router;