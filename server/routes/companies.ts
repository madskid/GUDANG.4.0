import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { normalizeBody } from '../../src/utils/text.js';
import { logActivity } from '../lib/activityLog.js';

const router = Router();
router.use(authenticateToken);

// GET all companies
router.get('/', async (_req, res) => {
  try {
    const companies = await prisma.company.findMany({ orderBy: { name: 'asc' } });
    res.json(companies);
  } catch (error) {
    console.error('Error fetching companies:', error);
    res.status(500).json({ message: 'Failed to fetch companies' });
  }
});

// POST create company
router.post('/', authorizeRole(['superadmin']), async (req, res) => {
  try {
    const normalized = normalizeBody(req.body);
    const { name, disabled } = normalized;
    const company = await prisma.company.create({
      data: { name, disabled: disabled ?? false },
    });
    await logActivity({
      req,
      action: 'CREATE',
      entity: 'COMPANY',
      companyId: company.id,
      description: `Menambahkan perusahaan/cabang "${company.name}"`,
    });
    res.status(201).json(company);
  } catch (error) {
    console.error('Error creating company:', error);
    res.status(500).json({ message: 'Failed to create company' });
  }
});

// PUT update company
router.put('/:id', authorizeRole(['superadmin']), async (req, res) => {
  try {
    const { name, disabled } = req.body;
    const company = await prisma.company.update({
      where: { id: req.params.id },
      data: { ...(name !== undefined && { name }), ...(disabled !== undefined && { disabled }) },
    });
    await logActivity({
      req,
      action: 'UPDATE',
      entity: 'COMPANY',
      companyId: company.id,
      description: `Memperbarui perusahaan/cabang "${company.name}"`,
    });
    res.json(company);
  } catch (error) {
    console.error('Error updating company:', error);
    res.status(500).json({ message: 'Failed to update company' });
  }
});

// PATCH toggle disabled
router.patch('/:id/disabled', authorizeRole(['superadmin']), async (req, res) => {
  try {
    const company = await prisma.company.update({
      where: { id: req.params.id },
      data: { disabled: req.body.disabled },
    });
    await logActivity({
      req,
      action: 'UPDATE',
      entity: 'COMPANY',
      companyId: company.id,
      description: `${company.disabled ? 'Menonaktifkan' : 'Mengaktifkan'} perusahaan/cabang "${company.name}"`,
    });
    res.json(company);
  } catch (error) {
    console.error('Error toggling company:', error);
    res.status(500).json({ message: 'Failed to toggle company' });
  }
});

// DELETE company (cascade deletes related data via Prisma schema)
router.delete('/:id', authorizeRole(['superadmin']), async (req, res) => {
  try {
    const existing = await prisma.company.findUnique({ where: { id: req.params.id } });
    await prisma.company.delete({ where: { id: req.params.id } });
    await logActivity({
      req,
      action: 'DELETE',
      entity: 'COMPANY',
      companyId: existing?.id ?? null,
      description: `Menghapus perusahaan/cabang "${existing?.name ?? req.params.id}"`,
    });
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting company:', error);
    res.status(500).json({ message: 'Failed to delete company' });
  }
});

export default router;
