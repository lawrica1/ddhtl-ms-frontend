import { useState, useEffect } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { useForm, useFieldArray } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import api from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';

export default function LandTitleFormPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const isEdit = Boolean(id);
  const htrData = location.state?.htrData;
  const imageUrl = location.state?.imageUrl;
  const imageUrls = location.state?.imageUrls || [];
  const confidences = location.state?.confidences || {};
  const overallConfidence = location.state?.overallConfidence;

  // Track which uncertain fields have been reviewed/addressed
  const [addressedFields, setAddressedFields] = useState({});
  // Image carousel state for multi-page documents
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const allImages = imageUrls.length > 0 ? imageUrls : (imageUrl ? [imageUrl] : []);
  const hasMultipleImages = allImages.length > 1;

  // A field is uncertain if HTR confidence < 0.7
  const isUncertain = (field) => {
    if (!htrData || !confidences[field]) return false;
    return confidences[field] < 0.7;
  };

  // Returns amber styling for uncertain, unaddressed fields
  const fieldClass = (field) => {
    if (isUncertain(field) && !addressedFields[field]) {
      return 'border-amber-400 bg-amber-50 ring-1 ring-amber-200';
    }
    return '';
  };

  // Mark field as addressed only when user provides a meaningful (non-empty) value
  const markAddressed = (field, value) => {
    if (isUncertain(field)) {
      const hasValue = value !== undefined ? String(value).trim().length > 0 : true;
      setAddressedFields((prev) => {
        if (hasValue) return { ...prev, [field]: true };
        // Un-mark if the field is cleared back to empty
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  // Check if all uncertain fields have been addressed
  const hasUnaddressedFields = htrData && Object.keys(confidences).some(
    (field) => confidences[field] < 0.7 && !addressedFields[field]
  );

  const { register, handleSubmit, reset, setValue, watch, control, formState: { errors, isSubmitting } } = useForm({
    defaultValues: {
      landType: 'communal',
      acquisitionMode: 'direct_application',
      currentStatus: 'active',
      landUseClassification: 'residential',
      boundaryCoordinates: [],
    },
  });

  const { fields: coordFields, append: appendCoord, remove: removeCoord } = useFieldArray({
    control,
    name: 'boundaryCoordinates',
  });

  const [loading, setLoading] = useState(isEdit);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [motherTitleNumber, setMotherTitleNumber] = useState('');
  const [motherTitleLabel, setMotherTitleLabel] = useState('');
  const [motherTitleLooking, setMotherTitleLooking] = useState(false);

  const acquisitionMode = watch('acquisitionMode');
  const needsMotherTitle = ['total_alienation', 'partial_alienation'].includes(acquisitionMode);

  const lookupMotherTitle = async (titleNumber) => {
    if (!titleNumber?.trim()) {
      setValue('parentCertificateId', '');
      setMotherTitleLabel('');
      return;
    }
    setMotherTitleLooking(true);
    try {
      const { data } = await api.get(`/land-titles?titleNumber=${encodeURIComponent(titleNumber.trim())}&limit=1`);
      const found = data.data?.[0];
      if (found) {
        setValue('parentCertificateId', found._id);
        setMotherTitleLabel(`✓ ${found.ownerName} — ${found.arrondissement}`);
      } else {
        setValue('parentCertificateId', '');
        setMotherTitleLabel('✗ Title not found');
      }
    } catch {
      setValue('parentCertificateId', '');
      setMotherTitleLabel('✗ Lookup failed');
    } finally {
      setMotherTitleLooking(false);
    }
  };

  useEffect(() => {
    if (isEdit) {
      api.get(`/land-titles/${id}`)
        .then(({ data }) => {
          reset({
            ...data,
            registrationDate: data.registrationDate ? data.registrationDate.slice(0, 10) : '',
            dateEstablished: data.dateEstablished ? data.dateEstablished.slice(0, 10) : '',
            dateDelivered: data.dateDelivered ? data.dateDelivered.slice(0, 10) : '',
            ownerBirthDate: data.ownerBirthDate ? data.ownerBirthDate.slice(0, 10) : '',
            cancellationDate: data.cancellationDate ? data.cancellationDate.slice(0, 10) : '',
            boundaryCoordinates: data.boundaryCoordinates || [],
          });
          if (data.parentCertificateId) {
            api.get(`/land-titles/${data.parentCertificateId}`)
              .then(({ data: parent }) => {
                setMotherTitleNumber(parent.titleNumber || '');
                setMotherTitleLabel(`✓ ${parent.ownerName} — ${parent.arrondissement}`);
              })
              .catch(() => {});
          }
        })
        .catch(() => toast.error(t('landTitle.notFound')))
        .finally(() => setLoading(false));
    } else if (htrData) {
      reset({
        titleNumber: htrData.titleNumber || '',
        parcelNumber: htrData.parcelNumber || htrData.plotNumber || htrData.referenceFileNumber || '',
        folioNumber: htrData.folioNumber || '',
        division: htrData.division || '',
        landType: htrData.landType || 'communal',
        ownerName: htrData.ownerName || '',
        ownerNIN: htrData.ownerNIN || '',
        ownerBirthDate: htrData.ownerBirthDate || '',
        ownerNationality: htrData.ownerNationality || '',
        alternateId: htrData.alternateId || '',
        surfaceArea: htrData.surfaceArea || '',
        locationDescription: htrData.locationDescription || htrData.natureOfProperty || '',
        boundaryDescription: htrData.boundaryDescription || '',
        arrondissement: htrData.arrondissement || htrData.place || htrData.registryCity || '',
        region: htrData.region || '',
        gpsLat: htrData.gpsLat || '',
        gpsLng: htrData.gpsLng || '',
        landUseClassification: htrData.landUseClassification || 'residential',
        registrationDate: htrData.registrationDate || htrData.depositDate || htrData.applicationDate || '',
        dateEstablished: htrData.dateEstablished || '',
        dateDelivered: htrData.dateDelivered || '',
        acquisitionMode: htrData.acquisitionMode || 'direct_application',
        ministerialDecreeReference: htrData.ministerialDecreeReference || '',
        technicalFileReference: htrData.technicalFileReference || htrData.surveyPlanNumber || htrData.referenceFileNumber || '',
        stampDutyReference: htrData.stampDutyReference || '',
        imageUrl: imageUrl || '',
        htrValidated: true,
        boundaryCoordinates: [],
      });
    }
  }, [id, isEdit, htrData, imageUrl, reset, t]);

  const handleUseGPS = () => {
    if (!navigator.geolocation) return toast.error('Geolocation not supported.');
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setValue('gpsLat', pos.coords.latitude.toFixed(6));
        setValue('gpsLng', pos.coords.longitude.toFixed(6));
        setGpsLoading(false);
        toast.success('GPS coordinates captured.');
      },
      () => { toast.error('Could not get GPS location.'); setGpsLoading(false); }
    );
  };

  const onSubmit = async (formData) => {
    try {
      formData.htrValidated = formData.htrValidated === true || formData.htrValidated === 'true';
      if (htrData) formData.rawHtrOutput = htrData;
      if (imageUrl) formData.imageUrl = imageUrl;
      formData.boundaryCoordinates = (formData.boundaryCoordinates || []).filter(
        (c) => c.fromBeacon || c.toBeacon || c.bearing != null
      );
      if (isEdit) {
        await api.put(`/land-titles/${id}`, formData);
      } else {
        await api.post('/land-titles', formData);
      }
      toast.success(t('landTitle.saveSuccess'));
      navigate('/land-titles');
    } catch (err) {
      const data = err.response?.data;
      const msg = data?.message;
      if (msg?.includes('exists')) toast.error(t('common.duplicateError'));
      else if (msg?.includes('July 4, 1974')) toast.error(t('landTitle.directApplicationIneligible'));
      else if (data?.errors?.[0]?.msg) toast.error(data.errors[0].msg);
      else toast.error(msg || t('common.serverError'));
    }
  };

  const F = ({ label, id: fid, required, type = 'text', placeholder }) => (
    <div>
      <label htmlFor={fid} className="label">
        {label} {required && <span className="text-red-500">*</span>}
        {isUncertain(fid) && !addressedFields[fid] && <span className="text-amber-500 text-xs ml-1">(low confidence)</span>}
      </label>
      <input
        id={fid}
        type={type}
        placeholder={placeholder}
        {...register(fid, required ? { required: true } : {})}
        onChange={(e) => { register(fid).onChange(e); markAddressed(fid, e.target.value); }}
        className={`input-field ${errors[fid] ? 'input-error' : ''} ${fieldClass(fid)}`}
      />
      {errors[fid] && <p className="error-text">{t('common.required')}</p>}
    </div>
  );

  const SectionHeader = ({ children }) => (
    <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide pb-2 border-b border-gray-100">{children}</h3>
  );

  if (loading) return <div className="flex items-center justify-center h-64"><LoadingSpinner /></div>;

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        {isEdit && (
          <button
            type="button"
            onClick={() => navigate(`/land-titles/${id}`)}
            className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-[#005730] transition-colors font-medium mb-2"
          >
            ← Back to Land Title
          </button>
        )}
        <h2 className="text-2xl font-bold text-gray-900">{isEdit ? t('landTitle.edit') : t('landTitle.new')}</h2>
      </div>

      {htrData && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-800">
          ℹ️ {t('birthCert.htrPrefilled')}
        </div>
      )}

      <div className={allImages.length > 0 ? 'grid grid-cols-1 lg:grid-cols-2 gap-6' : ''}>
        {allImages.length > 0 && (
          <div className="card self-start sticky top-4">
            <p className="text-xs font-medium text-gray-500 uppercase mb-2">{t('htr.originalImage')}</p>
            <img src={allImages[currentImageIndex]} alt={`Document page ${currentImageIndex + 1}`} className="w-full rounded-lg border border-gray-200" style={{ maxHeight: '600px', objectFit: 'contain' }} />
            {hasMultipleImages && (
              <div className="flex items-center justify-between mt-3">
                <button
                  type="button"
                  onClick={() => setCurrentImageIndex((i) => Math.max(0, i - 1))}
                  disabled={currentImageIndex === 0}
                  className="btn-secondary text-xs px-2 py-1 disabled:opacity-40"
                >
                  ← Prev
                </button>
                <span className="text-xs text-gray-600 font-medium">
                  Page {currentImageIndex + 1} of {allImages.length}
                </span>
                <button
                  type="button"
                  onClick={() => setCurrentImageIndex((i) => Math.min(allImages.length - 1, i + 1))}
                  disabled={currentImageIndex === allImages.length - 1}
                  className="btn-secondary text-xs px-2 py-1 disabled:opacity-40"
                >
                  Next →
                </button>
              </div>
            )}
            {hasMultipleImages && (
              <div className="flex gap-1.5 mt-2 overflow-x-auto pb-1">
                {allImages.map((url, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setCurrentImageIndex(idx)}
                    className={`flex-shrink-0 w-12 h-12 rounded border-2 overflow-hidden ${
                      idx === currentImageIndex ? 'border-[#005730] ring-1 ring-[#005730]' : 'border-gray-200 hover:border-gray-400'
                    }`}
                  >
                    <img src={url} alt={`Page ${idx + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <input type="hidden" {...register('imageUrl')} />
          <input type="hidden" {...register('htrValidated')} />
          <input type="hidden" {...register('parentCertificateId')} />

          {/* ── Owner Information (Doc 1) ─────────────────────────────── */}
          <div className="card space-y-4">
            <SectionHeader>Owner Information</SectionHeader>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <F label={t('landTitle.ownerName')} id="ownerName" required />
              </div>
              <F label={t('landTitle.fatherName')} id="fatherName" />
              <F label={t('landTitle.motherName')} id="motherName" />
              <F label={t('landTitle.ownerNationality')} id="ownerNationality" />
              <F label={t('landTitle.ownerBirthDate')} id="ownerBirthDate" type="date" />
              <F label={t('landTitle.birthPlace')} id="birthPlace" />
              <F label={t('landTitle.ownerNIN')} id="ownerNIN" required />
              <div className="sm:col-span-2">
                <label htmlFor="alternateId" className="label">{t('landTitle.alternateId')}</label>
                <input id="alternateId" type="text" {...register('alternateId')} className="input-field"
                  placeholder="Passport No. / Voter Card No. / Driver's Licence No." />
                <p className="text-xs text-gray-400 mt-1">NIN is rarely on the physical document — record an alternate ID instead</p>
              </div>
            </div>
          </div>

          {/* ── Demande de Titre Foncier — Additional Details (Doc 1) ── */}
          <div className="card space-y-4">
            <SectionHeader>Application Details — Demande de Titre Foncier (Doc 1)</SectionHeader>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <F label={t('landTitle.occupation')} id="occupation" />
              <F label={t('landTitle.domicile')} id="domicile" />
              <div className="sm:col-span-2">
                <F label={t('landTitle.ownerAddress')} id="ownerAddress" />
              </div>
              <div>
                <label htmlFor="maritalStatus" className="label">{t('landTitle.maritalStatus')}</label>
                <select id="maritalStatus" {...register('maritalStatus')} className="input-field">
                  <option value="">—</option>
                  <option value="married">{t('landTitle.maritalStatusOptions.married')}</option>
                  <option value="single">{t('landTitle.maritalStatusOptions.single')}</option>
                  <option value="polygamous">{t('landTitle.maritalStatusOptions.polygamous')}</option>
                  <option value="monogamous">{t('landTitle.maritalStatusOptions.monogamous')}</option>
                </select>
              </div>
              <F label={t('landTitle.matrimonialSystem')} id="matrimonialSystem" placeholder="e.g. Community of property / Separate estates" />
              <div className="sm:col-span-2">
                <label htmlFor="existingDevelopments" className="label">{t('landTitle.existingDevelopments')}</label>
                <textarea id="existingDevelopments" {...register('existingDevelopments')} rows={2}
                  className="input-field"
                  placeholder="e.g. house, plantation of coffee, cacao, rubber etc." />
              </div>
              <F label={t('landTitle.investmentValueExisting')} id="investmentValueExisting" type="number" />
              <F label={t('landTitle.investmentValueProposed')} id="investmentValueProposed" type="number" />
              <div>
                <label htmlFor="otherPersonsOnLand" className="label">{t('landTitle.otherPersonsOnLand')}</label>
                <select id="otherPersonsOnLand" {...register('otherPersonsOnLand')} className="input-field">
                  <option value="">—</option>
                  <option value="YES">YES</option>
                  <option value="NO">NO</option>
                </select>
              </div>
              <div>
                <label htmlFor="equalRights" className="label">{t('landTitle.equalRights')}</label>
                <select id="equalRights" {...register('equalRights')} className="input-field">
                  <option value="">—</option>
                  <option value="YES">YES</option>
                  <option value="NO">NO</option>
                </select>
              </div>
            </div>
          </div>

          {/* ── Title & Registration ──────────────────────────────────── */}
          <div className="card space-y-4">
            <SectionHeader>Title &amp; Registration</SectionHeader>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <F label={t('landTitle.titleNumber')} id="titleNumber" required />
              <F label={t('landTitle.parcelNumber')} id="parcelNumber" />
              <F label={t('landTitle.folioNumber')} id="folioNumber" />
              <F label={t('landTitle.division')} id="division" />
              <div>
                <label htmlFor="landType" className="label">{t('landTitle.landType')} <span className="text-red-500">*</span></label>
                <select id="landType" {...register('landType', { required: true })} className="input-field">
                  <option value="state">{t('landTitle.landTypeOptions.state')}</option>
                  <option value="national">{t('landTitle.landTypeOptions.national')}</option>
                  <option value="communal">{t('landTitle.landTypeOptions.communal')}</option>
                </select>
              </div>
              <F label={t('landTitle.registrationDate')} id="registrationDate" required type="date" />
              <F label={t('landTitle.dateEstablished')} id="dateEstablished" type="date" />
              <F label={t('landTitle.dateDelivered')} id="dateDelivered" type="date" />
            </div>
          </div>

          {/* ── Acquisition Process ───────────────────────────────────── */}
          <div className="card space-y-4">
            <SectionHeader>{t('landTitle.acquisitionProcess')}</SectionHeader>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="acquisitionMode" className="label">{t('landTitle.acquisitionMode')}</label>
                <select id="acquisitionMode" {...register('acquisitionMode')} className="input-field">
                  <option value="direct_application">{t('landTitle.acquisitionModeOptions.direct_application')}</option>
                  <option value="total_alienation">{t('landTitle.acquisitionModeOptions.total_alienation')}</option>
                  <option value="partial_alienation">{t('landTitle.acquisitionModeOptions.partial_alienation')}</option>
                </select>
              </div>
              <F label={t('landTitle.ministerialDecreeReference')} id="ministerialDecreeReference" />
              <F label={t('landTitle.technicalFileReference')} id="technicalFileReference" />
              <F label={t('landTitle.stampDutyReference')} id="stampDutyReference" />

              {/* Mother title lookup — required for alienation modes (Doc 7) */}
              {needsMotherTitle && (
                <div className="sm:col-span-2 space-y-1">
                  <label className="label">
                    {t('landTitle.motherTitle')}
                    {acquisitionMode === 'total_alienation' && <span className="text-red-500 ml-1">*</span>}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={motherTitleNumber}
                      onChange={(e) => setMotherTitleNumber(e.target.value)}
                      onBlur={() => lookupMotherTitle(motherTitleNumber)}
                      placeholder="Enter title number of the mother land title"
                      className="input-field flex-1"
                    />
                    <button
                      type="button"
                      onClick={() => lookupMotherTitle(motherTitleNumber)}
                      disabled={motherTitleLooking}
                      className="btn-secondary text-sm px-4"
                    >
                      {motherTitleLooking ? '...' : 'Lookup'}
                    </button>
                  </div>
                  {motherTitleLabel && (
                    <p className={`text-xs mt-0.5 ${motherTitleLabel.startsWith('✓') ? 'text-green-600' : 'text-red-500'}`}>
                      {motherTitleLabel}
                    </p>
                  )}
                </div>
              )}
              {needsMotherTitle && (
                <F label={t('landTitle.areaToPartition')} id="areaToPartition" type="number" />
              )}
            </div>
          </div>

          {/* ── Parcel Details ────────────────────────────────────────── */}
          <div className="card space-y-4">
            <SectionHeader>Parcel Details</SectionHeader>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <F label={t('landTitle.surfaceArea')} id="surfaceArea" required type="number" />
              <div>
                <label htmlFor="landUseClassification" className="label">{t('landTitle.landUse')} <span className="text-red-500">*</span></label>
                <select id="landUseClassification" {...register('landUseClassification', { required: true })} className="input-field">
                  <option value="residential">{t('landTitle.landUseOptions.residential')}</option>
                  <option value="commercial">{t('landTitle.landUseOptions.commercial')}</option>
                  <option value="agricultural">{t('landTitle.landUseOptions.agricultural')}</option>
                  <option value="mixed">{t('landTitle.landUseOptions.mixed')}</option>
                </select>
              </div>
              <F label={t('landTitle.arrondissement')} id="arrondissement" required />
              <F label={t('landTitle.region')} id="region" required />
              <div>
                <label htmlFor="currentStatus" className="label">{t('landTitle.currentStatus')}</label>
                <select id="currentStatus" {...register('currentStatus')} className="input-field">
                  <option value="pending_application">{t('landTitle.statusOptions.pending_application')}</option>
                  <option value="active">{t('landTitle.statusOptions.active')}</option>
                  <option value="surveyed">{t('landTitle.statusOptions.surveyed')}</option>
                  <option value="disputed">{t('landTitle.statusOptions.disputed')}</option>
                  <option value="under_investigation">{t('landTitle.statusOptions.under_investigation')}</option>
                  <option value="frozen">{t('landTitle.statusOptions.frozen')}</option>
                  <option value="cancelled">{t('landTitle.statusOptions.cancelled')}</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="locationDescription" className="label">{t('landTitle.locationDescription')} <span className="text-red-500">*</span></label>
              <textarea id="locationDescription" {...register('locationDescription', { required: true })} rows={3}
                className={`input-field ${errors.locationDescription ? 'input-error' : ''}`} />
              {errors.locationDescription && <p className="error-text">{t('common.required')}</p>}
            </div>

            {/* Boundary description (Doc 1 — N/E/S/W limits) */}
            <div>
              <label htmlFor="boundaryDescription" className="label">{t('landTitle.boundaryDescription')}</label>
              <textarea id="boundaryDescription" {...register('boundaryDescription')} rows={3}
                className="input-field"
                placeholder="North: bounded by road / East: bounded by parcel 123 / South: ... / West: ..." />
            </div>

            {/* Layout plan URL (Doc 8) */}
            <div>
              <label htmlFor="layoutPlanUrl" className="label">{t('landTitle.layoutPlanUrl')}</label>
              <input id="layoutPlanUrl" type="url" {...register('layoutPlanUrl')} className="input-field"
                placeholder="https://res.cloudinary.com/..." />
              <p className="text-xs text-gray-400 mt-1">Upload the site plan / layout drawing via HTR Upload, then paste the URL here</p>
            </div>
          </div>

          {/* ── GPS Coordinates ───────────────────────────────────────── */}
          <div className="card space-y-4">
            <SectionHeader>GPS Coordinates</SectionHeader>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
              <F label={t('landTitle.gpsLat')} id="gpsLat" type="number" />
              <F label={t('landTitle.gpsLng')} id="gpsLng" type="number" />
              <button type="button" onClick={handleUseGPS} disabled={gpsLoading} className="btn-secondary text-sm h-[38px]">
                {gpsLoading ? '...' : `📍 ${t('landTitle.useGPS')}`}
              </button>
            </div>
          </div>

          {/* ── Boundary Coordinate Table (Doc 4) ─────────────────────── */}
          <div className="card space-y-4">
            <div className="flex items-center justify-between">
              <SectionHeader>{t('landTitle.boundaryCoords')}</SectionHeader>
              <button
                type="button"
                onClick={() => appendCoord({ fromBeacon: '', bearing: '', distance: '', toBeacon: '', x: '', y: '', remarks: '' })}
                className="btn-secondary text-xs px-3 py-1.5"
              >
                + {t('landTitle.addCoordRow')}
              </button>
            </div>
            {coordFields.length === 0 ? (
              <p className="text-sm text-gray-400 italic">No boundary coordinates entered. These come from the Procès-Verbal de Bornage (Doc 3). Click "+ Add Row" to enter them manually.</p>
            ) : (
              <div className="overflow-x-auto -mx-2">
                <table className="w-full text-xs min-w-[700px]">
                  <thead className="bg-gray-50">
                    <tr>
                      {['From Beacon', 'Bearing (°)', 'Distance (m)', 'To Beacon', 'X', 'Y', 'Remarks', ''].map((h) => (
                        <th key={h} className="px-2 py-2 text-left font-medium text-gray-600 whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {coordFields.map((field, index) => (
                      <tr key={field.id}>
                        <td className="px-1 py-1"><input {...register(`boundaryCoordinates.${index}.fromBeacon`)} className="input-field text-xs py-1 px-2 w-24" /></td>
                        <td className="px-1 py-1"><input type="number" step="0.01" {...register(`boundaryCoordinates.${index}.bearing`)} className="input-field text-xs py-1 px-2 w-20" /></td>
                        <td className="px-1 py-1"><input type="number" step="0.01" {...register(`boundaryCoordinates.${index}.distance`)} className="input-field text-xs py-1 px-2 w-20" /></td>
                        <td className="px-1 py-1"><input {...register(`boundaryCoordinates.${index}.toBeacon`)} className="input-field text-xs py-1 px-2 w-24" /></td>
                        <td className="px-1 py-1"><input type="number" step="0.001" {...register(`boundaryCoordinates.${index}.x`)} className="input-field text-xs py-1 px-2 w-24" /></td>
                        <td className="px-1 py-1"><input type="number" step="0.001" {...register(`boundaryCoordinates.${index}.y`)} className="input-field text-xs py-1 px-2 w-24" /></td>
                        <td className="px-1 py-1"><input {...register(`boundaryCoordinates.${index}.remarks`)} className="input-field text-xs py-1 px-2 w-28" /></td>
                        <td className="px-1 py-1">
                          <button type="button" onClick={() => removeCoord(index)} className="text-red-400 hover:text-red-600 px-2 py-1">✕</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="flex gap-3 pt-2 justify-end items-center">
            {hasUnaddressedFields && (
              <span className="text-xs text-amber-600 font-medium">⚠ Review amber-highlighted fields before saving</span>
            )}
            <button type="button" onClick={() => navigate(-1)} className="btn-secondary">{t('common.cancel')}</button>
            <button type="submit" disabled={isSubmitting || hasUnaddressedFields} className="btn-primary">
              {isSubmitting ? t('common.loading') : t('common.save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
