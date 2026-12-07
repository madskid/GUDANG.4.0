import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Plus, Pencil, Trash2, X } from 'lucide-react';
import { GoodsItem, GoodsVariant, GoodsTransaction } from '../../types';
import { ConfirmDeleteModal } from '../ConfirmDeleteModal';

interface VariantPayload {
  brand: string;
  typeSeries: string;
}

interface GoodsDetailModalProps {
  isOpen: boolean;
  item: GoodsItem | null;
  transactions: GoodsTransaction[];
  canManage: boolean;
  onClose: () => void;
  onAddVariant: (itemId: string, payload: VariantPayload) => Promise<void>;
  onUpdateVariant: (variantId: string, payload: VariantPayload) => Promise<void>;
  onRemoveVariant: (variantId: string) => Promise<void>;
}

const emptyForm: VariantPayload = { brand: '', typeSeries: '' };

export const GoodsDetailModal: React.FC<GoodsDetailModalProps> = ({
  isOpen,
  item,
  transactions,
  canManage,
  onClose,
  onAddVariant,
  onUpdateVariant,
  onRemoveVariant,
}) => {
  const [formMode, setFormMode] = useState<'add' | 'edit' | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<VariantPayload>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [variantToDelete, setVariantToDelete] = useState<GoodsVariant | null>(null);

  const variantTotals = useMemo(() => {
    const totals = new Map<string, number>();
    if (!item) return totals;
    for (const tx of transactions) {
      if (tx.itemId !== item.id || !tx.variantId) continue;
      const delta = tx.type === 'IN' ? tx.quantity : -tx.quantity;
      totals.set(tx.variantId, (totals.get(tx.variantId) ?? 0) + delta);
    }
    return totals;
  }, [transactions, item]);

  useEffect(() => {
    if (!isOpen) {
      setFormMode(null);
      setEditingId(null);
      setForm(emptyForm);
      setError('');
      setSaving(false);
      setVariantToDelete(null);
    }
  }, [isOpen]);

  if (!isOpen || !item) return null;

  const variants = [...(item.variants ?? [])].sort((a, b) => a.brand.localeCompare(b.brand));
  const getVariantQty = (variantId: string) => variantTotals.get(variantId) ?? 0;
  const totalVariantQty = variants.reduce((sum, v) => sum + getVariantQty(v.id), 0);

  const startAdd = () => {
    setFormMode('add');
    setEditingId(null);
    setForm(emptyForm);
    setError('');
  };

  const startEdit = (variant: GoodsVariant) => {
    setFormMode('edit');
    setEditingId(variant.id);
    setForm({ brand: variant.brand, typeSeries: variant.typeSeries });
    setError('');
  };

  const cancelForm = () => {
    setFormMode(null);
    setEditingId(null);
    setForm(emptyForm);
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.brand.trim()) {
      setError('Merek / keterangan harus diisi');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const payload: VariantPayload = {
        brand: form.brand.trim(),
        typeSeries: form.typeSeries.trim(),
      };
      if (formMode === 'edit' && editingId) {
        await onUpdateVariant(editingId, payload);
      } else {
        await onAddVariant(item.id, payload);
      }
      cancelForm();
    } catch (err: any) {
      setError(err?.message || 'Gagal menyimpan variasi');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!variantToDelete) return;
    try {
      await onRemoveVariant(variantToDelete.id);
    } catch (err: any) {
      setError(err?.message || 'Gagal menghapus variasi');
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-[100] p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
      >
        <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4">
          <div>
            <h3 className="text-xl font-bold text-slate-900">{item.name}</h3>
            <p className="text-sm text-slate-500 mt-1">
              {item.category || '-'} &middot; Stok: {item.stock} {item.unit}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
            aria-label="Tutup"
          >
            <X size={20} />
          </button>
        </div>

        <div className="px-6">
          {canManage && formMode === null && (
            <button
              type="button"
              onClick={startAdd}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white text-sm font-semibold rounded-md hover:bg-blue-700 transition-colors shadow-sm"
            >
              <Plus size={16} />
              Tambah Variasi
            </button>
          )}

          {formMode !== null && (
            <form onSubmit={handleSubmit} className="mb-4 p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
              <p className="text-sm font-semibold text-slate-700">
                {formMode === 'edit' ? 'Edit Variasi' : 'Tambah Variasi'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Merek / Keterangan</label>
                  <input
                    required
                    type="text"
                    autoFocus
                    value={form.brand}
                    onChange={e => setForm({ ...form, brand: e.target.value })}
                    className="w-full p-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    placeholder="Mis: HUAWEI"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Type / Seri</label>
                  <input
                    type="text"
                    value={form.typeSeries}
                    onChange={e => setForm({ ...form, typeSeries: e.target.value })}
                    className="w-full p-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                    placeholder="Mis: EG8145B"
                  />
                </div>
              </div>
              <p className="text-[11px] text-slate-500">
                Jumlah stok tidak diisi di sini. Catat jumlah melalui transaksi Masuk/Keluar.
              </p>
              {error && <p className="text-xs font-medium text-red-600">{error}</p>}
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={cancelForm}
                  className="px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-200 rounded-md transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-3 py-1.5 text-sm font-semibold text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors disabled:opacity-60"
                >
                  {saving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          )}
        </div>

        <div className="px-6 pb-2 overflow-y-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-600 border-b-2 border-slate-300">
                <th className="py-2.5 px-2 font-semibold text-sm">Merek/Keterangan</th>
                <th className="py-2.5 px-2 font-semibold text-sm">Type/Seri</th>
                <th className="py-2.5 px-2 font-semibold text-sm text-center">Jumlah</th>
                {canManage && <th className="py-2.5 px-2 font-semibold text-sm text-center">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {variants.map(variant => (
                <tr key={variant.id} className="hover:bg-slate-50 transition-colors">
                  <td className="py-2.5 px-2 text-sm text-slate-800">{variant.brand}</td>
                  <td className="py-2.5 px-2 text-sm text-slate-600">{variant.typeSeries || '-'}</td>
                  <td className="py-2.5 px-2 text-sm text-slate-800 text-center font-medium">{getVariantQty(variant.id)}</td>
                  {canManage && (
                    <td className="py-2.5 px-2">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => startEdit(variant)}
                          className="p-1 text-green-600 hover:bg-green-50 rounded transition-colors"
                          title="Edit variasi"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setVariantToDelete(variant)}
                          className="p-1 text-red-600 hover:bg-red-50 rounded transition-colors"
                          title="Hapus variasi"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
              {variants.length === 0 && (
                <tr>
                  <td colSpan={canManage ? 4 : 3} className="py-6 text-center text-sm text-slate-500">
                    Belum ada variasi untuk barang ini
                  </td>
                </tr>
              )}
            </tbody>
            {variants.length > 0 && (
              <tfoot>
                <tr className="border-t border-slate-200">
                  <td className="py-2 px-2 text-xs font-semibold text-slate-500" colSpan={2}>
                    Total Jumlah Variasi
                  </td>
                  <td className="py-2 px-2 text-sm font-bold text-slate-800 text-center">{totalVariantQty}</td>
                  {canManage && <td />}
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        <div className="px-6 py-4 mt-2 border-t border-slate-100 flex justify-start">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors"
          >
            Tutup
          </button>
        </div>
      </motion.div>

      <ConfirmDeleteModal
        isOpen={!!variantToDelete}
        onClose={() => setVariantToDelete(null)}
        onConfirm={handleDelete}
        title="Hapus Variasi"
        message={`Yakin ingin menghapus variasi "${variantToDelete?.brand ?? ''}"? Tindakan ini tidak dapat dibatalkan.`}
      />
    </div>
  );
};
