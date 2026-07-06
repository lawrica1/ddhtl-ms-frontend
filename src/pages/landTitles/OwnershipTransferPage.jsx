import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import api from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';

export default function OwnershipTransferPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    defaultValues: { transferDate: new Date().toISOString().slice(0, 10) },
  });

  useEffect(() => {
    api.get(`/land-titles/${id}`)
      .then(({ data }) => setRecord(data))
      .catch(() => toast.error(t('landTitle.notFound')))
      .finally(() => setLoading(false));
  }, [id, t]);

  const onSubmit = async (formData) => {
    try {
      await api.post(`/land-titles/${id}/transfer`, formData);
      toast.success(t('landTitle.transferSuccess'));
      navigate(`/land-titles/${id}`);
    } catch {
      toast.error(t('common.serverError'));
    }
  };


  return (
    <div className="space-y-4">
      <div>
        <button
          onClick={() => navigate(`/land-titles/${id}`)}
          className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-[#005730] transition-colors font-medium mb-2"
        >
          ← Back to Land Title
        </button>
        <h2 className="text-2xl font-bold text-gray-900">{t('landTitle.transfer')}</h2>
      </div>

      {loading ? (
        <div className="card bg-blue-50 border-blue-200 animate-pulse">
          <div className="h-4 w-48 bg-blue-200 rounded" />
        </div>
      ) : record && (
        <div className="card bg-blue-50 border-blue-200">
          <p className="text-sm text-blue-900">
            <span className="font-semibold">{t('landTitle.currentOwner')}:</span> {record.ownerName}
          </p>
          <p className="text-xs text-blue-700 mt-1">Parcel: {record.parcelNumber}</p>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="card space-y-4" noValidate>
        <div>
          <label className="label">{t('landTitle.newOwner')} <span className="text-red-500">*</span></label>
          <input {...register('newOwnerName', { required: true })} className={`input-field ${errors.newOwnerName ? 'input-error' : ''}`} />
          {errors.newOwnerName && <p className="error-text">{t('common.required')}</p>}
        </div>

        <div>
          <label className="label">{t('landTitle.newOwnerNIN')}</label>
          <input {...register('newOwnerNIN')} className="input-field" />
        </div>

        <div>
          <label className="label">{t('landTitle.transferDate')} <span className="text-red-500">*</span></label>
          <input type="date" {...register('transferDate', { required: true })} className={`input-field ${errors.transferDate ? 'input-error' : ''}`} />
          {errors.transferDate && <p className="error-text">{t('common.required')}</p>}
        </div>

        <div>
          <label className="label">{t('landTitle.transferType')} <span className="text-red-500">*</span></label>
          <select {...register('transferType', { required: true })} className="input-field">
            <option value="total_alienation">{t('landTitle.transferTypes.total_alienation')}</option>
            <option value="partial_alienation">{t('landTitle.transferTypes.partial_alienation')}</option>
            <option value="sale">{t('landTitle.transferTypes.sale')}</option>
            <option value="inheritance">{t('landTitle.transferTypes.inheritance')}</option>
            <option value="donation">{t('landTitle.transferTypes.donation')}</option>
            <option value="court_order">{t('landTitle.transferTypes.court_order')}</option>
          </select>
        </div>

        <div>
          <label className="label">{t('landTitle.abstractNumber')}</label>
          <input {...register('abstractNumber')} className="input-field" />
        </div>

        <div>
          <label className="label">{t('landTitle.deedReference')}</label>
          <input {...register('deedReference')} className="input-field" />
        </div>

        <div>
          <label className="label">{t('landTitle.registrationOffice')}</label>
          <input {...register('registrationOffice')} className="input-field" />
        </div>

        <div>
          <label className="label">{t('landTitle.folioReference')}</label>
          <input {...register('folioReference')} className="input-field" />
        </div>

        <div>
          <label className="label">{t('landTitle.notes')}</label>
          <textarea {...register('notes')} rows={3} className="input-field" />
        </div>

        <div className="flex gap-3 justify-end pt-2">
          <button type="button" onClick={() => navigate(-1)} className="btn-secondary">{t('common.cancel')}</button>
          <button type="submit" disabled={isSubmitting} className="btn-primary">
            {isSubmitting ? t('common.loading') : t('landTitle.transfer')}
          </button>
        </div>
      </form>
    </div>
  );
}
