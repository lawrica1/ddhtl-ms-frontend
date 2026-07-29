import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { useAuth } from '../../hooks/useAuth';
import { useLanguage } from '../../context/LanguageContext';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ConfirmModal from '../../components/common/ConfirmModal';

// Embedded audit log for this specific record
function RecordAuditLog({ recordId }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!recordId) return;
    api.get('/audit-logs', { params: { documentType: 'land_title', limit: 200 } })
      .then(({ data }) => {
        // Filter to only this record's entries
        const filtered = (data.data || []).filter((l) => l.documentId === recordId);
        setLogs(filtered);
      })
      .catch(() => setLogs([]))
      .finally(() => setLoading(false));
  }, [recordId]);

  if (loading) return null;
  if (logs.length === 0) return null;

  return (
    <div className="card">
      <h3 className="text-sm font-semibold text-gray-700 mb-3">Audit Trail for This Record</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="text-left px-3 py-2 font-medium text-gray-600">Date</th>
              <th className="text-left px-3 py-2 font-medium text-gray-600">User</th>
              <th className="text-left px-3 py-2 font-medium text-gray-600">Action</th>
              <th className="text-left px-3 py-2 font-medium text-gray-600">Description</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {logs.map((log) => (
              <tr key={log._id} className="hover:bg-gray-50">
                <td className="px-3 py-2 whitespace-nowrap font-mono text-gray-500">
                  {log.timestamp ? format(new Date(log.timestamp), 'dd/MM/yyyy HH:mm') : '—'}
                </td>
                <td className="px-3 py-2">{log.userId?.fullName || log.userId?.username || '—'}</td>
                <td className="px-3 py-2">
                  <span className="badge badge-gray">{log.action}</span>
                </td>
                <td className="px-3 py-2 text-gray-600 max-w-[300px] truncate">{log.description || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const InfoRow = ({ label, value }) => (
  <div className="flex flex-col sm:flex-row sm:items-start gap-1 py-2 border-b border-gray-100 last:border-0">
    <dt className="text-xs font-semibold text-gray-500 uppercase w-48 flex-shrink-0">{label}</dt>
    <dd className="text-sm text-gray-900 break-words">{value ?? '—'}</dd>
  </div>
);

const fmt = (d) => d ? format(new Date(d), 'dd/MM/yyyy') : '—';

const statusColors = {
  active: 'bg-green-100 text-green-700',
  disputed: 'bg-yellow-100 text-yellow-700',
  frozen: 'bg-red-100 text-red-700',
  cancelled: 'bg-red-100 text-red-700',
  rejected: 'bg-red-100 text-red-700',
  pending_application: 'bg-blue-100 text-blue-700',
  surveyed: 'bg-teal-100 text-teal-700',
  under_investigation: 'bg-orange-100 text-orange-700',
};

export default function LandTitleDetailPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { lang } = useLanguage();
  const [record, setRecord] = useState(null);
  const [history, setHistory] = useState([]);
  const [motherTitle, setMotherTitle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [appPdfLoading, setAppPdfLoading] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const [showReject, setShowReject] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectLoading, setRejectLoading] = useState(false);

  // Survey report modal state
  const [showSurveyModal, setShowSurveyModal] = useState(false);
  const [surveyForm, setSurveyForm] = useState({
    surveyorName: '',
    surveyDate: '',
    partiesPresent: 'were present',
    complaintStatus: 'none',
    complaintNotes: '',
    boundaryDescription: '',
    lang: 'en',
  });
  const [surveyLoading, setSurveyLoading] = useState(false);

  useEffect(() => {
    Promise.all([
      api.get(`/land-titles/${id}`),
      api.get(`/land-titles/${id}/history`),
    ])
      .then(([recRes, histRes]) => {
        const rec = recRes.data;
        setRecord(rec);
        setHistory(histRes.data);
        setSurveyForm((f) => ({ ...f, boundaryDescription: rec.boundaryDescription || '', lang }));
        try {
          const recent = JSON.parse(localStorage.getItem('ddhtlms_recent') || '[]');
          const updated = [
            { type: 'land_title', id: rec._id, label: `${rec.titleNumber} — ${rec.ownerName}` },
            ...recent.filter((r) => !(r.type === 'land_title' && r.id === rec._id)),
          ].slice(0, 5);
          localStorage.setItem('ddhtlms_recent', JSON.stringify(updated));
        } catch {}
        // Fetch mother title if linked
        if (rec.parentCertificateId) {
          api.get(`/land-titles/${rec.parentCertificateId}`)
            .then(({ data }) => setMotherTitle(data))
            .catch(() => {});
        }
      })
      .catch(() => toast.error(t('landTitle.notFound')))
      .finally(() => setLoading(false));
  }, [id, t, lang]);

  const handleDownloadPDF = async () => {
    setPdfLoading(true);
    try {
      const { data } = await api.get(`/land-titles/${id}/pdf?lang=${lang}`);
      window.open(data.pdfUrl, '_blank');
    } catch {
      toast.error(t('common.serverError'));
    } finally {
      setPdfLoading(false);
    }
  };

  const handleDownloadApplicationForm = async () => {
    setAppPdfLoading(true);
    try {
      const { data } = await api.get(`/land-titles/${id}/application-pdf?lang=${lang}`);
      window.open(data.pdfUrl, '_blank');
    } catch {
      toast.error(t('common.serverError'));
    } finally {
      setAppPdfLoading(false);
    }
  };

  const handleDelete = async () => {
    try {
      await api.delete(`/land-titles/${id}`, { data: { confirmTitle: record.titleNumber } });
      toast.success(t('landTitle.deleteSuccess'));
      navigate('/land-titles');
    } catch {
      toast.error(t('common.serverError'));
    }
  };

  const handleReject = async () => {
    if (!rejectReason.trim()) return toast.error('Please provide a rejection reason.');
    setRejectLoading(true);
    try {
      const { data } = await api.post(`/land-titles/${id}/reject`, { reason: rejectReason.trim() });
      toast.success('Record rejected successfully.');
      setRecord(data.record);
      setShowReject(false);
      setRejectReason('');
    } catch (err) {
      toast.error(err.response?.data?.message || t('common.serverError'));
    } finally {
      setRejectLoading(false);
    }
  };

  const handleGenerateSurveyReport = async () => {
    setSurveyLoading(true);
    try {
      const { data } = await api.post(`/land-titles/${id}/survey-report`, {
        ...surveyForm,
        boundaryCoordinates: record.boundaryCoordinates || [],
      });
      toast.success(t('landTitle.reportGenerated'));
      window.open(data.pdfUrl, '_blank');
      setShowSurveyModal(false);
      // Refresh record to pick up status change
      const { data: updated } = await api.get(`/land-titles/${id}`);
      setRecord(updated);
    } catch (err) {
      toast.error(err.response?.data?.message || t('common.serverError'));
    } finally {
      setSurveyLoading(false);
    }
  };

  if (!record && !loading) return null;

  const canEdit = ['admin', 'verifier'].includes(user?.role);
  const canDelete = user?.role === 'admin';
  const canSurvey = ['admin', 'verifier'].includes(user?.role);
  const transferTypeLabel = (type) => t(`landTitle.transferTypes.${type}`, type);

  return (
    <div className="h-full flex flex-col overflow-hidden -m-4 md:-m-6">
      {/* Fixed header */}
      <div className="flex-shrink-0 bg-white border-b border-gray-200">
        <div className="px-6 pt-3 pb-0">
          <button onClick={() => navigate('/land-titles')}
            className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-[#005730] transition-colors font-medium">
            ← Back to Land Title Records
          </button>
        </div>
        <div className="px-6 py-4 flex items-start justify-between gap-4 flex-wrap">
          <div>
            {loading ? (
              <div className="space-y-2">
                <div className="h-7 w-48 bg-gray-200 rounded animate-pulse" />
                <div className="h-4 w-32 bg-gray-100 rounded animate-pulse" />
              </div>
            ) : (
              <>
                <h2 className="text-2xl font-bold text-gray-900">{record.ownerName}</h2>
                <p className="text-sm text-gray-500 mt-0.5">
                  Title {record.titleNumber}{record.parcelNumber ? ` · Parcel ${record.parcelNumber}` : ''}
                </p>
                <div className="flex gap-2 flex-wrap mt-2">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColors[record.currentStatus] || 'bg-gray-100 text-gray-600'}`}>
                    {t(`landTitle.statusOptions.${record.currentStatus}`, record.currentStatus)}
                  </span>
                  {record.htrValidated && <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-green-100 text-green-700">✅ HTR Validated</span>}
                </div>
              </>
            )}
          </div>
          <div className="flex flex-wrap gap-2 flex-shrink-0">
            <button onClick={handleDownloadPDF} disabled={pdfLoading || loading} className="btn-secondary text-sm">
              {pdfLoading ? '...' : `⬇ ${t('landTitle.downloadPDF')}`}
            </button>
            <button onClick={handleDownloadApplicationForm} disabled={appPdfLoading || loading} className="btn-secondary text-sm">
              {appPdfLoading ? '...' : `📋 ${t('landTitle.downloadApplicationForm')}`}
            </button>
            {canEdit && !loading && (
              <>
                <Link to={`/land-titles/${id}/template`} className="btn-secondary text-sm">📄 {t('landTitle.certTemplate')}</Link>
                <Link to={`/land-titles/${id}/certificate`} className="btn-secondary text-sm">🏅 {t('certOwnership.title', 'Certificate of Ownership')}</Link>
                {canSurvey && (
                  <Link to={`/land-titles/${id}/survey-report`} className="btn-secondary text-sm">
                    📐 {t('landTitle.generateSurveyReport')}
                  </Link>
                )}
                <Link to={`/survey-tasks?titleId=${id}`} className="btn-secondary text-sm">📋 Survey Tasks</Link>
                <Link to={`/land-titles/${id}/transfer`} className="btn-secondary text-sm">🔄 {t('landTitle.transfer')}</Link>
                <Link to={`/land-titles/${id}/edit`} className="btn-primary text-sm">✏️ {t('common.edit')}</Link>
              </>
            )}
            {canEdit && !loading && (
              <button
                onClick={async () => {
                  try {
                    await api.put(`/land-titles/${id}`, { currentStatus: 'cancelled' });
                    toast.success('Title marked as void/cancelled.');
                    const { data: updated } = await api.get(`/land-titles/${id}`);
                    setRecord(updated);
                  } catch { toast.error(t('common.serverError')); }
                }}
                className="btn-secondary text-sm border-orange-300 text-orange-600 hover:bg-orange-50"
                title="Mark as void — record is retained but flagged as cancelled (preferred action)"
              >
                🚫 Mark as Void
              </button>
            )}
            {canEdit && !loading && record?.imageUrl && !record?.htrValidated && String(record?.createdBy) !== String(user?._id) && (
              <button
                onClick={() => setShowReject(true)}
                className="btn-secondary text-sm border-red-300 text-red-600 hover:bg-red-50"
                title="Reject this HTR record — provide a reason for the field agent"
              >
                ✗ Reject
              </button>
            )}
            {canDelete && !loading && (
              <button onClick={() => setShowDelete(true)} className="btn-danger text-sm"
                title="Permanent deletion — use only for administrative cleanup; prefer Mark as Void">
                🗑 Permanent Delete
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[0, 1].map((i) => (
              <div key={i} className="card space-y-3">
                {Array.from({ length: 6 }).map((_, j) => (
                  <div key={j} className="flex gap-4">
                    <div className="h-4 w-32 bg-gray-100 rounded animate-pulse flex-shrink-0" />
                    <div className="h-4 flex-1 bg-gray-200 rounded animate-pulse" />
                  </div>
                ))}
              </div>
            ))}
          </div>
        ) : (
          <>
            {/* Survey report link if available */}
            {record.pdfUrl && record.currentStatus === 'surveyed' && (
              <div className="bg-teal-50 border border-teal-200 rounded-lg p-3 flex items-center gap-3 text-sm">
                <span className="text-teal-600">📐</span>
                <span className="text-teal-800 font-medium">Procès-Verbal de Bornage generated</span>
                <a href={record.pdfUrl} target="_blank" rel="noopener noreferrer" className="ml-auto text-teal-600 hover:underline font-medium text-xs">
                  {t('landTitle.viewSurveyReport')} →
                </a>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Title info */}
              <div className="card">
                <h3 className="text-xs font-semibold text-gray-500 uppercase mb-3">Title Info</h3>
                <dl>
                  <InfoRow label={t('landTitle.titleNumber')} value={record.titleNumber} />
                  <InfoRow label={t('landTitle.parcelNumber')} value={record.parcelNumber} />
                  <InfoRow label={t('landTitle.folioNumber')} value={record.folioNumber} />
                  <InfoRow label={t('landTitle.division')} value={record.division} />
                  <InfoRow label={t('landTitle.landType')} value={record.landType ? t(`landTitle.landTypeOptions.${record.landType}`) : null} />
                  <InfoRow label={t('landTitle.registrationDate')} value={fmt(record.registrationDate)} />
                  <InfoRow label={t('landTitle.dateEstablished')} value={fmt(record.dateEstablished)} />
                  <InfoRow label={t('landTitle.dateDelivered')} value={fmt(record.dateDelivered)} />
                </dl>
              </div>

              {/* Owner info */}
              <div className="card">
                <h3 className="text-xs font-semibold text-gray-500 uppercase mb-3">Owner Information — Demande de Titre Foncier (Doc 1)</h3>
                <dl>
                  <InfoRow label={t('landTitle.ownerName')} value={record.ownerName} />
                  {record.fatherName && <InfoRow label={t('landTitle.fatherName')} value={record.fatherName} />}
                  {record.motherName && <InfoRow label={t('landTitle.motherName')} value={record.motherName} />}
                  <InfoRow label={t('landTitle.ownerNationality')} value={record.ownerNationality} />
                  <InfoRow label={t('landTitle.ownerBirthDate')} value={fmt(record.ownerBirthDate)} />
                  {record.birthPlace && <InfoRow label={t('landTitle.birthPlace')} value={record.birthPlace} />}
                  <InfoRow label={t('landTitle.ownerNIN')} value={record.ownerNIN} />
                  <InfoRow label={t('landTitle.alternateId')} value={record.alternateId} />
                  {record.occupation && <InfoRow label={t('landTitle.occupation')} value={record.occupation} />}
                  {record.domicile && <InfoRow label={t('landTitle.domicile')} value={record.domicile} />}
                  {record.ownerAddress && <InfoRow label={t('landTitle.ownerAddress')} value={record.ownerAddress} />}
                  {record.maritalStatus && <InfoRow label={t('landTitle.maritalStatus')} value={t(`landTitle.maritalStatusOptions.${record.maritalStatus}`, record.maritalStatus)} />}
                  {record.matrimonialSystem && <InfoRow label={t('landTitle.matrimonialSystem')} value={record.matrimonialSystem} />}
                  {record.existingDevelopments && <InfoRow label={t('landTitle.existingDevelopments')} value={record.existingDevelopments} />}
                  {record.otherPersonsOnLand && <InfoRow label={t('landTitle.otherPersonsOnLand')} value={record.otherPersonsOnLand} />}
                  {record.equalRights && <InfoRow label={t('landTitle.equalRights')} value={record.equalRights} />}
                  {record.jointOwners?.length > 0 && (
                    <InfoRow label={t('landTitle.jointOwners')} value={record.jointOwners.join(', ')} />
                  )}
                </dl>
              </div>

              {/* Parcel details */}
              <div className="card">
                <h3 className="text-xs font-semibold text-gray-500 uppercase mb-3">Parcel Details</h3>
                <dl>
                  <InfoRow label={t('landTitle.acquisitionMode')} value={record.acquisitionMode ? t(`landTitle.acquisitionModeOptions.${record.acquisitionMode}`) : null} />
                  <InfoRow label={t('landTitle.ministerialDecreeReference')} value={record.ministerialDecreeReference} />
                  <InfoRow label={t('landTitle.technicalFileReference')} value={record.technicalFileReference} />
                  <InfoRow label={t('landTitle.stampDutyReference')} value={record.stampDutyReference} />
                  <InfoRow label={t('landTitle.surfaceArea')} value={record.surfaceArea ? `${record.surfaceArea} m²` : null} />
                  {record.areaToPartition && (
                    <InfoRow label={t('landTitle.areaToPartition')} value={`${record.areaToPartition} m²`} />
                  )}
                  <InfoRow label={t('landTitle.landUse')} value={record.landUseClassification ? t(`landTitle.landUseOptions.${record.landUseClassification}`) : null} />
                  <InfoRow label={t('landTitle.arrondissement')} value={record.arrondissement} />
                  <InfoRow label={t('landTitle.region')} value={record.region} />
                  {(record.gpsLat || record.gpsLng) && (
                    <InfoRow label="GPS" value={`${record.gpsLat}, ${record.gpsLng}`} />
                  )}
                </dl>
              </div>

              {/* Boundary & references */}
              <div className="card">
                <h3 className="text-xs font-semibold text-gray-500 uppercase mb-3">Boundary &amp; References</h3>
                <dl>
                  <InfoRow label={t('landTitle.locationDescription')} value={record.locationDescription} />
                  <InfoRow label={t('landTitle.boundaryDescription')} value={record.boundaryDescription} />
                  {motherTitle && (
                    <div className="flex flex-col sm:flex-row sm:items-start gap-1 py-2 border-b border-gray-100">
                      <dt className="text-xs font-semibold text-gray-500 uppercase w-48 flex-shrink-0">{t('landTitle.motherTitle')}</dt>
                      <dd className="text-sm">
                        <Link to={`/land-titles/${record.parentCertificateId}`} className="text-[#005730] hover:underline font-medium">
                          {motherTitle.titleNumber} — {motherTitle.ownerName}
                        </Link>
                      </dd>
                    </div>
                  )}
                </dl>
              </div>
            </div>

            {/* Boundary coordinate table (Doc 4) */}
            {record.boundaryCoordinates?.length > 0 && (
              <div className="card">
                <h3 className="text-sm font-semibold text-gray-700 mb-3">Boundary Coordinate Table (Procès-Verbal)</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-gray-50">
                      <tr>
                        {['From Beacon', 'Bearing (°)', 'Distance (m)', 'To Beacon', 'X', 'Y', 'Remarks'].map((h) => (
                          <th key={h} className="px-3 py-2 text-left font-medium text-gray-600">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {record.boundaryCoordinates.map((c, i) => (
                        <tr key={i} className="hover:bg-gray-50">
                          <td className="px-3 py-2 font-mono">{c.fromBeacon || '—'}</td>
                          <td className="px-3 py-2 font-mono">{c.bearing ?? '—'}</td>
                          <td className="px-3 py-2 font-mono">{c.distance ?? '—'}</td>
                          <td className="px-3 py-2 font-mono">{c.toBeacon || '—'}</td>
                          <td className="px-3 py-2 font-mono">{c.x ?? '—'}</td>
                          <td className="px-3 py-2 font-mono">{c.y ?? '—'}</td>
                          <td className="px-3 py-2 text-gray-500">{c.remarks || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Layout plan (Doc 8) */}
            {record.layoutPlanUrl && (
              <div className="card">
                <h3 className="text-sm font-semibold text-gray-700 mb-3">Layout / Site Plan (Doc 8)</h3>
                <a href={record.layoutPlanUrl} target="_blank" rel="noopener noreferrer">
                  <img src={record.layoutPlanUrl} alt="Layout plan"
                    className="max-w-full max-h-96 rounded-lg border border-gray-200 object-contain hover:opacity-90 transition"
                    onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'block'; }}
                  />
                  <p className="hidden text-sm text-[#005730] hover:underline mt-2">View layout plan →</p>
                </a>
              </div>
            )}

            {/* Ownership history */}
            <div className="card">
              <h3 className="text-sm font-semibold text-gray-700 mb-4">{t('landTitle.ownershipHistory')}</h3>
              {history.length === 0 ? (
                <p className="text-sm text-gray-400">No history.</p>
              ) : (
                <>
                  {/* Chain break detection */}
                  {(() => {
                    const sorted = [...history].sort((a, b) => new Date(a.transferDate) - new Date(b.transferDate));
                    const breaks = [];
                    for (let i = 1; i < sorted.length; i++) {
                      const prevNew = (sorted[i - 1].newOwnerName || '').trim().toLowerCase();
                      const currPrev = (sorted[i].previousOwnerName || '').trim().toLowerCase();
                      if (currPrev && prevNew && currPrev !== prevNew) {
                        breaks.push({ index: i, expected: sorted[i - 1].newOwnerName, got: sorted[i].previousOwnerName });
                      }
                    }
                    if (breaks.length === 0) return null;
                    return (
                      <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-3">
                        <p className="text-sm font-bold text-red-700 flex items-center gap-2">
                          <span>⚠️</span> Chain Break Detected ({breaks.length})
                        </p>
                        {breaks.map((b, idx) => (
                          <p key={idx} className="text-xs text-red-600 mt-1">
                            Transfer #{b.index + 1}: expected previous owner "<strong>{b.expected}</strong>" but found "<strong>{b.got}</strong>"
                          </p>
                        ))}
                      </div>
                    );
                  })()}
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="text-left px-3 py-2 font-medium text-gray-600 text-xs">#</th>
                          <th className="text-left px-3 py-2 font-medium text-gray-600 text-xs">From</th>
                          <th className="text-left px-3 py-2 font-medium text-gray-600 text-xs">To</th>
                          <th className="text-left px-3 py-2 font-medium text-gray-600 text-xs">Date</th>
                          <th className="text-left px-3 py-2 font-medium text-gray-600 text-xs">Type</th>
                          <th className="text-left px-3 py-2 font-medium text-gray-600 text-xs">{t('landTitle.abstractNumber')}</th>
                          <th className="text-left px-3 py-2 font-medium text-gray-600 text-xs">{t('landTitle.deedReference')}</th>
                          <th className="text-left px-3 py-2 font-medium text-gray-600 text-xs">Chain</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {(() => {
                          const sorted = [...history].sort((a, b) => new Date(a.transferDate) - new Date(b.transferDate));
                          return sorted.map((h, idx) => {
                            // Detect if this entry breaks the chain
                            let chainBreak = false;
                            if (idx > 0 && h.previousOwnerName) {
                              const prevNew = (sorted[idx - 1].newOwnerName || '').trim().toLowerCase();
                              const currPrev = (h.previousOwnerName || '').trim().toLowerCase();
                              if (prevNew && currPrev && prevNew !== currPrev) chainBreak = true;
                            }
                            return (
                              <tr key={h._id} className={`hover:bg-gray-50 ${chainBreak ? 'bg-red-50' : ''}`}>
                                <td className="px-3 py-2 text-gray-400 text-xs">{idx + 1}</td>
                                <td className="px-3 py-2 text-gray-500">{h.previousOwnerName || <em className="text-gray-300">Initial</em>}</td>
                                <td className="px-3 py-2 font-medium">{h.newOwnerName}</td>
                                <td className="px-3 py-2 text-gray-600">{fmt(h.transferDate)}</td>
                                <td className="px-3 py-2">
                                  <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-blue-100 text-blue-700">{transferTypeLabel(h.transferType)}</span>
                                </td>
                                <td className="px-3 py-2 text-gray-600 font-mono text-xs">{h.abstractNumber || '—'}</td>
                                <td className="px-3 py-2 text-gray-600 font-mono text-xs">{h.deedReference || h.notarialActReference || '—'}</td>
                                <td className="px-3 py-2">
                                  {chainBreak ? (
                                    <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-red-100 text-red-700" title="Chain break: previous owner name does not match">⚠ Break</span>
                                  ) : (
                                    <span className="text-xs text-green-500">✓</span>
                                  )}
                                </td>
                              </tr>
                            );
                          });
                        })()}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>

            {/* Original scanned image */}
            {record.imageUrl && (
              <div className="card">
                <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Original Scanned Document</p>
                <img src={record.imageUrl} alt="Original document" className="max-w-full rounded-lg border border-gray-200" />
              </div>
            )}

            {/* Record-level Audit Log */}
            <RecordAuditLog recordId={id} />
          </>
        )}
      </div>

      {/* Delete confirmation modal */}
      <ConfirmModal
        isOpen={showDelete}
        title={t('common.confirmDelete')}
        message={t('landTitle.deleteConfirm')}
        confirmValue={record?.titleNumber}
        onConfirm={handleDelete}
        onCancel={() => setShowDelete(false)}
      />

      {/* Reject modal */}
      {showReject && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md space-y-4 p-6">
            <h3 className="text-lg font-bold text-gray-900">Reject Record</h3>
            <p className="text-sm text-gray-600">
              Provide a reason for rejection. The field agent who submitted this record will be notified.
            </p>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g., Image is too blurry, extracted owner name is incorrect, missing pages..."
              rows={3}
              className="input-field w-full"
              autoFocus
            />
            <div className="flex gap-2 justify-end">
              <button onClick={() => { setShowReject(false); setRejectReason(''); }} className="btn-secondary text-sm">
                Cancel
              </button>
              <button
                onClick={handleReject}
                disabled={rejectLoading || !rejectReason.trim()}
                className="btn-danger text-sm"
              >
                {rejectLoading ? 'Rejecting...' : 'Reject Record'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Survey Report modal (Doc 3 — Procès-Verbal de Bornage) */}
      {showSurveyModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg space-y-4 p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-gray-900">{t('landTitle.surveyReportModal')}</h3>
              <button onClick={() => setShowSurveyModal(false)} className="text-gray-400 hover:text-gray-600 text-xl leading-none">✕</button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="label">{t('landTitle.surveyorName')}</label>
                <input type="text" value={surveyForm.surveyorName}
                  onChange={(e) => setSurveyForm((f) => ({ ...f, surveyorName: e.target.value }))}
                  className="input-field" placeholder="e.g. Mr. EBWEKANE Chelion N." />
              </div>
              <div>
                <label className="label">{t('landTitle.surveyDate')}</label>
                <input type="date" value={surveyForm.surveyDate}
                  onChange={(e) => setSurveyForm((f) => ({ ...f, surveyDate: e.target.value }))}
                  className="input-field" />
              </div>
              <div>
                <label className="label">{t('landTitle.partiesPresent')}</label>
                <input type="text" value={surveyForm.partiesPresent}
                  onChange={(e) => setSurveyForm((f) => ({ ...f, partiesPresent: e.target.value }))}
                  className="input-field" />
              </div>
              <div>
                <label className="label">{t('landTitle.boundaryDescription')}</label>
                <textarea rows={2} value={surveyForm.boundaryDescription}
                  onChange={(e) => setSurveyForm((f) => ({ ...f, boundaryDescription: e.target.value }))}
                  className="input-field" />
              </div>
              <div>
                <label className="label">{t('landTitle.complaintStatus')} (Doc 5)</label>
                <select value={surveyForm.complaintStatus}
                  onChange={(e) => setSurveyForm((f) => ({ ...f, complaintStatus: e.target.value }))}
                  className="input-field">
                  <option value="none">{t('landTitle.complaintNone')}</option>
                  <option value="error_discovered">{t('landTitle.complaintError')}</option>
                  <option value="contestation_raised">{t('landTitle.complaintContestation')}</option>
                </select>
              </div>
              {surveyForm.complaintStatus !== 'none' && (
                <div>
                  <label className="label">{t('landTitle.complaintNotes')}</label>
                  <textarea rows={2} value={surveyForm.complaintNotes}
                    onChange={(e) => setSurveyForm((f) => ({ ...f, complaintNotes: e.target.value }))}
                    className="input-field" placeholder="Describe the boundary error or contestation..." />
                </div>
              )}
              <div>
                <label className="label">Report Language</label>
                <select value={surveyForm.lang}
                  onChange={(e) => setSurveyForm((f) => ({ ...f, lang: e.target.value }))}
                  className="input-field">
                  <option value="en">English</option>
                  <option value="fr">Français</option>
                </select>
              </div>
              {record.boundaryCoordinates?.length > 0 && (
                <p className="text-xs text-gray-500">
                  📐 {record.boundaryCoordinates.length} boundary coordinate row(s) will be included in the report.
                </p>
              )}
              {record.boundaryCoordinates?.length === 0 && (
                <p className="text-xs text-amber-600">
                  ⚠ No boundary coordinates saved on this title. Add them via Edit first for a complete report.
                </p>
              )}
            </div>

            <div className="flex gap-3 justify-end pt-2 border-t border-gray-100">
              <button onClick={() => setShowSurveyModal(false)} className="btn-secondary" disabled={surveyLoading}>
                {t('common.cancel')}
              </button>
              <button onClick={handleGenerateSurveyReport} className="btn-primary" disabled={surveyLoading}>
                {surveyLoading ? t('landTitle.generatingReport') : t('landTitle.generateSurveyReport')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
