import { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { useAuth } from '../../hooks/useAuth';

const statusColors = {
  pending: 'bg-yellow-100 text-yellow-700',
  in_progress: 'bg-blue-100 text-blue-700',
  completed: 'bg-green-100 text-green-700',
  cancelled: 'bg-gray-100 text-gray-500',
};

const fmt = (d) => d ? format(new Date(d), 'dd/MM/yyyy') : '—';

export default function WorkflowTasksPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [editTask, setEditTask] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const isAdminOrVerifier = ['admin', 'verifier'].includes(user?.role);
  const isAdmin = user?.role === 'admin';

  const [form, setForm] = useState({
    titleId: searchParams.get('titleId') || '',
    titleNumber: '',
    taskType: 'partitioning',
    surveyorName: '',
    areaToPartition: '',
    notes: '',
  });
  const [titleLookup, setTitleLookup] = useState({ loading: false, label: '' });
  const [saving, setSaving] = useState(false);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchParams.get('titleId')) params.set('titleId', searchParams.get('titleId'));
      const { data } = await api.get(`/survey-tasks?${params}`);
      setTasks(data.data || data);
    } catch {
      toast.error(t('common.serverError'));
    } finally {
      setLoading(false);
    }
  }, [searchParams, t]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  // Pre-lookup title if titleId provided in URL
  useEffect(() => {
    const tid = searchParams.get('titleId');
    if (tid) {
      api.get(`/land-titles/${tid}`)
        .then(({ data }) => {
          setForm((f) => ({ ...f, titleId: tid, titleNumber: data.titleNumber }));
          setTitleLookup({ loading: false, label: `✓ ${data.titleNumber} — ${data.ownerName}` });
        })
        .catch(() => {});
    }
  }, [searchParams]);

  const lookupTitle = async (titleNumber) => {
    if (!titleNumber?.trim()) {
      setForm((f) => ({ ...f, titleId: '' }));
      setTitleLookup({ loading: false, label: '' });
      return;
    }
    setTitleLookup({ loading: true, label: '' });
    try {
      const { data } = await api.get(`/land-titles?titleNumber=${encodeURIComponent(titleNumber.trim())}&limit=1`);
      const found = data.data?.[0];
      if (found) {
        setForm((f) => ({ ...f, titleId: found._id }));
        setTitleLookup({ loading: false, label: `✓ ${found.titleNumber} — ${found.ownerName}` });
      } else {
        setForm((f) => ({ ...f, titleId: '' }));
        setTitleLookup({ loading: false, label: '✗ Title not found' });
      }
    } catch {
      setForm((f) => ({ ...f, titleId: '' }));
      setTitleLookup({ loading: false, label: '✗ Lookup failed' });
    }
  };

  const handleSave = async () => {
    if (!form.titleId) return toast.error('Please look up and select a valid land title first.');
    setSaving(true);
    try {
      const payload = {
        titleId: form.titleId,
        taskType: form.taskType,
        surveyorName: form.surveyorName || undefined,
        areaToPartition: form.areaToPartition ? parseFloat(form.areaToPartition) : undefined,
        notes: form.notes || undefined,
      };
      if (editTask) {
        await api.put(`/survey-tasks/${editTask._id}`, payload);
        toast.success(t('surveyTasks.saveSuccess'));
      } else {
        await api.post('/survey-tasks', payload);
        toast.success(t('surveyTasks.saveSuccess'));
      }
      setShowCreate(false);
      setEditTask(null);
      resetForm();
      loadTasks();
    } catch (err) {
      toast.error(err.response?.data?.message || t('common.serverError'));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (taskId, status) => {
    try {
      await api.put(`/survey-tasks/${taskId}`, { status });
      setTasks((prev) => prev.map((t) => t._id === taskId ? { ...t, status } : t));
      toast.success(t('surveyTasks.saveSuccess'));
    } catch {
      toast.error(t('common.serverError'));
    }
  };

  const handleDelete = async (task) => {
    if (!window.confirm(`Delete survey task "${task.taskType}" for title ${task.titleId?.titleNumber || ''}?`)) return;
    setDeleting(task._id);
    try {
      await api.delete(`/survey-tasks/${task._id}`);
      toast.success(t('surveyTasks.deleteSuccess'));
      loadTasks();
    } catch {
      toast.error(t('common.serverError'));
    } finally {
      setDeleting(null);
    }
  };

  const openEdit = (task) => {
    setEditTask(task);
    setForm({
      titleId: task.titleId?._id || task.titleId,
      titleNumber: task.titleId?.titleNumber || '',
      taskType: task.taskType,
      surveyorName: task.surveyorName || '',
      areaToPartition: task.areaToPartition || '',
      notes: task.notes || '',
    });
    setTitleLookup({ loading: false, label: task.titleId?.titleNumber ? `✓ ${task.titleId.titleNumber} — ${task.titleId.ownerName || ''}` : '' });
    setShowCreate(true);
  };

  const resetForm = () => {
    setForm({ titleId: searchParams.get('titleId') || '', titleNumber: '', taskType: 'partitioning', surveyorName: '', areaToPartition: '', notes: '' });
    setTitleLookup({ loading: false, label: '' });
    setEditTask(null);
  };

  const taskTypeLabel = (type) => t(`surveyTasks.taskTypes.${type}`, type);
  const statusLabel = (s) => t(`surveyTasks.statusOptions.${s}`, s);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-black text-gray-900">{t('surveyTasks.title')}</h2>
          <p className="text-sm text-gray-500 mt-0.5">{t('surveyTasks.subtitle')}</p>
        </div>
        {isAdminOrVerifier && (
          <button
            onClick={() => { resetForm(); setShowCreate(true); }}
            className="btn-primary text-sm"
          >
            + {t('surveyTasks.new')}
          </button>
        )}
      </div>

      {/* Create / Edit form */}
      {showCreate && (
        <div className="card space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-gray-800">{editTask ? 'Edit Survey Task' : t('surveyTasks.new')}</h3>
            <button onClick={() => { setShowCreate(false); resetForm(); }} className="text-gray-400 hover:text-gray-600">✕</button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Title lookup */}
            <div className="sm:col-span-2">
              <label className="label">{t('surveyTasks.titleIdLabel')} <span className="text-red-500">*</span></label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={form.titleNumber}
                  onChange={(e) => setForm((f) => ({ ...f, titleNumber: e.target.value }))}
                  onBlur={() => lookupTitle(form.titleNumber)}
                  placeholder="Enter title number"
                  className="input-field flex-1"
                />
                <button type="button" onClick={() => lookupTitle(form.titleNumber)}
                  disabled={titleLookup.loading} className="btn-secondary text-sm px-4">
                  {titleLookup.loading ? '...' : 'Lookup'}
                </button>
              </div>
              {titleLookup.label && (
                <p className={`text-xs mt-1 ${titleLookup.label.startsWith('✓') ? 'text-green-600' : 'text-red-500'}`}>
                  {titleLookup.label}
                </p>
              )}
            </div>

            <div>
              <label className="label">{t('surveyTasks.taskType')} <span className="text-red-500">*</span></label>
              <select value={form.taskType} onChange={(e) => setForm((f) => ({ ...f, taskType: e.target.value }))} className="input-field">
                {['partitioning', 'total_transfer', 'reestablishment', 'site_plan', 'block_plan', 'demarcation'].map((type) => (
                  <option key={type} value={type}>{taskTypeLabel(type)}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="label">{t('surveyTasks.surveyorName')}</label>
              <input type="text" value={form.surveyorName}
                onChange={(e) => setForm((f) => ({ ...f, surveyorName: e.target.value }))}
                className="input-field" placeholder="e.g. Mr. EBWEKANE Chelion N." />
            </div>

            {['partitioning', 'partial_alienation'].includes(form.taskType) && (
              <div>
                <label className="label">{t('surveyTasks.areaToPartition')}</label>
                <input type="number" value={form.areaToPartition}
                  onChange={(e) => setForm((f) => ({ ...f, areaToPartition: e.target.value }))}
                  className="input-field" min="0" step="0.01" />
              </div>
            )}

            <div className="sm:col-span-2">
              <label className="label">{t('surveyTasks.notes')}</label>
              <textarea rows={2} value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                className="input-field" />
            </div>
          </div>

          <div className="flex gap-3 justify-end">
            <button onClick={() => { setShowCreate(false); resetForm(); }} className="btn-secondary" disabled={saving}>
              {t('common.cancel')}
            </button>
            <button onClick={handleSave} className="btn-primary" disabled={saving}>
              {saving ? t('common.loading') : t('common.save')}
            </button>
          </div>
        </div>
      )}

      {/* Task list */}
      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => <div key={i} className="h-16 bg-gray-100 rounded-xl animate-pulse" />)}
        </div>
      ) : tasks.length === 0 ? (
        <div className="card text-center py-10">
          <p className="text-gray-400">{t('surveyTasks.noTasks')}</p>
        </div>
      ) : (
        <div className="card overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="text-left px-4 py-3 font-medium text-gray-600 text-xs">Land Title</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600 text-xs">{t('surveyTasks.taskType')}</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600 text-xs">{t('surveyTasks.status')}</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600 text-xs">{t('surveyTasks.surveyorName')}</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600 text-xs">Survey Date</th>
                  <th className="text-left px-4 py-3 font-medium text-gray-600 text-xs">Created</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {tasks.map((task) => (
                  <tr key={task._id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      {task.titleId ? (
                        <Link to={`/land-titles/${task.titleId._id || task.titleId}`}
                          className="text-[#005730] hover:underline font-medium">
                          {task.titleId.titleNumber || task.titleId}
                        </Link>
                      ) : '—'}
                    </td>
                    <td className="px-4 py-3 font-medium">{taskTypeLabel(task.taskType)}</td>
                    <td className="px-4 py-3">
                      {isAdminOrVerifier ? (
                        <select
                          value={task.status}
                          onChange={(e) => handleStatusChange(task._id, e.target.value)}
                          className={`text-xs font-medium px-2 py-1 rounded-full border-0 cursor-pointer ${statusColors[task.status]}`}
                        >
                          {['pending', 'in_progress', 'completed', 'cancelled'].map((s) => (
                            <option key={s} value={s}>{statusLabel(s)}</option>
                          ))}
                        </select>
                      ) : (
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColors[task.status]}`}>
                          {statusLabel(task.status)}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-600">{task.surveyorName || '—'}</td>
                    <td className="px-4 py-3 text-gray-600">{fmt(task.surveyDate)}</td>
                    <td className="px-4 py-3 text-gray-500 text-xs">{fmt(task.createdAt)}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2 justify-end flex-wrap">
                        <a href={`/api/survey-tasks/${task._id}/application-pdf`}
                          onClick={(e) => { e.preventDefault(); api.get(`/survey-tasks/${task._id}/application-pdf`).then(({ data }) => window.open(data.pdfUrl, '_blank')).catch(() => {}); }}
                          className="text-xs text-purple-600 hover:underline cursor-pointer">Doc 2</a>
                        {task.surveyReportUrl && (
                          <a href={task.surveyReportUrl} target="_blank" rel="noopener noreferrer"
                            className="text-xs text-[#005730] hover:underline">PV PDF</a>
                        )}
                        {isAdminOrVerifier && (
                          <button onClick={() => openEdit(task)} className="text-xs text-blue-600 hover:underline">Edit</button>
                        )}
                        {isAdmin && (
                          <button onClick={() => handleDelete(task)} disabled={deleting === task._id}
                            className="text-xs text-red-500 hover:underline disabled:opacity-50">
                            {deleting === task._id ? '...' : t('common.delete', 'Delete')}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
