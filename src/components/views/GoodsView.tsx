import React, { useState, useMemo } from 'react';
import { useAppContext } from '../../store';
import { Plus, ArrowDown, ArrowUp, History, Trash2, Eye, Pencil } from 'lucide-react';
import { TransactionType, GoodsItem } from '../../types';
import { motion } from 'motion/react';
import { ConfirmDeleteModal } from '../ConfirmDeleteModal';
import { AutocompleteInput } from '../AutocompleteInput';
import { TimeFilter, matchesTimeFilter, TimeFilterValue } from '../TimeFilter';
import { FilterSelect } from '../FilterSelect';
import { ActionMenu } from '../ActionMenu';
import { GoodsDetailModal } from './GoodsDetailModal';

export const GoodsView: React.FC = () => {
  const {
    goods, goodsTransactions, technicians, addGoodsItem, updateGoodsItem, addGoodsTransaction,
    removeGoodsItem, addGoodsVariant, updateGoodsVariant, removeGoodsVariant, currentUser
  } = useAppContext();
  const canManageGoods = currentUser?.role === 'admin' || currentUser?.role === 'superadmin';
  const [activeTab, setActiveTab] = useState<'stok' | 'riwayat'>('stok');
  
  // Modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isTxModalOpen, setIsTxModalOpen] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState('');
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  const [detailItemId, setDetailItemId] = useState<string | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editItemId, setEditItemId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ name: '', category: '', minStock: 0, unit: '' });
  const [editError, setEditError] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [addError, setAddError] = useState('');
  const [addSaving, setAddSaving] = useState(false);
  const [txError, setTxError] = useState('');
  const [txSaving, setTxSaving] = useState(false);
  
  // Form states
  const [newItem, setNewItem] = useState({ name: '', category: '', stock: 0, minStock: 0, unit: '' });
  const [txForm, setTxForm] = useState({ type: 'IN' as TransactionType, quantity: 1, notes: '', pic: '', variantBrand: '', variantSeries: '' });
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'item' | 'pic'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [timeFilter, setTimeFilter] = useState<TimeFilterValue>({ mode: 'all' });
  const [filterItemId, setFilterItemId] = useState('');
  const [filterPic, setFilterPic] = useState('');

  // Auto-suggest lists
  const uniqueCategories = useMemo(() => Array.from(new Set(goods.map(item => item.category))).filter(Boolean), [goods]);
  const uniqueUnits = useMemo(() => Array.from(new Set(goods.map(item => item.unit))).filter(Boolean), [goods]);
  const itemOptions = useMemo(
    () => goods.map(g => ({ value: g.id, label: g.name })).sort((a, b) => a.label.localeCompare(b.label)),
    [goods]
  );
  const picOptions = useMemo(
    () => Array.from(new Set(goodsTransactions.map(tx => tx.pic).filter((p): p is string => !!p)))
      .sort((a, b) => a.localeCompare(b))
      .map(p => ({ value: p, label: p })),
    [goodsTransactions]
  );

  const txItem = useMemo(() => goods.find(g => g.id === selectedItemId) ?? null, [goods, selectedItemId]);
  const txVariantBrands = useMemo(
    () => Array.from(new Set((txItem?.variants ?? []).map(v => v.brand))).sort((a, b) => a.localeCompare(b)),
    [txItem]
  );
  const txVariantSeries = useMemo(
    () => (txItem?.variants ?? []).filter(v => v.brand === txForm.variantBrand).map(v => v.typeSeries),
    [txItem, txForm.variantBrand]
  );
  const txSelectedVariant = useMemo(
    () => (txItem?.variants ?? []).find(v => v.brand === txForm.variantBrand && v.typeSeries === txForm.variantSeries) ?? null,
    [txItem, txForm.variantBrand, txForm.variantSeries]
  );
  const txSelectedVariantNet = useMemo(() => {
    if (!txItem || !txSelectedVariant) return 0;
    return goodsTransactions
      .filter(t => t.itemId === txItem.id && t.variantId === txSelectedVariant.id)
      .reduce((sum, t) => sum + (t.type === 'IN' ? t.quantity : -t.quantity), 0);
  }, [goodsTransactions, txItem, txSelectedVariant]);

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError('');

    const name = newItem.name.trim();
    if (!name) {
      setAddError('Nama barang wajib diisi');
      return;
    }
    if (goods.some(g => g.name.toLowerCase() === name.toLowerCase())) {
      setAddError('Barang dengan nama ini sudah ada di sistem!');
      return;
    }
    const minStock = Number(newItem.minStock);
    if (!Number.isFinite(minStock) || minStock < 0) {
      setAddError('Batas minimum tidak boleh negatif');
      return;
    }

    setAddSaving(true);
    try {
      await addGoodsItem({ ...newItem, name, stock: 0, minStock });
      setIsAddModalOpen(false);
      setNewItem({ name: '', category: '', stock: 0, minStock: 0, unit: '' });
    } catch (err: any) {
      setAddError(err?.message || 'Gagal menambahkan barang');
    } finally {
      setAddSaving(false);
    }
  };

  const handleTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    setTxError('');

    const item = goods.find(g => g.id === selectedItemId);
    if (!item) {
      setTxError('Barang tidak ditemukan');
      return;
    }
    const qty = Number(txForm.quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      setTxError('Jumlah harus lebih dari 0');
      return;
    }
    if (txForm.type === 'OUT' && qty > item.stock) {
      setTxError(`Stok tidak mencukupi. Stok saat ini: ${item.stock} ${item.unit}`);
      return;
    }
    if (txForm.type === 'OUT' && !txForm.pic) {
      setTxError('Pilih teknisi / penanggung jawab terlebih dahulu');
      return;
    }

    let variantId: string | undefined;
    if (item.variants && item.variants.length > 0) {
      if (!txForm.variantBrand) {
        setTxError('Pilih Merk barang terlebih dahulu');
        return;
      }
      const variant = item.variants.find(v => v.brand === txForm.variantBrand && v.typeSeries === txForm.variantSeries);
      if (!variant) {
        setTxError('Merk/Seri yang dipilih tidak ditemukan pada variasi barang');
        return;
      }
      variantId = variant.id;
    }

    if (txForm.type === 'OUT' && variantId && qty > txSelectedVariantNet) {
      setTxError(`Stok varian tidak mencukupi. Stok varian saat ini: ${txSelectedVariantNet}`);
      return;
    }

    setTxSaving(true);
    try {
      await addGoodsTransaction({
        itemId: selectedItemId,
        type: txForm.type,
        quantity: qty,
        notes: txForm.notes,
        pic: txForm.pic,
        variantId,
      });
      setIsTxModalOpen(false);
      setTxForm({ type: 'IN', quantity: 1, notes: '', pic: '', variantBrand: '', variantSeries: '' });
    } catch (err: any) {
      setTxError(err?.message || 'Gagal menyimpan transaksi');
    } finally {
      setTxSaving(false);
    }
  };

  const openTransaction = (item: GoodsItem, type: TransactionType) => {
    const firstVariant = item.variants?.[0];
    setSelectedItemId(item.id);
    setTxForm({
      type,
      quantity: 1,
      notes: '',
      pic: '',
      variantBrand: firstVariant?.brand ?? '',
      variantSeries: firstVariant?.typeSeries ?? '',
    });
    setTxError('');
    setIsTxModalOpen(true);
  };

  const openEdit = (item: GoodsItem) => {
    setEditItemId(item.id);
    setEditForm({ name: item.name, category: item.category, minStock: item.minStock, unit: item.unit });
    setEditError('');
    setIsEditModalOpen(true);
  };

  const editExactMatch = editItemId
    ? goods.some(g => g.id !== editItemId && g.name.trim().toLowerCase() === editForm.name.trim().toLowerCase())
    : false;

  const handleEditItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editItemId || editExactMatch) return;
    setEditError('');
    setEditSaving(true);
    try {
      await updateGoodsItem(editItemId, {
        name: editForm.name.trim(),
        category: editForm.category,
        minStock: Number(editForm.minStock) || 0,
        unit: editForm.unit,
      });
      setIsEditModalOpen(false);
      setEditItemId(null);
    } catch (err: any) {
      setEditError(err?.message || 'Gagal memperbarui barang');
    } finally {
      setEditSaving(false);
    }
  };

  const detailItem = detailItemId ? goods.find(g => g.id === detailItemId) ?? null : null;

  const filteredGoods = goods.filter(item => 
    item.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    item.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const exactMatch = goods.some(g => g.name.toLowerCase() === newItem.name.trim().toLowerCase());
  const similarGoods = newItem.name.trim().length > 1 
    ? goods.filter(g => g.name.toLowerCase().includes(newItem.name.trim().toLowerCase()) && g.name.toLowerCase() !== newItem.name.trim().toLowerCase()).slice(0, 3) 
    : [];

  const sortedTransactions = useMemo(() => {
    return [...goodsTransactions]
      .filter(tx => matchesTimeFilter(tx.date, timeFilter))
      .filter(tx => !filterItemId || tx.itemId === filterItemId)
      .filter(tx => !filterPic || tx.pic === filterPic)
      .sort((a, b) => {
        let comparison = 0;
        if (sortBy === 'date') {
          comparison = new Date(a.date).getTime() - new Date(b.date).getTime();
        } else if (sortBy === 'item') {
          const itemA = goods.find(g => g.id === a.itemId)?.name || '';
          const itemB = goods.find(g => g.id === b.itemId)?.name || '';
          comparison = itemA.localeCompare(itemB);
        } else if (sortBy === 'pic') {
          comparison = (a.pic || '').localeCompare(b.pic || '');
        }
        return sortOrder === 'desc' ? -comparison : comparison;
      });
  }, [goodsTransactions, sortBy, sortOrder, goods, timeFilter, filterItemId, filterPic]);

  const handleSort = (field: 'date' | 'item' | 'pic') => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h2 className="text-2xl font-bold text-slate-800">Manajemen Stok Barang</h2>
      </div>

      <div className="flex flex-col md:flex-row border-b border-slate-200 justify-between items-start md:items-center gap-4">
        <div className="flex w-full md:w-auto overflow-x-auto hide-scrollbar">
          <button
            className={`whitespace-nowrap px-6 py-3 font-medium text-sm transition-colors relative ${activeTab === 'stok' ? 'text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}
            onClick={() => setActiveTab('stok')}
          >
            Daftar Stok
            {activeTab === 'stok' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600" />}
          </button>
          <button
            className={`whitespace-nowrap px-6 py-3 font-medium text-sm transition-colors relative flex items-center ${activeTab === 'riwayat' ? 'text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}
            onClick={() => setActiveTab('riwayat')}
          >
            <History size={16} className="mr-2" /> Riwayat Transaksi
            {activeTab === 'riwayat' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600" />}
          </button>
        </div>
        {activeTab === 'stok' && (
          <div className="w-full md:w-auto pb-2 flex flex-col md:flex-row md:items-center md:gap-4">
            <input
              type="text"
              placeholder="Cari nama atau kategori..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm w-full md:w-64"
            />
            {canManageGoods && (
              <button 
                onClick={() => { setAddError(''); setIsAddModalOpen(true); }}
                className="mt-3 md:mt-0 inline-flex items-center px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors shadow-sm"
              >
                <Plus size={18} className="mr-2" />
                Barang Baru
              </button>
            )}
          </div>
        )}
        {activeTab === 'riwayat' && (
          <div className="w-full md:w-auto pb-2 flex flex-wrap items-center gap-2">
            <FilterSelect
              value={filterItemId}
              onChange={setFilterItemId}
              options={itemOptions}
              placeholder="Semua Barang"
              className="w-full sm:w-44"
            />
            <FilterSelect
              value={filterPic}
              onChange={setFilterPic}
              options={picOptions}
              placeholder="Semua Penanggung Jawab"
              className="w-full sm:w-52"
            />
            <TimeFilter value={timeFilter} onChange={setTimeFilter} accent="blue" />
          </div>
        )}
      </div>

      {activeTab === 'stok' ? (
        <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse whitespace-nowrap">
            <thead>
              <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <th className="p-4 font-semibold text-sm">Nama Barang</th>
                <th className="p-4 font-semibold text-sm">Kategori</th>
                <th className="p-4 font-semibold text-sm">Stok</th>
                <th className="p-4 font-semibold text-sm">Satuan</th>
                <th className="p-4 font-semibold text-sm text-center">Detail</th>
                <th className="p-4 font-semibold text-sm text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredGoods.map(item => (
                <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                  <td className="p-4 font-medium text-slate-800">{item.name}</td>
                  <td className="p-4 text-slate-600">
                    <span className="px-2 py-1 bg-slate-100 text-xs rounded-full">{item.category}</span>
                  </td>
                  <td className="p-4">
                    <div className="flex flex-col">
                      <span className={`font-bold ${item.stock <= item.minStock ? 'text-red-500' : 'text-slate-700'}`}>
                        {item.stock}
                      </span>
                      <span className="text-xs text-slate-400">Min: {item.minStock}</span>
                    </div>
                  </td>
                  <td className="p-4 text-slate-600">{item.unit}</td>
                  <td className="p-4 text-center">
                    <button
                      type="button"
                      onClick={() => setDetailItemId(item.id)}
                      className="inline-flex items-center justify-center p-1.5 text-green-600 hover:bg-green-50 rounded-full transition-colors"
                      title="Lihat detail & variasi"
                      aria-label={`Lihat detail ${item.name}`}
                    >
                      <Eye size={18} />
                    </button>
                  </td>
                  <td className="p-4 text-right">
                    {canManageGoods ? (
                      <div className="inline-flex justify-end">
                        <ActionMenu
                          items={[
                            {
                              label: 'Masuk',
                              icon: <ArrowDown size={14} />,
                              className: 'text-green-700',
                              onClick: () => openTransaction(item, 'IN'),
                            },
                            {
                              label: 'Keluar',
                              icon: <ArrowUp size={14} />,
                              className: 'text-amber-600',
                              disabled: item.stock === 0,
                              onClick: () => openTransaction(item, 'OUT'),
                            },
                            {
                              label: 'Edit',
                              icon: <Pencil size={14} />,
                              className: 'text-blue-600',
                              onClick: () => openEdit(item),
                            },
                            {
                              label: 'Hapus',
                              icon: <Trash2 size={14} />,
                              danger: true,
                              onClick: () => setItemToDelete(item.id),
                            },
                          ]}
                        />
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">Lihat saja</span>
                    )}
                  </td>
                </tr>
              ))}
              {goods.length === 0 && (
                <tr><td colSpan={6} className="p-8 text-center text-slate-500">Belum ada data barang</td></tr>
              )}
            </tbody>
          </table>
        </div>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse whitespace-nowrap">
              <thead>
                <tr className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <th className="p-4 font-semibold text-sm cursor-pointer select-none hover:bg-slate-100 transition-colors" onClick={() => handleSort('date')}>
                  <div className="flex items-center space-x-1">
                    <span>Waktu</span>
                    {sortBy === 'date' && (sortOrder === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />)}
                  </div>
                </th>
                <th className="p-4 font-semibold text-sm cursor-pointer select-none hover:bg-slate-100 transition-colors" onClick={() => handleSort('item')}>
                  <div className="flex items-center space-x-1">
                    <span>Barang</span>
                    {sortBy === 'item' && (sortOrder === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />)}
                  </div>
                </th>
                <th className="p-4 font-semibold text-sm">Tipe</th>
                <th className="p-4 font-semibold text-sm">Jumlah</th>
                <th className="p-4 font-semibold text-sm cursor-pointer select-none hover:bg-slate-100 transition-colors" onClick={() => handleSort('pic')}>
                  <div className="flex items-center space-x-1">
                    <span>Penanggung Jawab</span>
                    {sortBy === 'pic' && (sortOrder === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />)}
                  </div>
                </th>
                <th className="p-4 font-semibold text-sm">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedTransactions.map(tx => {
                const item = goods.find(g => g.id === tx.itemId);
                const variant = tx.variantId ? item?.variants?.find(v => v.id === tx.variantId) : null;
                return (
                  <tr key={tx.id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-4 text-sm text-slate-600">{new Date(tx.date).toLocaleString('id-ID')}</td>
                    <td className="p-4 font-medium text-slate-800">
                      <div>{item?.name || 'Barang Terhapus'}</div>
                      {variant && (
                        <div className="text-xs font-normal text-slate-500">
                          {variant.brand}{variant.typeSeries ? ` - ${variant.typeSeries}` : ''}
                        </div>
                      )}
                    </td>
                    <td className="p-4">
                      {tx.type === 'IN' ? (
                        <span className="flex items-center text-xs font-medium text-green-700 bg-green-100 px-2 py-1 rounded-full w-fit">
                          <ArrowDown size={12} className="mr-1" /> Masuk
                        </span>
                      ) : (
                        <span className="flex items-center text-xs font-medium text-red-700 bg-red-100 px-2 py-1 rounded-full w-fit">
                          <ArrowUp size={12} className="mr-1" /> Keluar
                        </span>
                      )}
                    </td>
                    <td className="p-4 font-medium">
                      {tx.type === 'IN' ? '+' : '-'}{tx.quantity} {item?.unit}
                    </td>
                    <td className="p-4 text-sm font-medium text-slate-700">{tx.pic || '-'}</td>
                    <td className="p-4 text-sm text-slate-600">{tx.notes || '-'}</td>
                  </tr>
                );
              })}
              {sortedTransactions.length === 0 && (
                <tr><td colSpan={6} className="p-8 text-center text-slate-500">Belum ada riwayat transaksi</td></tr>
              )}
            </tbody>
          </table>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmDeleteModal 
        isOpen={!!itemToDelete}
        onClose={() => setItemToDelete(null)}
        onConfirm={() => {
          if (itemToDelete) removeGoodsItem(itemToDelete);
        }}
        title="Hapus Barang"
      />

      {/* Detail & Variants Popup */}
      <GoodsDetailModal
        isOpen={!!detailItem}
        item={detailItem}
        transactions={goodsTransactions}
        canManage={canManageGoods}
        onClose={() => setDetailItemId(null)}
        onAddVariant={addGoodsVariant}
        onUpdateVariant={(variantId, payload) => updateGoodsVariant(variantId, payload)}
        onRemoveVariant={removeGoodsVariant}
      />

      {/* Edit Item Modal */}
      {isEditModalOpen && (
        <div className="fixed inset-0 bg-black/20 flex items-center justify-center z-50 p-4 pointer-events-none">
          <motion.div
            drag
            dragMomentum={false}
            className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden pointer-events-auto"
          >
            <div className="p-6 border-b border-slate-100 cursor-move bg-slate-50">
              <h3 className="text-xl font-bold text-slate-800">Edit Barang</h3>
            </div>
            <form onSubmit={handleEditItem} className="p-4 sm:p-6 space-y-4 overflow-y-auto max-h-[80vh]">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Nama Barang</label>
                <input
                  required
                  type="text"
                  value={editForm.name}
                  onChange={e => setEditForm({ ...editForm, name: e.target.value })}
                  className={`w-full p-2.5 border ${editExactMatch ? 'border-red-500 focus:ring-red-500 focus:border-red-500' : 'border-slate-300 focus:ring-blue-500 focus:border-blue-500'} rounded-lg focus:ring-2 outline-none`}
                />
                {editExactMatch && (
                  <p className="text-red-500 text-xs mt-1 font-medium">Barang dengan nama ini sudah ada di sistem!</p>
                )}
              </div>
              <div className="relative">
                <label className="block text-sm font-medium text-slate-700 mb-1">Kategori</label>
                <AutocompleteInput
                  id="edit-category-input"
                  value={editForm.category}
                  onChange={v => setEditForm({ ...editForm, category: v })}
                  options={uniqueCategories}
                  placeholder="Pilih atau ketik kategori..."
                  className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Batas Minimum</label>
                  <input
                    required
                    type="number"
                    min="0"
                    value={editForm.minStock}
                    onChange={e => setEditForm({ ...editForm, minStock: Number(e.target.value) })}
                    className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  />
                </div>
                <div className="relative">
                  <label className="block text-sm font-medium text-slate-700 mb-1">Satuan</label>
                  <AutocompleteInput
                    id="edit-unit-input"
                    value={editForm.unit}
                    onChange={v => setEditForm({ ...editForm, unit: v })}
                    options={uniqueUnits}
                    placeholder="Mis: Pcs, Kg"
                    className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  />
                </div>
              </div>
              <p className="text-xs text-slate-500">
                Stok saat ini: <span className="font-semibold text-slate-700">{goods.find(g => g.id === editItemId)?.stock ?? 0} {editForm.unit}</span>. Perubahan stok dilakukan lewat transaksi Masuk/Keluar.
              </p>
              {editError && <p className="text-xs font-medium text-red-600">{editError}</p>}
              <div className="pt-4 flex space-x-3 justify-end">
                <button
                  type="button"
                  onClick={() => { setIsEditModalOpen(false); setEditItemId(null); }}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={editExactMatch || editSaving}
                  className={`px-4 py-2 text-white rounded-lg transition-colors ${editExactMatch || editSaving ? 'bg-slate-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'}`}
                >
                  {editSaving ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Add Item Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-black/20 flex items-center justify-center z-50 p-4 pointer-events-none">
          <motion.div 
            drag 
            dragMomentum={false}
            className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden pointer-events-auto"
          >
            <div className="p-6 border-b border-slate-100 cursor-move bg-slate-50">
              <h3 className="text-xl font-bold text-slate-800">Tambah Barang Baru</h3>
            </div>
            <form onSubmit={handleAddItem} className="p-4 sm:p-6 space-y-4 overflow-y-auto max-h-[80vh]">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Nama Barang</label>
                <input required type="text" value={newItem.name} onChange={e => setNewItem({...newItem, name: e.target.value})} className={`w-full p-2.5 border ${exactMatch ? 'border-red-500 focus:ring-red-500 focus:border-red-500' : 'border-slate-300 focus:ring-blue-500 focus:border-blue-500'} rounded-lg focus:ring-2 outline-none`} />
                {exactMatch && (
                  <p className="text-red-500 text-xs mt-1 font-medium">Barang dengan nama ini sudah ada di sistem!</p>
                )}
                {similarGoods.length > 0 && (
                  <p className="text-slate-500 text-xs mt-1">Saran / Mirip: {similarGoods.map(g => g.name).join(', ')}</p>
                )}
              </div>
              <div className="relative">
                <label className="block text-sm font-medium text-slate-700 mb-1">Kategori</label>
                <AutocompleteInput 
                  id="category-input"
                  value={newItem.category} 
                  onChange={v => setNewItem({...newItem, category: v})} 
                  options={uniqueCategories}
                  placeholder="Pilih atau ketik kategori..."
                  className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Batas Minimum</label>
                  <input required type="number" min="0" value={newItem.minStock} onChange={e => setNewItem({...newItem, minStock: Number(e.target.value)})} className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
                </div>
                <div className="relative">
                  <label className="block text-sm font-medium text-slate-700 mb-1">Satuan</label>
                  <AutocompleteInput 
                    id="unit-input"
                    value={newItem.unit} 
                    onChange={v => setNewItem({...newItem, unit: v})} 
                    options={uniqueUnits}
                    placeholder="Mis: Pcs, Kg"
                    className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  />
                </div>
              </div>
              <p className="text-xs text-slate-500">
                Stok awal bernilai 0. Tambahkan jumlah stok melalui transaksi Masuk.
              </p>
              {addError && <p className="text-xs font-medium text-red-600">{addError}</p>}
              <div className="pt-4 flex space-x-3 justify-end">
                <button type="button" onClick={() => setIsAddModalOpen(false)} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors">Batal</button>
                <button
                  type="submit"
                  disabled={exactMatch || addSaving}
                  className={`px-4 py-2 text-white rounded-lg transition-colors ${exactMatch || addSaving ? 'bg-slate-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'}`}
                >
                  {addSaving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Transaction Modal */}
      {isTxModalOpen && (
        <div className="fixed inset-0 bg-black/20 flex items-center justify-center z-50 p-4 pointer-events-none">
          <motion.div 
            drag 
            dragMomentum={false}
            className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden pointer-events-auto"
          >
            <div className="p-6 border-b border-slate-100 flex justify-between items-center cursor-move bg-slate-50">
              <h3 className="text-xl font-bold text-slate-800">
                Catat Barang {txForm.type === 'IN' ? 'Masuk' : 'Keluar'}
              </h3>
            </div>
            <form onSubmit={handleTransaction} className="p-4 sm:p-6 space-y-4 overflow-y-auto max-h-[80vh]">
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 mb-4">
                <span className="text-sm text-slate-500">Barang terpilih:</span>
                <p className="font-semibold text-slate-800">{txItem?.name}</p>
                <p className="text-xs text-slate-500 mt-1">Stok saat ini: {txItem?.stock} {txItem?.unit}</p>
              </div>

              {txItem && (txItem.variants?.length ?? 0) > 0 && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Merk</label>
                      <select
                        required
                        value={txForm.variantBrand}
                        onChange={e => {
                          const brand = e.target.value;
                          const first = (txItem.variants ?? []).find(v => v.brand === brand);
                          setTxForm({ ...txForm, variantBrand: brand, variantSeries: first?.typeSeries ?? '' });
                        }}
                        className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white"
                      >
                        <option value="" disabled>Pilih Merk</option>
                        {txVariantBrands.map(brand => (
                          <option key={brand} value={brand}>{brand}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Seri</label>
                      <select
                        required
                        value={txForm.variantSeries}
                        onChange={e => setTxForm({ ...txForm, variantSeries: e.target.value })}
                        className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white"
                      >
                        {txVariantSeries.length === 0 && <option value="">-</option>}
                        {txVariantSeries.map(series => (
                          <option key={series || '__empty'} value={series}>{series || '(Tanpa seri)'}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <p className="text-xs text-slate-500 -mt-2">
                    Merk & Seri diambil dari variasi barang yang tersedia.
                    {txForm.type === 'OUT' && (
                      <> Stok varian saat ini: <span className="font-semibold text-slate-700">{txSelectedVariantNet} {txItem.unit}</span>.</>
                    )}
                  </p>
                </>
              )}
              
              {txForm.type === 'OUT' && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Nama Teknisi / Penanggung Jawab</label>
                  <select 
                    required
                    value={txForm.pic} 
                    onChange={e => setTxForm({...txForm, pic: e.target.value})} 
                    className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                  >
                    <option value="" disabled>Pilih Teknisi</option>
                    {technicians.map(t => (
                      <option key={t.id} value={t.name}>{t.name} - {t.role}</option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Jumlah</label>
                <input 
                  required type="number" min="1" 
                  max={txForm.type === 'OUT' ? txItem?.stock : undefined}
                  value={txForm.quantity} 
                  onChange={e => setTxForm({...txForm, quantity: Number(e.target.value)})} 
                  className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" 
                />
                {txForm.type === 'OUT' && (
                  <p className="text-xs text-slate-500 mt-1">
                    Stok tersedia: {txItem?.stock ?? 0} {txItem?.unit ?? ''}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Keterangan / Referensi</label>
                <textarea 
                  required 
                  rows={3}
                  value={txForm.notes} 
                  onChange={e => setTxForm({...txForm, notes: e.target.value})} 
                  className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none resize-none" 
                />
              </div>
              {txError && <p className="text-xs font-medium text-red-600">{txError}</p>}
              <div className="pt-4 flex space-x-3 justify-end">
                <button type="button" onClick={() => setIsTxModalOpen(false)} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors">Batal</button>
                <button
                  type="submit"
                  disabled={txSaving}
                  className={`px-4 py-2 text-white rounded-lg transition-colors ${txSaving ? 'bg-slate-400 cursor-not-allowed' : txForm.type === 'IN' ? 'bg-green-600 hover:bg-green-700' : 'bg-red-600 hover:bg-red-700'}`}
                >
                  {txSaving ? 'Menyimpan...' : 'Simpan Transaksi'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
};
