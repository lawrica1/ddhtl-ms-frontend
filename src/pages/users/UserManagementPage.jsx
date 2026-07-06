import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import api from '../../services/api';
import SkeletonLoader from '../../components/common/SkeletonLoader';

const ROLE_BADGE = { admin: 'badge-red', clerk: 'badge-blue', archivist: 'badge-green' };
const INST_BADGE = { civil_status: 'badge-blue', land_tenure: 'badge-green', both: 'badge-gray' };
const INST_LABEL = { civil_status: 'Civil Status', land_tenure: 'Land Tenure', both: 'Both' };

export default function UserManagementPage() {
  const { t } = useTranslation();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editUser, setEditUser] = useState(null);

  const { register, handleSubmit, reset, watch, formState: { errors, isSubmitting } } = useForm();
  const selectedRole = watch('role');

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/users');
      setUsers(data);
    } catch {
      toast.error(t('common.serverError'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchUsers(); }, []);

  const openCreate = () => { setEditUser(null); reset({ role: 'clerk', institution: 'civil_status' }); setShowForm(true); };
  const openEdit = (user) => {
    setEditUser(user);
    reset({ fullName: user.fullName, email: user.email, role: user.role, isActive: user.isActive, preferredLanguage: user.preferredLanguage, institution: user.institution });
    setShowForm(true);
  };

  const onSubmit = async (formData) => {
    try {
      if (editUser) {
        await api.put(`/users/${editUser._id}`, formData);
        toast.success(t('users.saveSuccess'));
      } else {
        await api.post('/users', { ...formData, password: formData.password });
        toast.success(t('users.createSuccess'));
      }
      setShowForm(false);
      fetchUsers();
    } catch (err) {
      const msg = err.response?.data?.message;
      if (msg?.includes('exists')) toast.error(t('common.duplicateError'));
      else toast.error(t('common.serverError'));
    }
  };

  const handleToggleActive = async (user) => {
    try {
      await api.put(`/users/${user._id}`, { isActive: !user.isActive });
      toast.success(t('users.saveSuccess'));
      fetchUsers();
    } catch {
      toast.error(t('common.serverError'));
    }
  };

  const handleUnlock = async (user) => {
    try {
      await api.put(`/users/${user._id}`, { unlockAccount: true });
      toast.success('Account unlocked.');
      fetchUsers();
    } catch {
      toast.error(t('common.serverError'));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900">{t('users.title')}</h2>
        <button onClick={openCreate} className="btn-primary">{t('users.new')}</button>
      </div>

      {/* Form modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md mx-4 p-6">
            <h3 className="text-lg font-semibold mb-4">{editUser ? t('common.edit') : t('users.new')}</h3>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-3" noValidate>
              <div>
                <label className="label">{t('users.fullName')} *</label>
                <input {...register('fullName', { required: true })} className={`input-field ${errors.fullName ? 'input-error' : ''}`} />
              </div>
              <div>
                <label className="label">{t('users.email')} *</label>
                <input type="email" {...register('email', { required: true })} className={`input-field ${errors.email ? 'input-error' : ''}`} />
              </div>
              {!editUser && (
                <div>
                  <label className="label">{t('users.username')} *</label>
                  <input {...register('username', { required: !editUser })} className={`input-field ${errors.username ? 'input-error' : ''}`} />
                </div>
              )}
              {!editUser && (
                <div>
                  <label className="label">{t('users.password')} *</label>
                  <input type="password" {...register('password', { required: !editUser, minLength: 8 })} className={`input-field ${errors.password ? 'input-error' : ''}`} />
                  {errors.password && <p className="error-text">Min 8 characters.</p>}
                </div>
              )}
              <div>
                <label className="label">{t('users.role')} *</label>
                <select {...register('role', { required: true })} className="input-field">
                  <option value="admin">{t('users.roles.admin')}</option>
                  <option value="clerk">{t('users.roles.clerk')}</option>
                  <option value="archivist">{t('users.roles.archivist')}</option>
                </select>
              </div>
              <div>
                <label className="label">Institution *</label>
                <select {...register('institution', { required: true })} className="input-field">
                  {selectedRole === 'admin' ? (
                    <option value="both">⚖️ Both (Admin)</option>
                  ) : (
                    <>
                      <option value="civil_status">📜 Civil Status Office</option>
                      <option value="land_tenure">🏡 Regional Land Tenure Office</option>
                    </>
                  )}
                </select>
              </div>
              {editUser && (
                <div className="flex items-center gap-2">
                  <input type="checkbox" id="isActive" {...register('isActive')} />
                  <label htmlFor="isActive" className="text-sm text-gray-700">{t('users.active')}</label>
                </div>
              )}
              <div className="flex gap-3 pt-2 justify-end">
                <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">{t('common.cancel')}</button>
                <button type="submit" disabled={isSubmitting} className="btn-primary">{isSubmitting ? t('common.loading') : t('common.save')}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Users table */}
      <div className="card p-0 overflow-hidden">
        {loading ? (
          <div className="p-4"><SkeletonLoader rows={5} /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">{t('users.fullName')}</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">{t('users.username')}</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">{t('users.role')}</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">Institution</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">{t('users.status')}</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600">{t('users.lastLogin')}</th>
                  <th className="text-right px-4 py-3 font-medium text-gray-600">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {users.map((u) => (
                  <tr key={u._id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <p className="font-medium">{u.fullName}</p>
                      <p className="text-xs text-gray-400">{u.email}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{u.username}</td>
                    <td className="px-4 py-3">
                      <span className={`badge ${ROLE_BADGE[u.role] || 'badge-gray'}`}>{t(`users.roles.${u.role}`)}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`badge ${INST_BADGE[u.institution] || 'badge-gray'}`}>{INST_LABEL[u.institution] || u.institution}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`badge ${u.isActive ? 'badge-green' : 'badge-red'}`}>
                        {u.isActive ? t('users.active') : t('users.inactive')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500">
                      {u.lastLogin ? format(new Date(u.lastLogin), 'dd/MM/yy HH:mm') : '—'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex gap-2 justify-end">
                        <button onClick={() => openEdit(u)} className="text-xs text-primary-900 hover:underline">{t('common.edit')}</button>
                        <button onClick={() => handleToggleActive(u)} className="text-xs text-orange-600 hover:underline">
                          {u.isActive ? t('users.deactivate') : t('users.activate')}
                        </button>
                        {u.lockUntil && new Date(u.lockUntil) > new Date() && (
                          <button onClick={() => handleUnlock(u)} className="text-xs text-red-600 hover:underline">{t('users.unlock')}</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
