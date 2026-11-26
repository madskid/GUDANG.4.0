import React, { useMemo, useState } from 'react';
import { useAppContext } from '../../store';
import { History, Search, LogIn, LogOut, Plus, Pencil, Trash2 } from 'lucide-react';
import { FilterSelect } from '../FilterSelect';
import { TimeFilter, matchesTimeFilter, TimeFilterValue } from '../TimeFilter';
import { ActivityAction, ActivityLog } from '../../types';

const ACTION_OPTIONS = [
  { value: 'LOGIN', label: 'Masuk (Login)' },
  { value: 'LOGOUT', label: 'Keluar (Logout)' },
  { value: 'CREATE', label: 'Tambah' },
  { value: 'UPDATE', label: 'Ubah' },
  { value: 'DELETE', label: 'Hapus' },
];

const ENTITY_OPTIONS = [
  { value: 'AUTH', label: 'Autentikasi' },
  { value: 'GOODS', label: 'Barang' },
  { value: 'TRANSACTION', label: 'Transaksi' },
  { value: 'EQUIPMENT', label: 'Alat' },
  { value: 'VEHICLE', label: 'Kendaraan' },
  { value: 'TECHNICIAN', label: 'Teknisi' },
  { value: 'USER', label: 'Akun Login' },
  { value: 'COMPANY', label: 'Perusahaan / Cabang' },
];

const ENTITY_LABELS: Record<string, string> = {
  AUTH: 'Autentikasi',
  GOODS: 'Barang',
  TRANSACTION: 'Transaksi',
  EQUIPMENT: 'Alat',
  VEHICLE: 'Kendaraan',
  TECHNICIAN: 'Teknisi',
  USER: 'Akun Login',
  COMPANY: 'Perusahaan / Cabang',
};

const ACTION_STYLES: Record<ActivityAction, { label: string; className: string; icon: React.ReactNode }> = {
  LOGIN: {
    label: 'Masuk',
    className: 'bg-emerald-100 text-emerald-700',
    icon: <LogIn size={12} className="mr-1" />,
  },
  LOGOUT: {
    label: 'Keluar',
    className: 'bg-slate-200 text-slate-700',
    icon: <LogOut size={12} className="mr-1" />,
  },
  CREATE: {
    label: 'Tambah',
    className: 'bg-blue-100 text-blue-700',
    icon: <Plus size={12} className="mr-1" />,
  },
  UPDATE: {
    label: 'Ubah',
    className: 'bg-amber-100 text-amber-700',
    icon: <Pencil size={12} className="mr-1" />,
  },
  DELETE: {
    label: 'Hapus',
    className: 'bg-red-100 text-red-700',
    icon: <Trash2 size={12} className="mr-1" />,
  },
};

export const ActivityLogView: React.FC = () => {
  const { activityLogs, companies, currentUser } = useAppContext();

  const [searchQuery, setSearchQuery] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [entityFilter, setEntityFilter] = useState('');
  const [branchFilter, setBranchFilter] = useState('');
  const [timeFilter, setTimeFilter] = useState<TimeFilterValue>({ mode: 'all' });

  const showBranchFilter = currentUser?.role === 'superadmin' || currentUser?.role === 'pengawas';
  const branchOptions = useMemo(
    () => companies.map(c => ({ value: c.id, label: c.name })),
    [companies]
  );

  const getCompanyName = (companyId?: string | null) =>
    companies.find(company => company.id === companyId)?.name || '-';

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activityLogs.filter((log: ActivityLog) => {
      if (actionFilter && log.action !== actionFilter) return false;
      if (entityFilter && log.entity !== entityFilter) return false;
      if (branchFilter && log.companyId !== branchFilter) return false;
      if (!matchesTimeFilter(log.date, timeFilter)) return false;
      if (q) {
        return (
          log.description.toLowerCase().includes(q) ||
          log.username.toLowerCase().includes(q) ||
          (ENTITY_LABELS[log.entity] ?? log.entity).toLowerCase().includes(q) ||
          getCompanyName(log.companyId).toLowerCase().includes(q)
        );
      }
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activityLogs, searchQuery, actionFilter, entityFilter, branchFilter, timeFilter, companies]);

  const countByAction = useMemo(() => {
    return filteredLogs.reduce<Record<string, number>>((acc, log) => {
      acc[log.action] = (acc[log.action] ?? 0) + 1;
      return acc;
    }, {});
  }, [filteredLogs]);

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center">
            <History size={24} className="mr-2 text-blue-600" />
            Log Aktivitas
          </h1>
          <p className="text-slate-500 mt-1">Catatan seluruh aktivitas pengguna di aplikasi.</p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
          <p className="text-xs font-medium text-slate-500">Total</p>
          <p className="text-xl font-bold text-slate-800">{filteredLogs.length}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
          <p className="text-xs font-medium text-slate-500">Masuk</p>
          <p className="text-xl font-bold text-emerald-600">{countByAction.LOGIN ?? 0}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
          <p className="text-xs font-medium text-slate-500">Tambah</p>
          <p className="text-xl font-bold text-blue-600">{countByAction.CREATE ?? 0}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
          <p className="text-xs font-medium text-slate-500">Ubah</p>
          <p className="text-xl font-bold text-amber-600">{countByAction.UPDATE ?? 0}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4">
          <p className="text-xs font-medium text-slate-500">Hapus</p>
          <p className="text-xl font-bold text-red-600">{countByAction.DELETE ?? 0}</p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50/50 flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <input
              type="text"
              placeholder="Cari aktivitas, pengguna..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm"
            />
            <Search className="absolute left-3 top-2.5 text-slate-400" size={18} />
          </div>
          <FilterSelect
            value={actionFilter}
            onChange={setActionFilter}
            options={ACTION_OPTIONS}
            placeholder="Semua Aksi"
            className="w-full sm:w-40"
          />
          <FilterSelect
            value={entityFilter}
            onChange={setEntityFilter}
            options={ENTITY_OPTIONS}
            placeholder="Semua Modul"
            className="w-full sm:w-48"
          />
          {showBranchFilter && (
            <FilterSelect
              value={branchFilter}
              onChange={setBranchFilter}
              options={branchOptions}
              placeholder="Semua Cabang"
              className="w-full sm:w-48"
            />
          )}
          <TimeFilter value={timeFilter} onChange={setTimeFilter} accent="blue" />
        </div>

        <div className="overflow-x-auto hide-scrollbar">
          <table className="w-full text-left text-sm whitespace-nowrap">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-4 font-semibold">Waktu</th>
                <th className="px-4 py-4 font-semibold">Pengguna</th>
                <th className="px-4 py-4 font-semibold">Aksi</th>
                <th className="px-4 py-4 font-semibold">Modul</th>
                <th className="px-4 py-4 font-semibold">Perusahaan / Cabang</th>
                <th className="px-4 py-4 font-semibold">Deskripsi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLogs.length > 0 ? (
                filteredLogs.map(log => {
                  const style = ACTION_STYLES[log.action] ?? {
                    label: log.action,
                    className: 'bg-slate-100 text-slate-700',
                    icon: null,
                  };
                  return (
                    <tr key={log.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-3 text-slate-600 text-xs">
                        {new Date(log.date).toLocaleString('id-ID')}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-800">{log.username}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-semibold ${style.className}`}>
                          {style.icon}
                          {style.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {ENTITY_LABELS[log.entity] ?? log.entity}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{getCompanyName(log.companyId)}</td>
                      <td className="px-4 py-3 text-slate-700 whitespace-normal max-w-md">{log.description}</td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-500">
                    Belum ada aktivitas yang cocok dengan filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
