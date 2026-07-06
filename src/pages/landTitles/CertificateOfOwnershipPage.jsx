import { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import api from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';

// ── helpers ───────────────────────────────────────────────────────────────────
const todayEN = () => {
  const d = new Date();
  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
};

// ── Collapsible sidebar section ───────────────────────────────────────────────
const Section = ({ title, open, onToggle, children }) => (
  <div className="border border-gray-200 rounded-lg overflow-hidden">
    <button
      type="button"
      onClick={onToggle}
      className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 text-sm font-semibold text-gray-700 hover:bg-gray-100 transition-colors"
    >
      {title}
      <span className="text-gray-400 text-xs">{open ? '▲' : '▼'}</span>
    </button>
    {open && <div className="p-4 space-y-3">{children}</div>}
  </div>
);

const F = ({ label, name, value, onChange, textarea = false, hint, rows = 3 }) => (
  <div>
    <label className="label">{label}</label>
    {textarea ? (
      <textarea rows={rows} value={value} onChange={e => onChange(name, e.target.value)} className="input-field resize-none text-sm" />
    ) : (
      <input type="text" value={value} onChange={e => onChange(name, e.target.value)} className="input-field text-sm" />
    )}
    {hint && <p className="mt-0.5 text-xs text-gray-400">{hint}</p>}
  </div>
);

// ── The A4 certificate document ───────────────────────────────────────────────
function CertDoc({ d }) {
  const dots = '…………………';

  return (
    <div
      id="cert-doc"
      style={{
        width: '210mm',
        minHeight: '297mm',
        backgroundColor: '#fff',
        fontFamily: '"Times New Roman", Times, serif',
        color: '#000',
        padding: '18mm 20mm 16mm',
        boxSizing: 'border-box',
        position: 'relative',
        fontSize: '10.5pt',
        lineHeight: '1.45',
        boxShadow: '0 4px 32px rgba(0,0,0,0.2)',
      }}
    >
      {/* ── BILINGUAL HEADER ── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8mm', marginBottom: '8mm' }}>

        {/* LEFT — French */}
        <div style={{ flex: 1, textAlign: 'center', fontSize: '9.5pt', fontWeight: 700 }}>
          <div>REPUBLIQUE DU CAMEROUN</div>
          <div style={{ fontWeight: 400, fontStyle: 'italic', fontSize: '9pt' }}>{d.mottoFR || 'Paix – Travail – Patrie'}</div>
          <div style={{ margin: '2mm 0', color: '#555', letterSpacing: '2px' }}>{dots}</div>
          <div>{d.ministryFR || 'MINISTRE DES DOMAINES, DE CADASTRE ET DES AFFAIRES FONCIÈRES'}</div>
          <div style={{ margin: '2mm 0', color: '#555', letterSpacing: '2px' }}>{dots}</div>
          <div>{d.regionalDelegFR || 'DÉLÉGATION RÉGIONALE DU LITTORAL'}</div>
          <div style={{ margin: '2mm 0', color: '#555', letterSpacing: '2px' }}>{dots}</div>
          <div>{d.deptDelegFR || 'DÉLÉGATION DÉPARTEMENTALE DU MOUNGO'}</div>
          <div style={{ margin: '2mm 0', color: '#555', letterSpacing: '2px' }}>{dots}</div>
          <div>{d.conservationFR || 'CONSERVATION FONCIÈRE'}</div>
        </div>

        {/* RIGHT — English */}
        <div style={{ flex: 1, textAlign: 'center', fontSize: '9.5pt', fontWeight: 700 }}>
          <div>REPUBLIC OF CAMEROUN</div>
          <div style={{ fontWeight: 400, fontStyle: 'italic', fontSize: '9pt' }}>{d.mottoEN || 'Peace – Work – Fatherland'}</div>
          <div style={{ margin: '2mm 0', color: '#555', letterSpacing: '2px' }}>{dots}</div>
          <div>{d.ministryEN || 'MINISTRY OF STATE PROPERTY, SURVEYS AND LAND TENURE'}</div>
          <div style={{ margin: '2mm 0', color: '#555', letterSpacing: '2px' }}>{dots}</div>
          <div>{d.regionalDelegEN || 'LITTORAL REGIONAL DELEGATION'}</div>
          <div style={{ margin: '2mm 0', color: '#555', letterSpacing: '2px' }}>{dots}</div>
          <div>{d.deptDelegEN || 'DIVISIONAL DELEGATION OF MOUNGO LAND REGISTRY'}</div>
          <div style={{ margin: '2mm 0', color: '#555', letterSpacing: '2px' }}>{dots}</div>
        </div>
      </div>

      {/* ── TITLE ── */}
      <div style={{ textAlign: 'center', margin: '6mm 0 4mm' }}>
        <div style={{ fontSize: '16pt', fontWeight: 900, letterSpacing: '1.5px', textDecoration: 'underline', textUnderlineOffset: '3px' }}>
          CERTIFICATE OF OWNERSHIP
        </div>
        <div style={{ marginTop: '3mm', fontSize: '10.5pt' }}>
          <strong>N<sup>o</sup></strong>&nbsp;
          <span style={{ borderBottom: '1px solid #000', minWidth: '40mm', display: 'inline-block', paddingBottom: '1px' }}>
            {d.certNumber || ''}
          </span>
          &nbsp;{d.certRef || '/C. P/MINDCAF/5/44/T 420'}
        </div>
      </div>

      {/* ── BODY PARAGRAPHS ── */}
      <div style={{ marginTop: '7mm', textAlign: 'justify', fontSize: '10.5pt' }}>

        {/* Opening line */}
        <p style={{ marginBottom: '4mm' }}>
          The undersigned {d.registrarTitle || 'Land Registrar'} of{' '}
          <strong>{d.registrarDept || 'Moungo'}</strong> in{' '}
          <strong>{d.registrarCity || 'Nkongsamba'}</strong> certifies that:
        </p>

        {/* Property paragraph */}
        <p style={{ marginBottom: '4mm' }}>
          The {d.propertyType || 'undeveloped rural building'}, located in{' '}
          <strong>{d.propertyLocation || '___________'}</strong>
          {d.propertyPlace ? <>, at a place called <strong>{d.propertyPlace}</strong></> : ''},
          {d.surfaceArea ? <> with an area of <strong>{d.surfaceArea} m<sup>2</sup></strong>,</> : ''}
          {d.registrationDate ? <> registered on <strong>{d.registrationDate}</strong>,</> : ''}
          {' '}in the land register of the{' '}
          <strong>{d.registrarDept || 'Moungo'}</strong> department in{' '}
          <strong>
            {d.volume ? `Vol. ${d.volume}` : ''}
            {d.folio ? `, Fol. ${d.folio}` : ''}
            {d.titleNumber ? `, TF no. ${d.titleNumber}` : ''}
          </strong>.
        </p>

        {/* Owner paragraph */}
        <p style={{ marginBottom: '4mm' }}>
          Belongs in full ownership to {d.ownerTitle || 'Mr./Mrs.'}{' '}
          <strong>{d.ownerName || '___________'}</strong>
          {d.ownerDOB || d.ownerDOBPlace
            ? <>, born on <strong>{d.ownerDOB || '___'}</strong>{d.ownerDOBPlace ? <> in <strong>{d.ownerDOBPlace}</strong></> : ''}</>
            : ''}
          {d.ownerFather || d.ownerMother
            ? <>, {d.ownerParentIntro || 'son/daughter'} of <strong>{d.ownerFather || ''}</strong>{d.ownerMother ? <> and <strong>{d.ownerMother}</strong></> : ''}</>
            : ''}
          {d.ownerResidence ? <>, residing in <strong>{d.ownerResidence}</strong></> : ''}
          {d.ownerNationality ? <>, of <strong>{d.ownerNationality}</strong> nationality</> : ', of Cameroonian nationality'}
          {'. '}
          {(d.previousOwner || d.actNumber) && (
            <>
              For having acquired it from{' '}
              {d.previousOwner ? <strong>{d.previousOwner}</strong> : '___________'}
              {d.actNumber ? <>, Act no. <strong>{d.actNumber}</strong></> : ''}
              {d.actDate ? <>, received on <strong>{d.actDate}</strong></> : ''}
              {d.notaryName ? <> by <strong>{d.notaryName}</strong></> : ''}
              {d.notaryLocation ? <>, Notary in <strong>{d.notaryLocation}</strong></> : ''}
              {(d.criliDate || d.criliVolume || d.criliFolio || d.criliNumber) && (
                <>
                  , registered with CRILII (Civil Acts) on{' '}
                  <strong>{d.criliDate || '___'}</strong>
                  {d.criliVolume ? <>, vol.<strong>{d.criliVolume}</strong></> : ''}
                  {d.criliFolio ? <>, fol.<strong>{d.criliFolio}</strong></> : ''}
                  {d.criliNumber ? <>, no. <strong>{d.criliNumber}</strong></> : ''}
                </>
              )}
              {'.'}
            </>
          )}
        </p>

        {/* Charges */}
        <p style={{ marginBottom: '4mm', fontStyle: 'italic' }}>
          <strong>
            It should be noted that the said building is{' '}
            {d.hasCharges === 'yes' ? 'subject to the following charges: ' + (d.chargesDetail || '___') : 'not subject to any charges'}.
          </strong>
        </p>

        {/* Issued at request */}
        {d.issuedAtRequest && (
          <p style={{ marginBottom: '6mm' }}>
            Issued at the request of <strong>{d.issuedAtRequest}</strong>, for all useful purposes
          </p>
        )}
        {!d.issuedAtRequest && (
          <p style={{ marginBottom: '6mm' }}>
            Issued at the request of <span style={{ borderBottom: '1px solid #000', minWidth: '35mm', display: 'inline-block' }}>&nbsp;</span>, for all useful purposes
          </p>
        )}
      </div>

      {/* ── BOTTOM BLOCK ── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginTop: '8mm', gap: '6mm' }}>

        {/* LEFT — Stamps & validity */}
        <div style={{ flex: 1, fontSize: '9.5pt' }}>
          <p style={{ fontWeight: 700, marginBottom: '2mm' }}>
            Validity period {d.validityMonths || 'three (3)'} months
          </p>
          <p style={{ marginBottom: '1mm' }}>
            Work done on Duplicate No. {d.duplicateNo || '1'}
          </p>
          {d.qcNumber && (
            <p style={{ marginBottom: '3mm' }}>
              Q.c no <strong>{d.qcNumber}</strong> of {d.qcDate || '___'}
            </p>
          )}

          {/* Official registry stamp box */}
          <div style={{
            border: '1.5px solid #000',
            borderRadius: '2px',
            padding: '3mm',
            minHeight: '30mm',
            minWidth: '60mm',
            fontSize: '8.5pt',
            display: 'inline-block',
          }}>
            <div style={{ fontWeight: 700, fontSize: '8pt', marginBottom: '1mm' }}>
              {d.stampLine1 || 'INSCRIT AU LIVRE FONCIER'}
            </div>
            <div style={{ fontSize: '8pt', marginBottom: '1mm' }}>
              {d.stampLine2 || 'DU DÉPARTEMENT DU MOUNGO'}
            </div>
            {d.stampSN && <div style={{ fontSize: '8pt' }}>S/N°: {d.stampSN}</div>}
            {d.stampDate && <div style={{ fontSize: '8pt' }}>Le {d.stampDate}</div>}
            {d.stampDEP && <div style={{ fontSize: '8pt' }}>DEP: {d.stampDEP}</div>}
            {d.stampVol && <div style={{ fontSize: '8pt' }}>VOL: {d.stampVol}  FOL: {d.stampFol}  No: {d.stampNo}</div>}
            <div style={{ fontWeight: 700, fontSize: '8.5pt', marginTop: '2mm' }}>
              {d.stampFooter || 'LE CONSERVATEUR FONCIER'}
            </div>
          </div>
        </div>

        {/* RIGHT — Signature block */}
        <div style={{ textAlign: 'center', minWidth: '65mm', fontSize: '9.5pt' }}>
          <div style={{ fontStyle: 'italic', marginBottom: '1mm' }}>
            {d.signatoryTitleFR || 'Le Chef du Service Départemental du Cadastre du Moungo'}
          </div>
          <div style={{ marginBottom: '5mm', fontWeight: 400, fontSize: '9pt' }}>
            {d.signatoryTitleEN || ''}
          </div>

          {/* Signature name + city */}
          <div style={{ marginBottom: '1mm' }}>
            <strong>{d.issuedAt || 'Nkongsamba'}</strong>,
          </div>
          <div style={{ marginBottom: '6mm' }}>{d.issueDate || todayEN()}</div>

          {/* Seal circle */}
          <div style={{
            width: '38mm', height: '38mm', borderRadius: '50%',
            border: '2px solid #bbb',
            margin: '0 auto 3mm',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '7.5pt', color: '#aaa', textAlign: 'center', padding: '3mm',
          }}>
            {d.sealText || 'Official Seal\nSceau Officiel'}
          </div>

          {/* Signature line */}
          <div style={{ borderTop: '1px solid #000', paddingTop: '2mm', fontStyle: 'italic' }}>
            {d.signatoryName || ''}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function CertificateOfOwnershipPage() {
  const { t } = useTranslation();
  const { id } = useParams();

  const [loading, setLoading] = useState(!!id);
  const [generating, setGenerating] = useState(false);
  const [genStatus, setGenStatus] = useState('');
  const [zoom, setZoom] = useState(0.65);
  const [open, setOpen] = useState({
    header: true, cert: true, property: true, owner: true,
    acquisition: false, bottom: true, stamp: false,
  });

  const empty = {
    // Header
    mottoFR: 'Paix – Travail – Patrie',
    mottoEN: 'Peace – Work – Fatherland',
    ministryFR: 'MINISTRE DES DOMAINES, DE CADASTRE ET DES AFFAIRES FONCIÈRES',
    ministryEN: 'MINISTRY OF STATE PROPERTY, SURVEYS AND LAND TENURE',
    regionalDelegFR: 'DÉLÉGATION RÉGIONALE DU LITTORAL',
    regionalDelegEN: 'LITTORAL REGIONAL DELEGATION',
    deptDelegFR: 'DÉLÉGATION DÉPARTEMENTALE DU MOUNGO',
    deptDelegEN: 'DIVISIONAL DELEGATION OF MOUNGO LAND REGISTRY',
    conservationFR: 'CONSERVATION FONCIÈRE',
    // Certificate
    certNumber: '',
    certRef: '/C. P/MINDCAF/5/44/T 420',
    registrarTitle: 'Land Registrar',
    registrarDept: 'Moungo',
    registrarCity: 'Nkongsamba',
    // Property
    propertyType: 'undeveloped rural building',
    propertyLocation: '',
    propertyPlace: '',
    surfaceArea: '',
    registrationDate: '',
    volume: '',
    folio: '',
    titleNumber: '',
    // Owner
    ownerTitle: 'Mrs.',
    ownerName: '',
    ownerDOB: '',
    ownerDOBPlace: '',
    ownerParentIntro: 'daughter',
    ownerFather: '',
    ownerMother: '',
    ownerResidence: '',
    ownerNationality: 'Cameroonian',
    // Acquisition
    previousOwner: '',
    actNumber: '',
    actDate: '',
    notaryName: '',
    notaryLocation: '',
    criliDate: '',
    criliVolume: '',
    criliFolio: '',
    criliNumber: '',
    // Charges
    hasCharges: 'no',
    chargesDetail: '',
    // Bottom
    issuedAtRequest: '',
    validityMonths: 'three (3)',
    duplicateNo: '1',
    qcNumber: '',
    qcDate: '',
    issuedAt: 'Nkongsamba',
    issueDate: todayEN(),
    signatoryTitleFR: 'Le Chef du Service Départemental du Cadastre du Moungo',
    signatoryTitleEN: '',
    signatoryName: '',
    sealText: 'Official Seal\nSceau Officiel',
    // Stamp box
    stampLine1: 'INSCRIT AU LIVRE FONCIER',
    stampLine2: 'DU DÉPARTEMENT DU MOUNGO',
    stampSN: '',
    stampDate: '',
    stampDEP: '',
    stampVol: '',
    stampFol: '',
    stampNo: '',
    stampFooter: 'LE CONSERVATEUR FONCIER',
  };

  const [d, setD] = useState(empty);

  const tog = (k) => setOpen(p => ({ ...p, [k]: !p[k] }));
  const upd = (name, val) => setD(p => ({ ...p, [name]: val }));

  useEffect(() => {
    if (!id) return;
    api.get(`/land-titles/${id}`)
      .then(({ data: rec }) => {
        setD(p => ({
          ...p,
          titleNumber: rec.titleNumber || '',
          volume: rec.volumeNumber || '',
          folio: rec.folioNumber || '',
          surfaceArea: rec.surfaceArea ? String(rec.surfaceArea) : '',
          registrationDate: rec.registrationDate || '',
          propertyLocation: rec.arrondissement || '',
          propertyPlace: rec.place || rec.locationDescription || '',
          registrarDept: rec.division || p.registrarDept,
          registrarCity: rec.registryCity || p.registrarCity,
          issuedAt: rec.registryCity || p.issuedAt,
          ownerName: rec.ownerName || '',
          ownerDOB: rec.ownerBirthDate || '',
          ownerDOBPlace: rec.birthPlace || '',
          ownerResidence: rec.ownerAddress || '',
          ownerNationality: 'Cameroonian',
        }));
      })
      .catch(() => toast.error(t('landTitle.notFound')))
      .finally(() => setLoading(false));
  }, [id, t]);

  const handlePDF = async () => {
    const el = document.getElementById('cert-doc');
    if (!el) return;
    setGenerating(true);
    setGenStatus('Capturing...');
    try {
      const canvas = await html2canvas(el, { scale: 3, useCORS: true, backgroundColor: '#fff', logging: false });
      setGenStatus('Building PDF...');
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.97), 'JPEG', 0, 0, 210, 297);
      pdf.save(`CertificateOfOwnership-${d.certNumber || 'draft'}.pdf`);
      toast.success('Certificate downloaded.');
    } catch {
      toast.error(t('common.serverError'));
    } finally {
      setGenerating(false);
      setGenStatus('');
    }
  };

  if (loading) return <div className="flex items-center justify-center h-64"><LoadingSpinner size="lg" /></div>;

  return (
    <div className="flex h-full" style={{ minHeight: '100vh' }}>

      {/* ── LEFT PANEL ── */}
      <div className="w-80 flex-shrink-0 bg-white border-r border-gray-200 flex flex-col overflow-y-auto">
        <div className="px-4 py-4 border-b border-gray-200 bg-[#1a1a1a]">
          <h2 className="text-sm font-bold text-white">Certificate of Ownership</h2>
          <p className="text-xs text-gray-400 mt-0.5">Edit fields to update the preview</p>
        </div>

        <div className="p-3 space-y-3 flex-1">

          {/* Header */}
          <Section title="Bilingual Header" open={open.header} onToggle={() => tog('header')}>
            <F label="FR Motto" name="mottoFR" value={d.mottoFR} onChange={upd} />
            <F label="EN Motto" name="mottoEN" value={d.mottoEN} onChange={upd} />
            <F label="Ministry (FR)" name="ministryFR" value={d.ministryFR} onChange={upd} textarea rows={2} />
            <F label="Ministry (EN)" name="ministryEN" value={d.ministryEN} onChange={upd} textarea rows={2} />
            <F label="Regional Delegation (FR)" name="regionalDelegFR" value={d.regionalDelegFR} onChange={upd} />
            <F label="Regional Delegation (EN)" name="regionalDelegEN" value={d.regionalDelegEN} onChange={upd} />
            <F label="Dept. Delegation (FR)" name="deptDelegFR" value={d.deptDelegFR} onChange={upd} />
            <F label="Dept. Delegation (EN)" name="deptDelegEN" value={d.deptDelegEN} onChange={upd} />
            <F label="Conservation Foncière (FR)" name="conservationFR" value={d.conservationFR} onChange={upd} />
          </Section>

          {/* Certificate */}
          <Section title="Certificate Reference" open={open.cert} onToggle={() => tog('cert')}>
            <F label="Certificate Number" name="certNumber" value={d.certNumber} onChange={upd} hint="Goes in the N° blank" />
            <F label="Reference Suffix" name="certRef" value={d.certRef} onChange={upd} hint="e.g. /C. P/MINDCAF/5/44/T 420" />
            <F label="Registrar Title" name="registrarTitle" value={d.registrarTitle} onChange={upd} />
            <F label="Registrar Department" name="registrarDept" value={d.registrarDept} onChange={upd} />
            <F label="Registrar City" name="registrarCity" value={d.registrarCity} onChange={upd} />
          </Section>

          {/* Property */}
          <Section title="Property Description" open={open.property} onToggle={() => tog('property')}>
            <F label="Property Type" name="propertyType" value={d.propertyType} onChange={upd} hint="e.g. undeveloped rural building" />
            <F label="Located In" name="propertyLocation" value={d.propertyLocation} onChange={upd} hint="Town/village name" />
            <F label="Place Called" name="propertyPlace" value={d.propertyPlace} onChange={upd} hint="Locality / lieu-dit" />
            <F label="Surface Area (m²)" name="surfaceArea" value={d.surfaceArea} onChange={upd} />
            <F label="Registration Date" name="registrationDate" value={d.registrationDate} onChange={upd} />
            <F label="Volume (Vol.)" name="volume" value={d.volume} onChange={upd} />
            <F label="Folio (Fol.)" name="folio" value={d.folio} onChange={upd} />
            <F label="TF / Title No." name="titleNumber" value={d.titleNumber} onChange={upd} />
          </Section>

          {/* Owner */}
          <Section title="Owner Information" open={open.owner} onToggle={() => tog('owner')}>
            <div>
              <label className="label">Title</label>
              <select value={d.ownerTitle} onChange={e => upd('ownerTitle', e.target.value)} className="input-field text-sm">
                <option>Mr.</option><option>Mrs.</option><option>Ms.</option><option>Dr.</option>
              </select>
            </div>
            <F label="Full Name" name="ownerName" value={d.ownerName} onChange={upd} />
            <F label="Date of Birth" name="ownerDOB" value={d.ownerDOB} onChange={upd} />
            <F label="Place of Birth" name="ownerDOBPlace" value={d.ownerDOBPlace} onChange={upd} />
            <div>
              <label className="label">Parent Intro</label>
              <select value={d.ownerParentIntro} onChange={e => upd('ownerParentIntro', e.target.value)} className="input-field text-sm">
                <option value="son">son</option><option value="daughter">daughter</option>
              </select>
            </div>
            <F label="Father's Name" name="ownerFather" value={d.ownerFather} onChange={upd} />
            <F label="Mother's Name" name="ownerMother" value={d.ownerMother} onChange={upd} />
            <F label="Residing In" name="ownerResidence" value={d.ownerResidence} onChange={upd} />
            <F label="Nationality" name="ownerNationality" value={d.ownerNationality} onChange={upd} />
          </Section>

          {/* Acquisition */}
          <Section title="Acquisition Details" open={open.acquisition} onToggle={() => tog('acquisition')}>
            <F label="Previous Owner" name="previousOwner" value={d.previousOwner} onChange={upd} />
            <F label="Act Number" name="actNumber" value={d.actNumber} onChange={upd} />
            <F label="Act Date" name="actDate" value={d.actDate} onChange={upd} />
            <F label="Notary Name" name="notaryName" value={d.notaryName} onChange={upd} />
            <F label="Notary Location" name="notaryLocation" value={d.notaryLocation} onChange={upd} />
            <F label="CRILII Registration Date" name="criliDate" value={d.criliDate} onChange={upd} />
            <F label="CRILII Volume" name="criliVolume" value={d.criliVolume} onChange={upd} />
            <F label="CRILII Folio" name="criliFolio" value={d.criliFolio} onChange={upd} />
            <F label="CRILII Number" name="criliNumber" value={d.criliNumber} onChange={upd} />
          </Section>

          {/* Bottom */}
          <Section title="Issuance & Signature" open={open.bottom} onToggle={() => tog('bottom')}>
            <div>
              <label className="label">Subject to Charges?</label>
              <select value={d.hasCharges} onChange={e => upd('hasCharges', e.target.value)} className="input-field text-sm">
                <option value="no">No — not subject to any charges</option>
                <option value="yes">Yes — subject to charges</option>
              </select>
            </div>
            {d.hasCharges === 'yes' && (
              <F label="Charges Detail" name="chargesDetail" value={d.chargesDetail} onChange={upd} textarea />
            )}
            <F label="Issued at Request Of" name="issuedAtRequest" value={d.issuedAtRequest} onChange={upd} />
            <F label="Validity Period" name="validityMonths" value={d.validityMonths} onChange={upd} hint="e.g. three (3)" />
            <F label="Duplicate Number" name="duplicateNo" value={d.duplicateNo} onChange={upd} />
            <F label="Q.c Number" name="qcNumber" value={d.qcNumber} onChange={upd} />
            <F label="Q.c Date" name="qcDate" value={d.qcDate} onChange={upd} />
            <F label="Issued At (City)" name="issuedAt" value={d.issuedAt} onChange={upd} />
            <F label="Issue Date" name="issueDate" value={d.issueDate} onChange={upd} />
            <F label="Signatory Title (FR)" name="signatoryTitleFR" value={d.signatoryTitleFR} onChange={upd} textarea rows={2} />
            <F label="Signatory Title (EN)" name="signatoryTitleEN" value={d.signatoryTitleEN} onChange={upd} />
            <F label="Signatory Name" name="signatoryName" value={d.signatoryName} onChange={upd} />
          </Section>

          {/* Stamp */}
          <Section title="Registry Stamp Box" open={open.stamp} onToggle={() => tog('stamp')}>
            <F label="Stamp Line 1" name="stampLine1" value={d.stampLine1} onChange={upd} />
            <F label="Stamp Line 2" name="stampLine2" value={d.stampLine2} onChange={upd} />
            <F label="S/N°" name="stampSN" value={d.stampSN} onChange={upd} />
            <F label="Date" name="stampDate" value={d.stampDate} onChange={upd} />
            <F label="DEP" name="stampDEP" value={d.stampDEP} onChange={upd} />
            <F label="VOL" name="stampVol" value={d.stampVol} onChange={upd} />
            <F label="FOL" name="stampFol" value={d.stampFol} onChange={upd} />
            <F label="No" name="stampNo" value={d.stampNo} onChange={upd} />
            <F label="Footer Text" name="stampFooter" value={d.stampFooter} onChange={upd} />
          </Section>
        </div>

        {id && (
          <div className="p-3 border-t border-gray-200">
            <Link to={`/land-titles/${id}`} className="text-xs text-gray-500 hover:underline">
              ← Back to Land Title Record
            </Link>
          </div>
        )}
      </div>

      {/* ── RIGHT: Preview ── */}
      <div className="flex-1 flex flex-col bg-gray-200 overflow-hidden">
        {/* Toolbar */}
        <div className="flex items-center justify-between px-4 py-2 bg-white border-b border-gray-200 shadow-sm flex-shrink-0">
          <div className="flex items-center gap-3">
            <h1 className="text-sm font-bold text-gray-800">Certificate of Ownership Preview</h1>
            {id && <span className="badge badge-green text-xs">Linked to Record</span>}
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 mr-2">
              <span className="text-xs text-gray-500">Zoom: {Math.round(zoom * 100)}%</span>
              <button onClick={() => setZoom(z => Math.max(0.3, +(z - 0.05).toFixed(2)))} className="btn-secondary !px-2 !py-0.5 text-xs">−</button>
              <button onClick={() => setZoom(z => Math.min(1.2, +(z + 0.05).toFixed(2)))} className="btn-secondary !px-2 !py-0.5 text-xs">+</button>
              <button onClick={() => setZoom(0.65)} className="btn-secondary !px-2 !py-0.5 text-xs">⟳</button>
            </div>
            <button onClick={() => window.print()} className="btn-secondary text-xs">🖨️ Print</button>
            <button onClick={handlePDF} disabled={generating} className="btn-primary text-xs flex items-center gap-1.5">
              {generating ? <><LoadingSpinner size="sm" />{genStatus}</> : <>📄 Download PDF</>}
            </button>
          </div>
        </div>

        {/* Preview area */}
        <div className="flex-1 overflow-auto p-6">
          <div style={{ transform: `scale(${zoom})`, transformOrigin: 'top left', display: 'inline-block' }}>
            <CertDoc d={d} />
          </div>
        </div>
      </div>

      <style>{`
        @media print {
          body > * { display: none !important; }
          #cert-doc { display: block !important; position: fixed; top:0; left:0; width:210mm; }
          @page { size: A4 portrait; margin: 0; }
        }
      `}</style>
    </div>
  );
}
