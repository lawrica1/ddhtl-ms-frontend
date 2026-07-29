import { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import api from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';

// All Cameroon regions and their departments
const CAMEROON_DEPARTMENTS = {
  'ADAMAWA': ['Djerem', 'Faro-et-Déo', 'Mayo-Banyo', 'Mbéré', 'Vina'],
  'CENTRE': ['Haute-Sanaga', 'Lekié', 'Mbam-et-Inoubou', 'Mbam-et-Kim', 'Méfou-et-Afamba', 'Méfou-et-Akono', 'Mfoundi', 'Nyong-et-Kellé', 'Nyong-et-Mfoumou', "Nyong-et-So'o"],
  'EAST': ['Boumba-et-Ngoko', 'Haut-Nyong', 'Kadey', 'Lom-et-Djérem'],
  'FAR NORTH': ['Diamaré', 'Logone-et-Chari', 'Mayo-Danay', 'Mayo-Kani', 'Mayo-Sava', 'Mayo-Tsanaga'],
  'LITTORAL': ['Moungo', 'Nkam', 'Sanaga-Maritime', 'Wouri'],
  'NORTH': ['Bénoué', 'Faro', 'Mayo-Louti', 'Mayo-Rey'],
  'NORTH WEST': ['Boyo', 'Bui', 'Donga-Mantung', 'Menchum', 'Mezam', 'Momo', 'Ngo-Ketunjia'],
  'SOUTH': ['Dja-et-Lobo', 'Mvila', 'Océan', 'Vallée-du-Ntem'],
  'SOUTH WEST': ['Fako', 'Koupé-Manengouba', 'Lebialem', 'Manyu', 'Meme', 'Ndian'],
  'WEST': ['Bamboutos', 'Haut-Nkam', 'Hauts-Plateaux', 'Menoua', 'Mifi', 'Ndé', 'Noun'],
};

const formatDateNice = (iso) => {
  if (!iso) return '';
  try {
    const d = new Date(iso + 'T00:00:00');
    const day = d.getDate();
    const s = [11,12,13].includes(day) ? 'th' : day % 10 === 1 ? 'st' : day % 10 === 2 ? 'nd' : day % 10 === 3 ? 'rd' : 'th';
    const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
    return `${day}${s} ${months[d.getMonth()]} ${d.getFullYear()}`;
  } catch { return iso; }
};

const sampleData = {
  certNo: "6335114",
  division: "FAKO",
  volume: "12",
  folio: "33",
  fileRef: "8854/DFI",
  appDate: "10th April 2015",
  visaDate: "26th July 2015",
  ownerName: "MBIENYI DANIEL",
  ownerBirth: "1957 at BAMUNKA",
  profession: "ENGINEER",
  address: "C/O 65423 Bonaberri/Douala",
  surveyPlan: "TUB:2974",
  area: "4000",
  value: "30,000,000",
  north: "Landlord Plot N°34",
  south: "Access Road",
  east: "Access Road",
  west: "Landlord Plot N°35",
  bulletin: "N° 1147 page 3, 16th Sept 1974",
  occDate: "18/07/2014"
};

export default function LandTitleTemplatePage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const canvasRef = useRef(null);
  const appDateRef = useRef(null);
  const visaDateRef = useRef(null);
  const occDateRef = useRef(null);
  const extractFileRef = useRef(null);

  const [selectedRegion, setSelectedRegion] = useState('');
  const [gpsLoading, setGpsLoading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [uploadedImagePreview, setUploadedImagePreview] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);

  const [formData, setFormData] = useState({
    certNo: "",
    division: "",
    volume: "",
    folio: "",
    fileRef: "",
    appDate: "",
    visaDate: "",
    ownerName: "",
    ownerBirth: "",
    profession: "",
    address: "",
    surveyPlan: "",
    area: "",
    value: "",
    occDate: "",
    north: "",
    south: "",
    east: "",
    west: "",
    bulletin: ""
  });

  const [loading, setLoading] = useState(false);
  // Default to a larger, more readable zoom on wide screens; smaller
  // viewports keep the previous compact default.
  const [zoom, setZoom] = useState(() => (typeof window !== 'undefined' && window.innerWidth >= 1440 ? 1.2 : 0.7));
  const [expandedSections, setExpandedSections] = useState({
    registry: true,
    owner: true,
    property: true,
    boundaries: true
  });

  // ── Save-as-Land-Title modal state ────────────────────────────────────────────
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [htrImageUrl, setHtrImageUrl] = useState('');
  const [htrImageUrls, setHtrImageUrls] = useState([]); // all pages, for multi-page batches
  const [compareMode, setCompareMode] = useState(false);
  const [compareActivePage, setCompareActivePage] = useState(0);
  // Snapshot of what the AI originally extracted, kept alongside the (editable)
  // formData so we can diff "extracted" vs "verifier-confirmed" for CER on save.
  const [originalHtrData, setOriginalHtrData] = useState(null);
  const [htrFeedbackMeta, setHtrFeedbackMeta] = useState(null); // { confidences, overallConfidence, htrTimestamp }
  const [saveExtra, setSaveExtra] = useState({
    parcelNumber: '',
    ownerNIN: '',
    landType: 'communal',
    arrondissement: '',
    region: '',
    locationDescription: '',
    landUseClassification: 'residential',
    registrationDate: '',
    acquisitionMode: 'direct_application',
  });

  const toggleSection = (section) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };

  const formatValue = (val) => {
    if (!val) return '';
    const clean = String(val).replace(/\D/g, '');
    if (!clean) return val;
    return Number(clean).toLocaleString();
  };

  // Map raw HTR extracted values to template fields.
  const mapHtrToFormData = (htr) => ({
    certNo: htr.abstractNumber || htr.titleNumber || '',
    division: htr.division || '',
    volume: htr.volumeNumber || '',
    folio: htr.folioNumber || '',
    fileRef: htr.referenceFileNumber || '',
    appDate: htr.applicationDate || htr.depositDate || '',
    visaDate: htr.visaDate || '',
    ownerName: htr.ownerName || '',
    ownerBirth: [htr.ownerBirthDate, htr.birthPlace ? 'at ' + htr.birthPlace : ''].filter(Boolean).join(' '),
    profession: htr.ownerProfession || '',
    address: htr.ownerAddress || '',
    surveyPlan: htr.surveyPlanNumber || '',
    area: htr.surfaceArea ? String(htr.surfaceArea) : '',
    value: htr.estimatedValue ? formatValue(String(htr.estimatedValue)) : '',
    occDate: htr.occupiedSince || '',
    north: htr.northBoundary || '',
    south: htr.southBoundary || '',
    east: htr.eastBoundary || '',
    west: htr.westBoundary || '',
    bulletin: htr.regionalBulletin || '',
  });

  // Inverse of mapHtrToFormData — reconstructs HTR-field-shaped values from the
  // (possibly verifier-corrected) form, so they can be diffed against
  // originalHtrData to measure Character Error Rate (CER) on save.
  const mapFormDataToHtrFields = (fd) => ({
    titleNumber: fd.certNo,
    division: fd.division,
    volumeNumber: fd.volume,
    folioNumber: fd.folio,
    referenceFileNumber: fd.fileRef,
    applicationDate: fd.appDate,
    visaDate: fd.visaDate,
    ownerName: fd.ownerName,
    ownerProfession: fd.profession,
    ownerAddress: fd.address,
    surveyPlanNumber: fd.surveyPlan,
    surfaceArea: fd.area,
    estimatedValue: fd.value,
    occupiedSince: fd.occDate,
    northBoundary: fd.north,
    southBoundary: fd.south,
    eastBoundary: fd.east,
    westBoundary: fd.west,
    regionalBulletin: fd.bulletin,
  });

  // Map API record fields to the template fields
  const mapRecordToFormData = (record) => {
    const htr = record.rawHtrOutput || {};
    
    const fmtLong = (d) => {
      if (!d) return '';
      try {
        return format(new Date(d), 'dd MMMM yyyy');
      } catch {
        return d;
      }
    };
    
    const fmtShort = (d) => {
      if (!d) return '';
      try {
        return format(new Date(d), 'dd/MM/yyyy');
      } catch {
        return d;
      }
    };

    return {
      certNo: htr.abstractNumber || record.titleNumber || '',
      division: record.division || '',
      volume: htr.volumeNumber || htr.volume || '',
      folio: record.folioNumber || '',
      fileRef: htr.referenceFileNumber || record.technicalFileReference || '',
      appDate: fmtLong(record.registrationDate) || '',
      visaDate: fmtLong(record.dateDelivered) || '',
      ownerName: record.ownerName || '',
      ownerBirth: (htr.birthPlace || record.ownerBirthDate) 
        ? `${record.ownerBirthDate ? fmtLong(record.ownerBirthDate) : ''} ${htr.birthPlace ? 'at ' + htr.birthPlace : ''}`.trim()
        : '',
      profession: htr.ownerProfession || htr.profession || '',
      address: htr.ownerAddress || htr.address || '',
      surveyPlan: htr.surveyPlanNumber || record.technicalFileReference || '',
      area: record.surfaceArea ? String(record.surfaceArea) : '',
      value: htr.estimatedValue ? formatValue(String(htr.estimatedValue)) : '',
      occDate: fmtShort(record.dateEstablished) || '',
      north: htr.northBoundary || '',
      south: htr.southBoundary || '',
      east: htr.eastBoundary || '',
      west: htr.westBoundary || '',
      bulletin: htr.regionalBulletin || ''
    };
  };

  useEffect(() => {
    if (id) {
      // Viewing / editing an existing saved record
      setLoading(true);
      api.get(`/land-titles/${id}`)
        .then((res) => {
          setFormData(mapRecordToFormData(res.data));
        })
        .catch(() => {
          toast.error(t('landTitle.notFound'));
        })
        .finally(() => {
          setLoading(false);
        });
    } else if (location.state?.htrData) {
      // Arriving from HTR validation — pre-fill template + modal fields
      const htr = location.state.htrData;
      setFormData(mapHtrToFormData(htr));
      setHtrImageUrl(location.state.imageUrl || '');
      setHtrImageUrls(location.state.imageUrls?.length ? location.state.imageUrls : [location.state.imageUrl].filter(Boolean));
      setOriginalHtrData(location.state.originalHtrData || htr);
      setHtrFeedbackMeta({
        confidences: location.state.confidences || null,
        overallConfidence: location.state.overallConfidence ?? null,
        htrTimestamp: location.state.htrTimestamp || Date.now(),
      });
      setSaveExtra((prev) => ({
        ...prev,
        parcelNumber: htr.parcelNumber || htr.plotNumber || '',
        arrondissement: htr.arrondissement || htr.place || htr.registryCity || '',
        region: htr.region || '',
      }));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Handle inputs changes
  const handleInputChange = (e) => {
    const { id, value } = e.target;
    let finalValue = value;
    if (id === 'value') {
      finalValue = formatValue(value);
    }
    setFormData(prev => ({
      ...prev,
      [id]: finalValue
    }));
  };

  const loadSampleData = () => {
    setFormData(sampleData);
    toast.success(t('common.reset') + ' (Sample Data)');
  };

  const handleSaveModalChange = (e) => {
    const { name, value } = e.target;
    setSaveExtra((prev) => ({ ...prev, [name]: value }));
  };

  const handleGPS = () => {
    if (!navigator.geolocation) return toast.error('Geolocation not supported by this browser.');
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setSaveExtra((prev) => ({
          ...prev,
          gpsLat: pos.coords.latitude.toFixed(6),
          gpsLng: pos.coords.longitude.toFixed(6),
        }));
        setGpsLoading(false);
        toast.success(`GPS captured: ${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`);
      },
      () => {
        toast.error('Could not get GPS location. Please allow location access.');
        setGpsLoading(false);
      }
    );
  };

  const findRegionForDivision = (division) => {
    if (!division) return '';
    const needle = division.toLowerCase().replace(/[^a-z]/g, '');
    for (const [region, depts] of Object.entries(CAMEROON_DEPARTMENTS)) {
      if (depts.some(d => d.toLowerCase().replace(/[^a-z]/g, '').includes(needle) || needle.includes(d.toLowerCase().replace(/[^a-z]/g, '')))) {
        return region;
      }
    }
    return '';
  };

  const handleExtractFromImage = async (file) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) return toast.error('File too large. Maximum size is 10 MB.');

    setExtracting(true);
    setUploadedImagePreview(URL.createObjectURL(file));

    try {
      const fd = new FormData();
      fd.append('document', file);
      const { data } = await api.post('/htr/upload', fd);

      const htr = data.extractedData || {};
      const mapped = mapHtrToFormData(htr);
      setFormData(mapped);
      setOriginalHtrData(htr);
      setHtrFeedbackMeta({
        confidences: data.confidences || null,
        overallConfidence: data.overallConfidence ?? null,
        htrTimestamp: Date.now(),
      });

      if (data.imageUrl) {
        setHtrImageUrl(data.imageUrl);
        setHtrImageUrls([data.imageUrl]);
      }

      // Auto-detect region from extracted division
      const region = findRegionForDivision(mapped.division);
      if (region) setSelectedRegion(region);

      // Pre-fill save modal extras from HTR
      setSaveExtra(prev => ({
        ...prev,
        parcelNumber: htr.parcelNumber || htr.plotNumber || prev.parcelNumber,
        arrondissement: htr.arrondissement || htr.place || htr.registryCity || prev.arrondissement,
        region: region || htr.region || prev.region,
      }));

      toast.success(`✅ Extracted ${Object.values(mapped).filter(Boolean).length} fields from the image!`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to extract data from image.');
    } finally {
      setExtracting(false);
    }
  };

  const handleSaveAsLandTitle = async (e) => {
    e.preventDefault();
    if (!formData.certNo) return toast.error('Certificate No. (Title Number) is required in the form.');
    if (!formData.ownerName) return toast.error('Owner Name is required in the form.');

    setIsSaving(true);
    try {
      const payload = {
        titleNumber: formData.certNo,
        parcelNumber: saveExtra.parcelNumber,
        folioNumber: formData.folio || null,
        division: formData.division || null,
        landType: saveExtra.landType,
        ownerName: formData.ownerName,
        ownerNIN: saveExtra.ownerNIN,
        surfaceArea: parseFloat(String(formData.area).replace(/,/g, '')) || 0,
        locationDescription: saveExtra.locationDescription,
        arrondissement: saveExtra.arrondissement,
        region: saveExtra.region,
        landUseClassification: saveExtra.landUseClassification,
        registrationDate: saveExtra.registrationDate,
        acquisitionMode: saveExtra.acquisitionMode,
        gpsLat: saveExtra.gpsLat ? parseFloat(saveExtra.gpsLat) : undefined,
        gpsLng: saveExtra.gpsLng ? parseFloat(saveExtra.gpsLng) : undefined,
        technicalFileReference: formData.fileRef || formData.surveyPlan || null,
        imageUrl: htrImageUrl || null,
        htrValidated: Boolean(htrImageUrl),
        rawHtrOutput: {
          volumeNumber: formData.volume,
          referenceFileNumber: formData.fileRef,
          surveyPlanNumber: formData.surveyPlan,
          estimatedValue: formData.value,
          ownerProfession: formData.profession,
          ownerAddress: formData.address,
          birthPlace: formData.ownerBirth,
          northBoundary: formData.north,
          southBoundary: formData.south,
          eastBoundary: formData.east,
          westBoundary: formData.west,
          regionalBulletin: formData.bulletin,
        },
      };

      const { data } = await api.post('/land-titles', payload);
      toast.success('Land title created successfully!');

      // Record AI-vs-verified feedback (Character Error Rate) for documents that
      // went through HTR — fire-and-forget, never blocks the save flow.
      if (originalHtrData && htrImageUrl) {
        api.post('/htr/feedback', {
          documentType: 'land_title',
          imageUrl: htrImageUrl,
          originalValues: originalHtrData,
          finalValues: mapFormDataToHtrFields(formData),
          confidences: htrFeedbackMeta?.confidences || undefined,
          overallConfidence: htrFeedbackMeta?.overallConfidence ?? undefined,
          savedDocumentId: data._id || data.id,
          reviewDurationMs: htrFeedbackMeta?.htrTimestamp ? Date.now() - htrFeedbackMeta.htrTimestamp : undefined,
        }).then(({ data: fb }) => {
          if (fb.characterErrorRate != null) {
            toast.success(
              `AI reading accuracy for this document: ${Math.round((1 - fb.characterErrorRate) * 100)}% (CER ${(fb.characterErrorRate * 100).toFixed(1)}%)`,
              { duration: 6000 }
            );
          }
        }).catch(() => {});
      }

      setShowSaveModal(false);
      navigate(`/land-titles/${data._id || data.id}/template`);
    } catch (err) {
      const respData = err.response?.data;
      const msg = respData?.errors?.[0]?.msg || respData?.message;
      toast.error(msg || 'Failed to save land title.');
    } finally {
      setIsSaving(false);
    }
  };

  // Canvas drawing logic for Site Plan — tilted rectangle matching real Cameroon land certificate
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;

    ctx.clearRect(0, 0, w, h);

    // Plot dimensions and tilt angle (~24° clockwise, matching the real document)
    const cx = w * 0.47;
    const cy = h * 0.50;
    const pw = 200;
    const ph = 160;
    const angle = Math.PI / 7.5;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);

    // Compute the 4 corners: top-left, top-right, bottom-right, bottom-left
    const corners = [
      { x: cx + (-pw/2)*cos - (-ph/2)*sin, y: cy + (-pw/2)*sin + (-ph/2)*cos },
      { x: cx + ( pw/2)*cos - (-ph/2)*sin, y: cy + ( pw/2)*sin + (-ph/2)*cos },
      { x: cx + ( pw/2)*cos - ( ph/2)*sin, y: cy + ( pw/2)*sin + ( ph/2)*cos },
      { x: cx + (-pw/2)*cos - ( ph/2)*sin, y: cy + (-pw/2)*sin + ( ph/2)*cos },
    ];

    // Fill plot
    ctx.beginPath();
    ctx.moveTo(corners[0].x, corners[0].y);
    corners.slice(1).forEach(c => ctx.lineTo(c.x, c.y));
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,220,0.25)';
    ctx.fill();

    // Draw hatching strips on each side to mimic survey plan border markings
    const hatchSides = [
      [corners[0], corners[1]],
      [corners[1], corners[2]],
      [corners[2], corners[3]],
      [corners[3], corners[0]],
    ];
    ctx.save();
    hatchSides.forEach(([a, b]) => {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.sqrt(dx*dx + dy*dy);
      const ux = dx/len; const uy = dy/len;
      const nx2 = -uy; const ny2 = ux;
      const thick = 7;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(b.x + nx2*thick, b.y + ny2*thick);
      ctx.lineTo(a.x + nx2*thick, a.y + ny2*thick);
      ctx.closePath();
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      ctx.fill();
    });
    ctx.restore();

    // Main border
    ctx.beginPath();
    ctx.moveTo(corners[0].x, corners[0].y);
    corners.slice(1).forEach(c => ctx.lineTo(c.x, c.y));
    ctx.closePath();
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Corner arrows (survey markers)
    corners.forEach(c => {
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(c.x + 14*cos + 14*sin, c.y + 14*sin - 14*cos);
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(c.x, c.y, 3, 0, Math.PI*2);
      ctx.fillStyle = '#000';
      ctx.fill();
    });

    // Dimension labels on each side
    ctx.font = '11px "Times New Roman", serif';
    ctx.fillStyle = '#000';
    ctx.textAlign = 'center';
    const mids = [
      { x: (corners[0].x+corners[1].x)/2, y: (corners[0].y+corners[1].y)/2, label: `${Math.round(pw * 4.5)}m`, rotAngle: angle },
      { x: (corners[1].x+corners[2].x)/2, y: (corners[1].y+corners[2].y)/2, label: `${Math.round(ph * 4.5)}m`, rotAngle: angle - Math.PI/2 },
      { x: (corners[2].x+corners[3].x)/2, y: (corners[2].y+corners[3].y)/2, label: `${Math.round(pw * 4.5)}m`, rotAngle: angle },
      { x: (corners[3].x+corners[0].x)/2, y: (corners[3].y+corners[0].y)/2, label: `${Math.round(ph * 4.5)}m`, rotAngle: angle - Math.PI/2 },
    ];
    mids.forEach(({ x, y, label, rotAngle }) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rotAngle);
      ctx.fillText(label, 0, -6);
      ctx.restore();
    });

    // Boundary labels outside the plot sides
    ctx.font = 'bold 11px "Times New Roman", serif';
    ctx.fillStyle = '#000';
    const northMid = { x: (corners[0].x+corners[1].x)/2, y: (corners[0].y+corners[1].y)/2 };
    const southMid = { x: (corners[2].x+corners[3].x)/2, y: (corners[2].y+corners[3].y)/2 };
    const eastMid  = { x: (corners[1].x+corners[2].x)/2, y: (corners[1].y+corners[2].y)/2 };
    const westMid  = { x: (corners[3].x+corners[0].x)/2, y: (corners[3].y+corners[0].y)/2 };

    ctx.textAlign = 'center';
    ctx.fillText((formData.north || 'NORTH BOUNDARY').toUpperCase(), northMid.x, northMid.y - 22);
    ctx.fillText((formData.south || 'SOUTH BOUNDARY').toUpperCase(), southMid.x, southMid.y + 28);

    ctx.save();
    ctx.translate(eastMid.x + 26, eastMid.y);
    ctx.rotate(Math.PI / 2);
    ctx.fillText((formData.east || 'EAST BOUNDARY').toUpperCase(), 0, 0);
    ctx.restore();

    ctx.save();
    ctx.translate(westMid.x - 26, westMid.y);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText((formData.west || 'WEST BOUNDARY').toUpperCase(), 0, 0);
    ctx.restore();

    // Area label in center of plot
    ctx.font = 'bold 13px "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#000';
    ctx.fillText(`AREA OF PLOT = ${formData.area || '0'}m²`, cx, cy);

    // North arrow (top-right)
    const nx = w - 28;
    const ny = 28;
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(nx, ny - 20); ctx.lineTo(nx, ny + 20); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(nx, ny - 22); ctx.lineTo(nx - 6, ny - 8); ctx.lineTo(nx + 6, ny - 8); ctx.closePath();
    ctx.fillStyle = '#000'; ctx.fill();
    ctx.font = 'bold 11px "Times New Roman", serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#000'; ctx.fillText('N', nx, ny - 24);

    ctx.textBaseline = 'alphabetic';
  }, [formData]);

  // Print PDF generator
  // Opens the browser's native print dialog over the certificate pages
  // (already rendered with the final, verifier-confirmed data). Choosing
  // "Save as PDF" there produces a real, text-based PDF — sharper and more
  // reliable than rasterizing the DOM through html2canvas.
  const generatePDF = () => {
    if (compareMode) {
      toast.error('Switch back to the certificate preview before printing — exit "Compare with Original Photo" mode first.');
      return;
    }
    window.print();
  };

  const previewHeight = (1122.5 * 4 + 30 * 3) * zoom + 60;

  if (loading) {
    return <LoadingSpinner size="lg" className="py-20" />;
  }

  return (
    <div className="flex flex-col h-full bg-[#f1f5f9] -mx-4 -my-4 relative">
      <style>{`
        /* Core variables */
        :root {
          --cert-bg: #ffc0d4;
          --cert-ink: #000000;
          --cert-green: #000000;
          --cert-gold: #c69214;
        }

        /* Certificate A4 page definition */
        .cert-page {
          width: 210mm;
          height: 297mm;
          padding: 20mm;
          background-color: var(--cert-bg);
          color: var(--cert-ink);
          box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.25), 0 10px 10px -5px rgba(0, 0, 0, 0.2);
          position: relative;
          overflow: hidden;
          box-sizing: border-box;
          display: flex;
          flex-direction: column;
          z-index: 1;
        }

        /* Large crest watermark */
        .cert-page::after {
          content: '';
          position: absolute;
          top: 50%;
          left: 50%;
          width: 560px;
          height: 560px;
          transform: translate(-50%, -50%);
          background-image: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" opacity="0.1"><circle cx="50" cy="50" r="45" fill="none" stroke="%231c2541" stroke-width="1.5"/><path d="M30 30 C30 30, 35 25, 50 25 C65 25, 70 30, 70 30 C70 55, 65 75, 50 85 C35 75, 30 55, 30 30 Z" fill="none" stroke="%231c2541" stroke-width="1.5"/><line x1="20" y1="80" x2="80" y2="20" stroke="%231c2541" stroke-width="1.5" /><line x1="80" y1="80" x2="20" y2="20" stroke="%231c2541" stroke-width="1.5" /><polygon points="50,40 52,45 57,45 53,48 55,53 50,50 45,53 47,48 43,45 48,45" fill="%231c2541"/></svg>');
          background-size: contain;
          background-repeat: no-repeat;
          pointer-events: none;
          z-index: 0;
        }

        .cert-page-border {
          position: absolute;
          top: 10mm;
          left: 10mm;
          right: 10mm;
          bottom: 10mm;
          border: 4px double var(--cert-green);
          pointer-events: none;
          z-index: 10;
        }

        .cert-page-border::before {
          content: '';
          position: absolute;
          top: 3px;
          left: 3px;
          right: 3px;
          bottom: 3px;
          border: 1px solid var(--cert-green);
        }

        .cert-page-content {
          position: relative;
          height: 100%;
          display: flex;
          flex-direction: column;
          z-index: 2;
        }

        /* Custom Typewriter style text */
        .typewriter-text {
          font-family: 'Courier Prime', 'Courier New', monospace;
          font-weight: 700;
          color: #1e3a8a;
          background-color: rgba(239, 246, 255, 0.7);
          padding: 0 4px;
          text-decoration: underline dotted #94a3b8;
          word-break: break-word;
        }

        .font-huge {
          font-size: 26px;
        }

        .font-large {
          font-size: 18px;
        }

        /* Cover layout */
        .header-republic {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 20px;
          font-family: 'EB Garamond', serif;
          text-align: center;
          line-height: 1.3;
        }

        .header-republic strong {
          font-size: 15px;
          letter-spacing: 0.05em;
        }

        .sub-hdr {
          font-size: 11px;
          font-style: italic;
        }

        .divider-line {
          height: 1.5px;
          background: linear-gradient(to right, transparent, var(--cert-gold), transparent);
          margin: 15px 0;
        }

        .ministry-title {
          text-align: center;
          font-family: 'EB Garamond', serif;
          font-size: 13px;
          margin-bottom: 15px;
          line-height: 1.4;
        }

        .fr-label {
          display: block;
          font-size: 11px;
          font-style: italic;
          color: #475569;
        }

        .land-registry-office {
          text-align: center;
          font-family: 'EB Garamond', serif;
          font-size: 14px;
          margin-bottom: 40px;
        }

        .main-title-container {
          text-align: center;
          margin: 40px 0;
          display: flex;
          flex-direction: column;
          align-items: center;
        }

        .main-title {
          font-family: 'EB Garamond', serif;
          font-size: 32px;
          font-weight: 800;
          letter-spacing: 0.05em;
          color: var(--cert-green);
        }

        .main-subtitle {
          font-family: 'EB Garamond', serif;
          font-size: 20px;
          font-style: italic;
          margin-bottom: 30px;
          color: #334155;
        }

        .cert-number-box {
          border: 3px double var(--cert-gold);
          padding: 12px 24px;
          background-color: #ffffff;
          font-size: 20px;
          font-weight: 700;
          box-shadow: inset 0 2px 4px rgba(0,0,0,0.05);
          border-radius: 4px;
        }

        .register-details-grid {
          margin: 40px auto;
          width: 90%;
          border-top: 1px solid #cbd5e1;
          border-bottom: 1px solid #cbd5e1;
          padding: 20px 0;
          display: flex;
          flex-direction: column;
          gap: 15px;
        }

        .detail-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          font-size: 13px;
        }

        .detail-row .label {
          font-weight: 700;
          width: 120px;
        }

        .detail-row .label-right {
          text-align: right;
          font-style: italic;
          color: #64748b;
          width: 120px;
        }

        .cover-footer {
          margin-top: auto;
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          padding-bottom: 10px;
        }

        .signature-block {
          text-align: center;
          font-size: 12px;
          width: 200px;
        }

        .signature-space {
          height: 60px;
          position: relative;
        }

        .signature-name {
          border-top: 1px solid #94a3b8;
          padding-top: 4px;
          font-size: 11px;
        }

        /* STAMP */
        .stamp-placeholder {
          position: relative;
          width: 120px;
          height: 120px;
        }

        .stamp-container {
          position: absolute;
          top: -10px;
          left: 0;
          width: 120px;
          height: 120px;
          pointer-events: none;
        }

        /* ABSTRACT PAGE STYLES */
        .page-header {
          text-align: center;
          margin-bottom: 20px;
          font-family: 'EB Garamond', serif;
        }

        .page-header h2 {
          font-size: 20px;
          color: var(--cert-green);
          letter-spacing: 0.05em;
        }

        .page-header h3 {
          font-size: 14px;
          font-style: italic;
          color: #475569;
        }

        .intro-paragraph {
          font-size: 12px;
          line-height: 1.6;
          margin-bottom: 15px;
          text-align: justify;
        }

        .abstract-table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 20px;
        }

        .abstract-table td {
          padding: 6px 10px;
          border-bottom: 1.5px dotted #cbd5e1;
          font-size: 12px;
          vertical-align: middle;
        }

        .tbl-label {
          width: 240px;
          font-family: 'EB Garamond', serif;
          font-weight: 700;
          color: var(--cert-ink);
        }

        .tbl-value {
          font-family: 'Courier Prime', monospace;
        }

        .boundaries-section {
          background-color: rgba(241, 245, 249, 0.5);
          border: 1px solid #cbd5e1;
          border-radius: 6px;
          padding: 12px;
          margin-bottom: 15px;
        }

        .section-title {
          font-family: 'EB Garamond', serif;
          font-size: 12px;
          font-weight: 700;
          border-bottom: 1px solid #cbd5e1;
          padding-bottom: 4px;
          margin-bottom: 10px;
          text-align: center;
        }

        .boundaries-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 10px;
        }

        .boundary-cell {
          font-size: 11px;
          line-height: 1.4;
        }

        .declaration-text {
          font-size: 11px;
          line-height: 1.4;
          text-align: justify;
          color: #334155;
        }

        .page-footer {
          margin-top: auto;
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
        }

        /* PURPOSE PAGE */
        .section-subtitle {
          font-family: 'EB Garamond', serif;
          font-size: 14px;
          font-weight: 700;
          color: var(--cert-green);
          margin: 15px 0 6px;
        }

        .body-text {
          font-size: 12px;
          line-height: 1.6;
          text-align: justify;
          margin-bottom: 10px;
        }

        .legal-list {
          margin-left: 24px;
          font-size: 12px;
          line-height: 1.6;
          margin-bottom: 15px;
        }

        .legal-list li {
          margin-bottom: 6px;
        }

        /* SITE PLAN */
        .for-owner {
          font-size: 13px;
          margin-top: 6px;
          text-align: center;
        }

        .canvas-container {
          margin: 15px auto;
          border: 1px solid #cbd5e1;
          background-color: #ffffff;
          width: 500px;
          height: 400px;
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
          border-radius: 4px;
        }

        .siteplan-details {
          margin-top: 10px;
        }

        .surveyor-cert {
          border-top: 1.5px dotted #cbd5e1;
          padding-top: 10px;
          font-size: 11px;
          line-height: 1.5;
        }

        .cert-statement {
          margin-top: 4px;
          text-align: justify;
        }

        .survey-table {
          width: 100%;
          margin-top: 10px;
          font-size: 11px;
          border-collapse: collapse;
        }

        .survey-table td {
          border: 1px solid #cbd5e1;
          padding: 6px 10px;
          width: 50%;
        }

        /* Zero page margins so the browser has no room to draw its default
           print header/footer (date, page title, URL, page number). */
        @page {
          size: A4 portrait;
          margin: 0;
        }

        /* Printing overrides */
        @media print {
          * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }

          body {
            background-color: #ffffff !important;
            overflow: visible !important;
            height: auto !important;
            margin: 0 !important;
            padding: 0 !important;
          }

          .app-header, .form-panel, .zoom-controls, .no-print {
            display: none !important;
          }

          /* The whole page also sits inside the app's global Layout shell
             (top navbar + green nav sidebar + a height-constrained,
             scrollable <main>) — without resetting those too, printing was
             clipped to a single viewport-height "page" of content. */
          .layout-shell {
            display: block !important;
            height: auto !important;
            overflow: visible !important;
          }

          .layout-main {
            overflow: visible !important;
            height: auto !important;
            padding: 0 !important;
          }

          .app-content {
            display: block !important;
            overflow: visible !important;
            padding: 0 !important;
            margin: 0 !important;
          }

          .preview-panel {
            background-color: #ffffff !important;
            padding: 0 !important;
            margin: 0 !important;
            overflow: visible !important;
            display: block !important;
            width: 100% !important;
            height: auto !important;
          }

          /* Reset the zoom so pages print at 100% scale */
          .cert-height-wrapper {
            height: auto !important;
            display: block !important;
          }

          .cert-zoom-wrapper {
            transform: none !important;
            display: block !important;
            gap: 0 !important;
          }

          .cert-page {
            box-shadow: none !important;
            margin: 0 !important;
            page-break-after: always !important;
            page-break-inside: avoid !important;
            border: none !important;
            overflow: visible !important;
            width: 210mm !important;
            height: 297mm !important;
            /* Tighter margin frees up room for the larger text below
               without pushing content past the physical page. */
            padding: 12mm !important;
          }

          .cert-page:last-child {
            page-break-after: avoid !important;
          }

          /* Scale up all text so the printed/PDF certificate reads clearly
             and the content fills the page instead of clustering at the top
             with a large blank gap — zoom affects layout (unlike transform),
             so spacing and margins grow proportionally too, not just glyphs. */
          .cert-page-content {
            zoom: 1.35;
          }

          .cert-page-border {
            display: none !important;
          }
        }
      `}</style>

      {/* App Header */}
      <header className="app-header bg-[#0f172a] text-white px-6 py-3.5 flex justify-between items-center border-b-4 border-[#c69214] z-10">
        <div className="text-lg font-bold flex items-center gap-2.5">
          <svg width="24" height="24" viewBox="0 0 24 24" className="fill-[#fecb00]">
            <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm0 6c1.66 0 3 1.34 3 3s-1.34 3-3 3-3-1.34-3-3 1.34-3 3-3zm-4 11c0-2.21 1.79-4 4-4s4 1.79 4 4v.2C14.75 18.75 13.43 19 12 19s-2.75-.25-4-.8v-.2z"/>
          </svg>
          {t('certGenerator.title')}
        </div>
        <div className="flex gap-3 items-center">
          <button
            className="bg-slate-700 hover:bg-slate-600 font-semibold text-sm px-4 py-2 rounded-lg flex items-center gap-2 transition"
            onClick={() => navigate('/land-titles')}
          >
            ← Back
          </button>
          <button
            className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 font-semibold text-sm px-4 py-2 rounded-lg flex items-center gap-2 transition"
            onClick={generatePDF}
            title={t('certGenerator.printCertificate')}
          >
            📥 {t('certGenerator.generatePdf')}
          </button>
          {htrImageUrls.length > 0 && (
            <button
              className={`font-semibold text-sm px-4 py-2 rounded-lg flex items-center gap-2 transition ${
                compareMode ? 'bg-amber-500 hover:bg-amber-600 text-slate-900' : 'bg-slate-700 hover:bg-slate-600'
              }`}
              onClick={() => setCompareMode((v) => !v)}
              title="Compare the extracted fields against the original scanned document"
            >
              🔍 {compareMode ? 'Back to Certificate Preview' : 'Compare with Original Photo'}
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <div className="app-content flex flex-1 overflow-hidden h-[calc(100vh-64px)]">
        {/* Left Form Panel */}
        <aside className="form-panel w-[450px] bg-[#1e293b] text-slate-200 overflow-y-auto border-r border-[#334155] flex flex-col">
          <div className="px-5 py-4 border-b border-[#334155]">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
              {t('certGenerator.sidebarTitle')}
            </h2>
          </div>
          
          <div className="p-5 flex flex-col gap-4">

            {/* Section 1: Registry details */}
            <div className="bg-[#0f172a] border border-[#334155] rounded-lg overflow-hidden">
              <div className="px-4 py-3 bg-[#1e293b] text-xs font-bold tracking-wider uppercase flex justify-between items-center cursor-pointer select-none" onClick={() => toggleSection('registry')}>
                {t('certGenerator.registryInfo')}
                <span>{expandedSections.registry ? '▼' : '▲'}</span>
              </div>
              {expandedSections.registry && (
                <div className="p-4 flex flex-col gap-3.5">

                  {/* Certificate No from Abstract Number */}
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="certNo" className="text-xs font-semibold text-slate-400">
                      Certificate N° <span className="text-slate-500 font-normal">(from Abstract Number)</span>
                    </label>
                    <input type="text" id="certNo" value={formData.certNo} onChange={handleInputChange} placeholder="e.g. 6335114" className="px-3 py-2 text-sm rounded border border-slate-600 bg-slate-800 text-white outline-none focus:border-blue-400 transition" />
                  </div>

                  {/* Region dropdown */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-400">Region</label>
                    <select
                      value={selectedRegion}
                      onChange={(e) => {
                        setSelectedRegion(e.target.value);
                        setFormData(prev => ({ ...prev, division: '' }));
                        setSaveExtra(prev => ({ ...prev, region: e.target.value }));
                      }}
                      className="px-3 py-2 text-sm rounded border border-slate-600 bg-slate-800 text-white outline-none focus:border-blue-400 transition"
                    >
                      <option value="">— Select Region —</option>
                      {Object.keys(CAMEROON_DEPARTMENTS).map(r => (
                        <option key={r} value={r}>{r}</option>
                      ))}
                    </select>
                  </div>

                  {/* Department (division) — filtered by region */}
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="division" className="text-xs font-semibold text-slate-400">Department / Division</label>
                    {selectedRegion ? (
                      <select
                        id="division"
                        value={formData.division}
                        onChange={handleInputChange}
                        className="px-3 py-2 text-sm rounded border border-slate-600 bg-slate-800 text-white outline-none focus:border-blue-400 transition"
                      >
                        <option value="">— Select Department —</option>
                        {(CAMEROON_DEPARTMENTS[selectedRegion] || []).map(dep => (
                          <option key={dep} value={dep}>{dep}</option>
                        ))}
                      </select>
                    ) : (
                      <input type="text" id="division" value={formData.division} onChange={handleInputChange} placeholder="Select a region first" className="px-3 py-2 text-sm rounded border border-slate-600 bg-slate-800 text-white outline-none focus:border-blue-400 transition" />
                    )}
                  </div>

                  {/* Volume / Folio side by side */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="volume" className="text-xs font-semibold text-slate-400">{t('certGenerator.fields.volume')}</label>
                      <input type="text" id="volume" value={formData.volume} onChange={handleInputChange} className="px-3 py-2 text-sm rounded border border-slate-600 bg-slate-800 text-white outline-none focus:border-blue-400 transition" />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="folio" className="text-xs font-semibold text-slate-400">{t('certGenerator.fields.folio')}</label>
                      <input type="text" id="folio" value={formData.folio} onChange={handleInputChange} className="px-3 py-2 text-sm rounded border border-slate-600 bg-slate-800 text-white outline-none focus:border-blue-400 transition" />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="fileRef" className="text-xs font-semibold text-slate-400">{t('certGenerator.fields.fileRef')}</label>
                    <input type="text" id="fileRef" value={formData.fileRef} onChange={handleInputChange} className="px-3 py-2 text-sm rounded border border-slate-600 bg-slate-800 text-white outline-none focus:border-blue-400 transition" />
                  </div>

                  {/* Application Date with calendar icon */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-400">{t('certGenerator.fields.appDate')}</label>
                    <div className="relative">
                      <input type="text" id="appDate" value={formData.appDate} onChange={handleInputChange} placeholder="e.g. 10th April 2015" className="w-full px-3 py-2 pr-10 text-sm rounded border border-slate-600 bg-slate-800 text-white outline-none focus:border-blue-400 transition" />
                      <button type="button" onClick={() => appDateRef.current?.showPicker()} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-400 transition" title="Pick date">
                        📅
                      </button>
                      <input ref={appDateRef} type="date" className="absolute opacity-0 w-0 h-0 pointer-events-none" onChange={(e) => setFormData(prev => ({ ...prev, appDate: formatDateNice(e.target.value) }))} />
                    </div>
                  </div>

                  {/* Visa Date with calendar icon */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-400">{t('certGenerator.fields.visaDate')}</label>
                    <div className="relative">
                      <input type="text" id="visaDate" value={formData.visaDate} onChange={handleInputChange} placeholder="e.g. 26th July 2015" className="w-full px-3 py-2 pr-10 text-sm rounded border border-slate-600 bg-slate-800 text-white outline-none focus:border-blue-400 transition" />
                      <button type="button" onClick={() => visaDateRef.current?.showPicker()} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-400 transition" title="Pick date">
                        📅
                      </button>
                      <input ref={visaDateRef} type="date" className="absolute opacity-0 w-0 h-0 pointer-events-none" onChange={(e) => setFormData(prev => ({ ...prev, visaDate: formatDateNice(e.target.value) }))} />
                    </div>
                  </div>

                </div>
              )}
            </div>

            {/* Section 2: Owner profile */}
            <div className="bg-[#0f172a] border border-[#334155] rounded-lg overflow-hidden">
              <div className="px-4 py-3 bg-[#1e293b] text-xs font-bold tracking-wider uppercase flex justify-between items-center cursor-pointer select-none" onClick={() => toggleSection('owner')}>
                {t('certGenerator.ownerProfile')}
                <span>{expandedSections.owner ? '▼' : '▲'}</span>
              </div>
              {expandedSections.owner && (
                <div className="p-4 flex flex-col gap-3.5">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="ownerName" className="text-xs font-semibold text-slate-400">{t('certGenerator.fields.ownerName')}</label>
                    <input type="text" id="ownerName" value={formData.ownerName} onChange={handleInputChange} className="px-3 py-2 text-sm rounded border border-slate-600 bg-slate-800 text-white outline-none focus:border-blue-400 transition" />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="ownerBirth" className="text-xs font-semibold text-slate-400">{t('certGenerator.fields.ownerBirth')}</label>
                    <input type="text" id="ownerBirth" value={formData.ownerBirth} onChange={handleInputChange} placeholder="e.g. 1957 at BAMUNKA" className="px-3 py-2 text-sm rounded border border-slate-600 bg-slate-800 text-white outline-none focus:border-blue-400 transition" />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="profession" className="text-xs font-semibold text-slate-400">{t('certGenerator.fields.profession')}</label>
                    <input type="text" id="profession" value={formData.profession} onChange={handleInputChange} className="px-3 py-2 text-sm rounded border border-slate-600 bg-slate-800 text-white outline-none focus:border-blue-400 transition" />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="address" className="text-xs font-semibold text-slate-400">{t('certGenerator.fields.address')}</label>
                    <input type="text" id="address" value={formData.address} onChange={handleInputChange} className="px-3 py-2 text-sm rounded border border-slate-600 bg-slate-800 text-white outline-none focus:border-blue-400 transition" />
                  </div>
                </div>
              )}
            </div>

            {/* Section 3: Land details */}
            <div className="bg-[#0f172a] border border-[#334155] rounded-lg overflow-hidden">
              <div className="px-4 py-3 bg-[#1e293b] text-xs font-bold tracking-wider uppercase flex justify-between items-center cursor-pointer select-none" onClick={() => toggleSection('property')}>
                {t('certGenerator.propertySpecs')}
                <span>{expandedSections.property ? '▼' : '▲'}</span>
              </div>
              {expandedSections.property && (
                <div className="p-4 flex flex-col gap-3.5">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="surveyPlan" className="text-xs font-semibold text-slate-400">{t('certGenerator.fields.surveyPlan')}</label>
                    <input type="text" id="surveyPlan" value={formData.surveyPlan} onChange={handleInputChange} className="px-3 py-2 text-sm rounded border border-slate-600 bg-slate-800 text-white outline-none focus:border-blue-400 transition" />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="area" className="text-xs font-semibold text-slate-400">{t('certGenerator.fields.area')} (m²)</label>
                    <input type="number" id="area" value={formData.area} onChange={handleInputChange} className="px-3 py-2 text-sm rounded border border-slate-600 bg-slate-800 text-white outline-none focus:border-blue-400 transition" />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="value" className="text-xs font-semibold text-slate-400">{t('certGenerator.fields.value')} (FCFA)</label>
                    <input type="text" id="value" value={formData.value} onChange={handleInputChange} className="px-3 py-2 text-sm rounded border border-slate-600 bg-slate-800 text-white outline-none focus:border-blue-400 transition" />
                  </div>
                  {/* Occupation Date with calendar icon */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-400">{t('certGenerator.fields.occDate')}</label>
                    <div className="relative">
                      <input type="text" id="occDate" value={formData.occDate} onChange={handleInputChange} placeholder="e.g. 18/07/2014" className="w-full px-3 py-2 pr-10 text-sm rounded border border-slate-600 bg-slate-800 text-white outline-none focus:border-blue-400 transition" />
                      <button type="button" onClick={() => occDateRef.current?.showPicker()} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-400 transition" title="Pick date">
                        📅
                      </button>
                      <input ref={occDateRef} type="date" className="absolute opacity-0 w-0 h-0 pointer-events-none" onChange={(e) => setFormData(prev => ({ ...prev, occDate: e.target.value ? new Date(e.target.value + 'T00:00:00').toLocaleDateString('en-GB') : '' }))} />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Section 4: Boundaries */}
            <div className="bg-[#0f172a] border border-[#334155] rounded-lg overflow-hidden">
              <div className="px-4 py-3 bg-[#1e293b] text-xs font-bold tracking-wider uppercase flex justify-between items-center cursor-pointer select-none" onClick={() => toggleSection('boundaries')}>
                {t('certGenerator.boundariesBulletin')}
                <span>{expandedSections.boundaries ? '▼' : '▲'}</span>
              </div>
              {expandedSections.boundaries && (
                <div className="p-4 flex flex-col gap-3.5">
                  {['north','south','east','west'].map(dir => (
                    <div key={dir} className="flex flex-col gap-1.5">
                      <label htmlFor={dir} className="text-xs font-semibold text-slate-400">{t(`certGenerator.fields.${dir}`)}</label>
                      <input type="text" id={dir} value={formData[dir]} onChange={handleInputChange} className="px-3 py-2 text-sm rounded border border-slate-600 bg-slate-800 text-white outline-none focus:border-blue-400 transition" />
                    </div>
                  ))}
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="bulletin" className="text-xs font-semibold text-slate-400">{t('certGenerator.fields.bulletin')}</label>
                    <input type="text" id="bulletin" value={formData.bulletin} onChange={handleInputChange} className="px-3 py-2 text-sm rounded border border-slate-600 bg-slate-800 text-white outline-none focus:border-blue-400 transition" />
                  </div>
                </div>
              )}
            </div>

            {/* Bottom action buttons */}
            <div className="flex flex-col gap-2 pt-2 pb-4">
              <button
                onClick={handleGPS}
                disabled={gpsLoading}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-sm font-semibold transition"
              >
                {gpsLoading ? '⏳ Locating…' : '📍 Auto-fill GPS Location'}
              </button>
              {!id ? (
                <button
                  onClick={() => setShowSaveModal(true)}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-white text-sm font-semibold transition"
                >
                  💾 Save as Land Title
                </button>
              ) : (
                <button
                  onClick={async () => {
                    try {
                      await api.put(`/land-titles/${id}`, {
                        titleNumber: formData.certNo,
                        division: formData.division,
                        folioNumber: formData.folio,
                        surfaceArea: parseFloat(formData.area) || undefined,
                        ownerName: formData.ownerName,
                        technicalFileReference: formData.fileRef || formData.surveyPlan,
                        rawHtrOutput: {
                          volumeNumber: formData.volume,
                          referenceFileNumber: formData.fileRef,
                          surveyPlanNumber: formData.surveyPlan,
                          estimatedValue: formData.value,
                          ownerProfession: formData.profession,
                          ownerAddress: formData.address,
                          birthPlace: formData.ownerBirth,
                          northBoundary: formData.north,
                          southBoundary: formData.south,
                          eastBoundary: formData.east,
                          westBoundary: formData.west,
                          regionalBulletin: formData.bulletin,
                        },
                      });
                      toast.success('Changes saved successfully!');
                    } catch (err) {
                      toast.error(err.response?.data?.message || 'Failed to save changes.');
                    }
                  }}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition"
                >
                  💾 Save Changes
                </button>
              )}
            </div>

          </div>
        </aside>

        {/* Right Live Preview Area */}
        <section className="preview-panel flex-1 overflow-auto p-10 flex flex-col items-center bg-[#cbd5e1] relative">

          {/* Zoom Slider — certificate preview only */}
          {!compareMode && (
            <div className="zoom-controls fixed bottom-6 right-6 bg-slate-900/90 backdrop-blur-sm text-white px-4 py-2.5 rounded-full flex items-center gap-3 shadow-xl z-50">
              <span className="text-xs font-medium text-slate-300">{t('certGenerator.zoom')}</span>
              <input
                type="range"
                min="0.4"
                max="1.2"
                step="0.05"
                value={zoom}
                onChange={(e) => setZoom(parseFloat(e.target.value))}
                className="w-24 cursor-pointer accent-[#FCD116]"
              />
              <span className="text-xs font-bold min-w-[32px] text-right">{Math.round(zoom * 100)}%</span>
            </div>
          )}

          {compareMode ? (
            /* ── Original Document Viewer — compare extracted fields against the source scan ── */
            <div className="w-full max-w-4xl flex flex-col items-center gap-4">
              <div className="w-full bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 text-sm text-amber-900 flex items-center gap-2">
                ℹ️ Check each field in the left panel against the original document below before saving.
              </div>
              {htrImageUrls.length > 1 && (
                <div className="flex gap-2 flex-wrap justify-center">
                  {htrImageUrls.map((url, idx) => (
                    <button
                      key={url + idx}
                      onClick={() => setCompareActivePage(idx)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                        compareActivePage === idx ? 'bg-amber-500 text-slate-900' : 'bg-slate-700 text-slate-200 hover:bg-slate-600'
                      }`}
                    >
                      Page {idx + 1}
                    </button>
                  ))}
                </div>
              )}
              <div className="w-full bg-white rounded-lg shadow-xl border border-slate-300 overflow-auto max-h-[calc(100vh-260px)]">
                <img
                  src={htrImageUrls[compareActivePage] || htrImageUrl}
                  alt={`Original scanned document, page ${compareActivePage + 1}`}
                  className="w-full h-auto object-contain"
                />
              </div>
            </div>
          ) : (
          /* Scale wrapper */
          <div className="cert-height-wrapper w-full flex flex-col items-center transition-all duration-200" style={{ height: `${previewHeight}px` }}>
            <div
              className="cert-zoom-wrapper flex flex-col gap-8 origin-top"
              style={{ transform: `scale(${zoom})` }}
            >
              {/* PAGE 1: COVER */}
              <article className="cert-page" id="page-cover">
                <div className="cert-page-border"></div>
                <div className="cert-page-content" style={{ fontFamily: '"Times New Roman", Times, serif', fontSize: '12px', display: 'flex', flexDirection: 'column', height: '100%' }}>

                  {/* Bilingual header row */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '4px' }}>
                    <div style={{ textAlign: 'center', lineHeight: '1.5', flex: 1 }}>
                      <div style={{ fontWeight: 'bold', fontSize: '12px', letterSpacing: '0.04em', textTransform: 'uppercase' }}>REPUBLIC OF CAMEROON</div>
                      <div style={{ fontStyle: 'italic', fontSize: '10px' }}>Peace - Work - Fatherland</div>
                    </div>
                    <div style={{ flex: '0 0 68px', textAlign: 'center' }}>
                      <svg width="60" height="60" viewBox="0 0 100 100">
                        <path d="M30 30 C30 30, 35 25, 50 25 C65 25, 70 30, 70 30 C70 55, 65 75, 50 85 C35 75, 30 55, 30 30 Z" fill="none" stroke="#000" strokeWidth="2"/>
                        <clipPath id="shieldClipCov">
                          <path d="M30 30 C30 30, 35 25, 50 25 C65 25, 70 30, 70 30 C70 55, 65 75, 50 85 C35 75, 30 55, 30 30 Z"/>
                        </clipPath>
                        <rect x="0" y="0" width="43" height="100" fill="#007a5e" clipPath="url(#shieldClipCov)"/>
                        <rect x="43" y="0" width="14" height="100" fill="#ce1126" clipPath="url(#shieldClipCov)"/>
                        <rect x="57" y="0" width="43" height="100" fill="#fecb00" clipPath="url(#shieldClipCov)"/>
                        <polygon points="50,38 52,44 58,44 53,48 55,54 50,50 45,54 47,48 42,44 48,44" fill="#fecb00"/>
                      </svg>
                    </div>
                    <div style={{ textAlign: 'center', lineHeight: '1.5', flex: 1 }}>
                      <div style={{ fontWeight: 'bold', fontSize: '12px', letterSpacing: '0.04em', textTransform: 'uppercase' }}>REPUBLIQUE DU CAMEROUN</div>
                      <div style={{ fontStyle: 'italic', fontSize: '10px' }}>Paix - Travail - Patrie</div>
                    </div>
                  </div>

                  {/* Double divider */}
                  <div style={{ height: '2px', background: '#000', margin: '3px 0 1px' }}></div>
                  <div style={{ height: '1px', background: '#000', margin: '0 0 6px' }}></div>

                  {/* Ministry name + top-right red stamp */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '6px' }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ textAlign: 'center', fontSize: '11px', lineHeight: '1.5', fontWeight: 'bold', textTransform: 'uppercase' }}>
                        MINISTRY OF STATE PROPERTY, SURVEYS AND LAND TENURE
                      </div>
                      <div style={{ textAlign: 'center', fontSize: '10px', fontStyle: 'italic', fontWeight: 'normal' }}>
                        Ministère des Domaines, du Cadastre et des Affaires Foncières
                      </div>
                      <div style={{ height: '1px', background: '#000', margin: '5px 30px' }}></div>
                      <div style={{ textAlign: 'center', fontSize: '11px', fontWeight: 'bold', textTransform: 'uppercase', marginBottom: '2px' }}>
                        CONSERVATION FONCIERE DU DEPARTEMENT DU
                      </div>
                      <div style={{ textAlign: 'center' }}>
                        <span style={{ borderBottom: '1px dotted #000', minWidth: '200px', display: 'inline-block', fontFamily: '"Courier New", monospace', fontWeight: 'bold', fontSize: '13px', letterSpacing: '0.1em', paddingBottom: '1px' }}>
                          {formData.division ? `  ${formData.division}  ` : '                    '}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Double divider */}
                  <div style={{ height: '2px', background: '#000', margin: '2px 0 1px' }}></div>
                  <div style={{ height: '1px', background: '#000', margin: '0 0 10px' }}></div>

                  {/* Main title block */}
                  <div style={{ textAlign: 'center', margin: '8px 0' }}>
                    <div style={{ fontSize: '24px', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.04em', lineHeight: '1.2' }}>
                      COPIE DU TITRE FONCIER
                    </div>
                    <div style={{ fontSize: '20px', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '0.04em', lineHeight: '1.2', marginTop: '3px' }}>
                      COPY OF LAND CERTIFICATE
                    </div>
                  </div>

                  {/* Certificate number on dotted line */}
                  <div style={{ textAlign: 'center', margin: '14px 0', fontSize: '15px' }}>
                    <span style={{ fontWeight: 'bold' }}>N°</span>{' '}
                    <span style={{ borderBottom: '1px dotted #000', minWidth: '180px', display: 'inline-block', fontFamily: '"Courier New", monospace', fontWeight: 'bold', fontSize: '22px', letterSpacing: '0.1em', paddingBottom: '1px' }}>
                      {formData.certNo ? ` ${formData.certNo} ` : '                    '}
                    </span>
                  </div>

                  {/* Entered in the land register */}
                  <div style={{ textAlign: 'center', fontSize: '12px', margin: '6px 0', lineHeight: '2.2' }}>
                    <div style={{ fontWeight: 'bold', textTransform: 'uppercase' }}>
                      INSERE AU LIVRE FONCIER / ENTERED IN THE LAND REGISTER
                    </div>
                    <div>
                      DU DEPARTEMENT DU{' '}
                      <span style={{ borderBottom: '1px dotted #000', minWidth: '90px', display: 'inline-block', fontFamily: '"Courier New", monospace', fontWeight: 'bold' }}>
                        {formData.division ? ` ${formData.division} ` : '          '}
                      </span>
                      {' '}/ OF THE DIVISION OF{' '}
                      <span style={{ borderBottom: '1px dotted #000', minWidth: '80px', display: 'inline-block', fontFamily: '"Courier New", monospace', fontWeight: 'bold' }}>
                        {formData.division ? ` ${formData.division} ` : '         '}
                      </span>
                    </div>
                    <div>
                      <strong>VOL.</strong>{' '}
                      <span style={{ borderBottom: '1px dotted #000', minWidth: '60px', display: 'inline-block', fontFamily: '"Courier New", monospace', fontWeight: 'bold' }}>
                        {formData.volume ? ` ${formData.volume} ` : '       '}
                      </span>
                      {'  '}<strong>F°</strong>{' '}
                      <span style={{ borderBottom: '1px dotted #000', minWidth: '60px', display: 'inline-block', fontFamily: '"Courier New", monospace', fontWeight: 'bold' }}>
                        {formData.folio ? ` ${formData.folio} ` : '       '}
                      </span>
                    </div>
                  </div>

                  <div style={{ flex: 1 }}></div>

                  {/* Footer: Imprimerie + signature */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', paddingTop: '8px' }}>
                    <div style={{ textAlign: 'center', fontSize: '9px', color: '#444', alignSelf: 'flex-end', paddingBottom: '4px' }}>
                      Imprimerie Nationale Yaoundé
                    </div>
                    <div style={{ textAlign: 'center', fontSize: '11px', width: '175px' }}>
                      <div style={{ fontWeight: 'bold', fontSize: '10px', textTransform: 'uppercase' }}>
                        Le Conservateur Foncier /<br/>The Land Registrar
                      </div>
                      <div style={{ height: '48px' }}></div>
                      <div style={{ borderTop: '1px solid #000', paddingTop: '3px', fontFamily: '"Courier New", monospace', fontSize: '10px', fontWeight: 'bold' }}>
                        NDUMBE SHADRACK
                      </div>
                    </div>
                  </div>
                </div>
              </article>

              {/* PAGE 2: ABSTRACT */}
              <article className="cert-page" id="page-abstract">
                <div className="cert-page-border"></div>
                <div className="cert-page-content" style={{ fontFamily: '"Times New Roman", Times, serif', fontSize: '11px', lineHeight: '1.5', display: 'flex', flexDirection: 'column', height: '100%' }}>

                  {/* 3-column top row */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid #000', paddingBottom: '5px', marginBottom: '5px' }}>
                    <div style={{ flex: 1, fontSize: '10px', lineHeight: '1.5' }}>
                      <div style={{ fontWeight: 'bold', textTransform: 'uppercase' }}>BUREAU DE / OFFICE OF</div>
                      <div style={{ fontFamily: '"Courier New", monospace', fontWeight: 'bold', fontSize: '11px' }}>{formData.division || '...........'}</div>
                    </div>
                    <div style={{ flex: 1.4, textAlign: 'center', lineHeight: '1.5' }}>
                      <div style={{ fontWeight: 'bold', fontSize: '12px', textTransform: 'uppercase' }}>REPUBLIQUE DU CAMEROUN</div>
                      <div style={{ fontStyle: 'italic', fontSize: '10px' }}>Paix - Travail - Patrie</div>
                      <div style={{ fontWeight: 'bold', fontSize: '11px', textTransform: 'uppercase' }}>REPUBLIC OF CAMEROON</div>
                      <div style={{ fontStyle: 'italic', fontSize: '10px' }}>Peace - Work - Fatherland</div>
                    </div>
                    <div style={{ flex: 1 }}></div>
                  </div>

                  {/* DEPOT row */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px', fontSize: '10px', marginBottom: '4px', alignItems: 'baseline' }}>
                    <span><strong>DEPOT :</strong></span>
                    <span style={{ borderBottom: '1px dotted #000', minWidth: '90px', fontFamily: '"Courier New", monospace', display: 'inline-block', paddingBottom: '1px' }}>{formData.appDate || '                    '}</span>
                    <span style={{ marginLeft: '10px' }}><strong>LIVRE FONCIER :</strong></span>
                    <span style={{ borderBottom: '1px dotted #000', minWidth: '80px', fontFamily: '"Courier New", monospace', display: 'inline-block', paddingBottom: '1px' }}>{formData.fileRef || '                  '}</span>
                  </div>

                  {/* Vol / Folio / Titre Foncier row */}
                  <div style={{ display: 'flex', gap: '16px', fontSize: '10px', marginBottom: '5px', alignItems: 'baseline', borderBottom: '1px solid #000', paddingBottom: '5px' }}>
                    <span><strong>VOL.</strong> <span style={{ fontFamily: '"Courier New", monospace', fontWeight: 'bold' }}>{formData.volume || '......'}</span></span>
                    <span><strong>F°</strong> <span style={{ fontFamily: '"Courier New", monospace', fontWeight: 'bold' }}>{formData.folio || '......'}</span></span>
                    <span><strong>TITRE FONCIER N°</strong> <span style={{ fontFamily: '"Courier New", monospace', fontWeight: 'bold', fontSize: '13px' }}>{formData.certNo || '................'}</span></span>
                  </div>

                  {/* Main heading */}
                  <div style={{ textAlign: 'center', margin: '6px 0 4px', fontSize: '13px', fontWeight: 'bold', textDecoration: 'underline', textTransform: 'uppercase', letterSpacing: '0.02em' }}>
                    BORDEREAU ANALYTIQUE (ABSTRACT OF THE CERTIFICATE)
                  </div>

                  {/* Mention à la Section */}
                  <div style={{ fontSize: '10px', margin: '4px 0 8px' }}>
                    Mention à la Section / Reference Section:{' '}
                    <span style={{ borderBottom: '1px dotted #000', minWidth: '120px', display: 'inline-block' }}>&nbsp;</span>
                  </div>

                  {/* Narrative paragraph */}
                  <div style={{ fontSize: '11px', textAlign: 'justify', lineHeight: '1.65', marginBottom: '8px' }}>
                    <p>
                      Following the application filed under reference number{' '}
                      <strong style={{ fontFamily: '"Courier New", monospace' }}>{formData.fileRef || '.........'}</strong>{' '}
                      with cadastral visa dated{' '}
                      <strong style={{ fontFamily: '"Courier New", monospace' }}>{formData.visaDate || '.........'}</strong>,
                      the land register entry has been made in the name of{' '}
                      <strong style={{ fontFamily: '"Courier New", monospace', textDecoration: 'underline' }}>{formData.ownerName || '.....................................'}</strong>,
                      born{' '}
                      <strong style={{ fontFamily: '"Courier New", monospace' }}>{formData.ownerBirth || '.....................................'}</strong>
                      {formData.profession ? <>, Profession: <strong style={{ fontFamily: '"Courier New", monospace' }}>{formData.profession}</strong></> : ''}
                      {formData.address ? <>, residing at <strong style={{ fontFamily: '"Courier New", monospace' }}>{formData.address}</strong></> : ''}.
                    </p>
                    <p style={{ marginTop: '6px' }}>
                      Pursuant to Decree No. 76/165 of 27th April 1976, a parcel of land containing{' '}
                      <strong style={{ fontFamily: '"Courier New", monospace' }}>{formData.area || '......'} m²</strong>{' '}
                      as per survey plan No.{' '}
                      <strong style={{ fontFamily: '"Courier New", monospace' }}>{formData.surveyPlan || '.........'}</strong>,
                      occupied since{' '}
                      <strong style={{ fontFamily: '"Courier New", monospace' }}>{formData.occDate || '.........'}</strong>,
                      estimated value{' '}
                      <strong style={{ fontFamily: '"Courier New", monospace' }}>{formData.value || '.........'}</strong> FCFA,
                      published in Regional Bulletin{' '}
                      <strong style={{ fontFamily: '"Courier New", monospace' }}>{formData.bulletin || '.........'}</strong>.
                    </p>
                  </div>

                  {/* Boundaries */}
                  <div style={{ fontSize: '11px', lineHeight: '1.8', marginBottom: '6px' }}>
                    <div><strong>TO THE NORTH / AU NORD :</strong> BY <span style={{ fontFamily: '"Courier New", monospace', fontWeight: 'bold' }}>{formData.north || '.....................................'}</span></div>
                    <div><strong>TO THE SOUTH / AU SUD :</strong> BY <span style={{ fontFamily: '"Courier New", monospace', fontWeight: 'bold' }}>{formData.south || '.....................................'}</span></div>
                    <div><strong>TO THE EAST / A L'EST :</strong> BY <span style={{ fontFamily: '"Courier New", monospace', fontWeight: 'bold' }}>{formData.east || '.....................................'}</span></div>
                    <div><strong>TO THE WEST / A L'OUEST :</strong> BY <span style={{ fontFamily: '"Courier New", monospace', fontWeight: 'bold' }}>{formData.west || '.....................................'}</span></div>
                  </div>

                  {/* Declaration */}
                  <div style={{ fontSize: '10px', textAlign: 'justify', lineHeight: '1.5', borderTop: '1px dotted #888', paddingTop: '5px' }}>
                    I certify that the demarcation was carried out by Sworn Surveyor MOKA JOHNSON ELIVE of the Cadastral Service
                    and that the above plan is in conformity with the operations carried out on the field.
                    No mortgage, charge, or encumbrance exceeding nine years has been registered on this land title on the date of signature of this copy.
                  </div>

                  <div style={{ flex: 1, minHeight: '6px' }}></div>

                  {/* Signature block */}
                  <div style={{ marginTop: 'auto', fontSize: '11px' }}>
                    <div style={{ textAlign: 'right', marginBottom: '3px' }}>
                      <span style={{ fontFamily: '"Courier New", monospace' }}>{formData.division || '...........'}</span>, the{' '}
                      <span style={{ borderBottom: '1px dotted #000', minWidth: '90px', display: 'inline-block', fontFamily: '"Courier New", monospace' }}>{formData.visaDate || '                  '}</span>
                    </div>
                    <div style={{ textAlign: 'right', fontWeight: 'bold', textTransform: 'uppercase', fontSize: '10px', lineHeight: '1.4' }}>
                      THE DIVISIONAL REGISTRAR OF LANDED PROPERTY RIGHTS<br/>
                      <span style={{ fontStyle: 'italic', fontWeight: 'normal', fontSize: '9px' }}>LE CONSERVATEUR DIVISIONNAIRE DES DROITS FONCIERS</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: '5px' }}>
                      <div style={{ fontSize: '9px', lineHeight: '1.8' }}>
                        <div><strong>COUT / Quittance N° :</strong> <span style={{ borderBottom: '1px dotted #000', minWidth: '80px', display: 'inline-block' }}></span></div>
                        <div><strong>Reçu le / Received on :</strong> <span style={{ borderBottom: '1px dotted #000', minWidth: '70px', display: 'inline-block' }}></span></div>
                      </div>
                      <div style={{ textAlign: 'center', width: '165px' }}>
                        <div style={{ height: '40px' }}></div>
                        <div style={{ borderTop: '1px solid #000', paddingTop: '2px', fontFamily: '"Courier New", monospace', fontSize: '9px', fontWeight: 'bold' }}>
                          NDUMBE SHADRACK
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </article>

              {/* PAGE 3: PURPOSE & DESCRIPTION */}
              <article className="cert-page" id="page-description">
                <div className="cert-page-border"></div>
                <div className="cert-page-content" style={{ fontFamily: '"Times New Roman", Times, serif', fontSize: '11px', display: 'flex', flexDirection: 'column', height: '100%' }}>

                  {/* Top row: first page label (right only) */}
                  <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'flex-start', marginBottom: '5px' }}>
                    <div style={{ textAlign: 'right', fontSize: '10px' }}>
                      <div style={{ fontWeight: 'bold' }}>PREMIER FEUILLET / FIRST PAGE</div>
                      <div style={{ fontStyle: 'italic', fontSize: '9px' }}>Section I</div>
                    </div>
                  </div>

                  {/* Double divider */}
                  <div style={{ height: '2px', background: '#000', margin: '1px 0' }}></div>
                  <div style={{ height: '1px', background: '#000', margin: '1px 0 8px' }}></div>

                  {/* Main heading */}
                  <div style={{ textAlign: 'center', fontWeight: 'bold', fontSize: '12px', textTransform: 'uppercase', marginBottom: '12px', lineHeight: '1.6' }}>
                    DESIGNATION ET DESCRIPTION DE L'IMMEUBLE<br/>
                    <span style={{ fontSize: '11px' }}>PURPOSE AND DESCRIPTION OF THE PROPERTY</span>
                  </div>

                  {/* Form fields with dotted lines */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '9px', fontSize: '11px', lineHeight: '1.6', flex: 1 }}>

                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
                      <span style={{ minWidth: '130px', fontWeight: 'bold', flexShrink: 0 }}>Nature :</span>
                      <span style={{ flex: 1, borderBottom: '1px dotted #000', fontFamily: '"Courier New", monospace', paddingBottom: '1px', fontSize: '10px' }}>Terrain à usage d'habitation / Residential Land Plot</span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
                      <span style={{ minWidth: '130px', fontWeight: 'bold', flexShrink: 0 }}>Contenance / Area :</span>
                      <span style={{ borderBottom: '1px dotted #000', minWidth: '90px', fontFamily: '"Courier New", monospace', fontWeight: 'bold', paddingBottom: '1px' }}>{formData.area || '...........'}</span>
                      <span> m²</span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
                      <span style={{ minWidth: '130px', fontWeight: 'bold', flexShrink: 0 }}>Situation :</span>
                      <span style={{ flex: 1, borderBottom: '1px dotted #000', fontFamily: '"Courier New", monospace', paddingBottom: '1px' }}>{formData.division || '..........................................'}</span>
                    </div>

                    <div style={{ marginTop: '4px' }}>
                      <div style={{ fontWeight: 'bold', marginBottom: '5px' }}>Limites / Boundaries :</div>
                      <div style={{ paddingLeft: '16px', display: 'flex', flexDirection: 'column', gap: '7px' }}>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
                          <span style={{ minWidth: '165px', flexShrink: 0 }}>AU NORD / TO THE NORTH :</span>
                          <span style={{ flex: 1, borderBottom: '1px dotted #000', fontFamily: '"Courier New", monospace', paddingBottom: '1px' }}>{formData.north || '..................................'}</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
                          <span style={{ minWidth: '165px', flexShrink: 0 }}>AU SUD / TO THE SOUTH :</span>
                          <span style={{ flex: 1, borderBottom: '1px dotted #000', fontFamily: '"Courier New", monospace', paddingBottom: '1px' }}>{formData.south || '..................................'}</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
                          <span style={{ minWidth: '165px', flexShrink: 0 }}>A L'EST / TO THE EAST :</span>
                          <span style={{ flex: 1, borderBottom: '1px dotted #000', fontFamily: '"Courier New", monospace', paddingBottom: '1px' }}>{formData.east || '..................................'}</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
                          <span style={{ minWidth: '165px', flexShrink: 0 }}>A L'OUEST / TO THE WEST :</span>
                          <span style={{ flex: 1, borderBottom: '1px dotted #000', fontFamily: '"Courier New", monospace', paddingBottom: '1px' }}>{formData.west || '..................................'}</span>
                        </div>
                      </div>
                    </div>

                    <div style={{ marginTop: '4px' }}>
                      <div style={{ fontWeight: 'bold', marginBottom: '5px' }}>Etat civil du propriétaire / Civil Status of Owner :</div>
                      <div style={{ paddingLeft: '16px', display: 'flex', flexDirection: 'column', gap: '7px' }}>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
                          <span style={{ minWidth: '130px', flexShrink: 0 }}>Nom / Name :</span>
                          <span style={{ flex: 1, borderBottom: '1px dotted #000', fontFamily: '"Courier New", monospace', fontWeight: 'bold', paddingBottom: '1px' }}>{formData.ownerName || '.....................................'}</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
                          <span style={{ minWidth: '130px', flexShrink: 0 }}>Date de naissance / DOB :</span>
                          <span style={{ flex: 1, borderBottom: '1px dotted #000', fontFamily: '"Courier New", monospace', paddingBottom: '1px' }}>{formData.ownerBirth || '.....................................'}</span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
                          <span style={{ minWidth: '130px', flexShrink: 0 }}>Profession :</span>
                          <span style={{ flex: 1, borderBottom: '1px dotted #000', fontFamily: '"Courier New", monospace', paddingBottom: '1px' }}>{formData.profession || '.....................................'}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Bottom delivery section */}
                  <div style={{ borderTop: '1px solid #000', paddingTop: '8px', marginTop: '8px', fontSize: '10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                      <div style={{ lineHeight: '1.9' }}>
                        <div>
                          <strong>Date d'établissement / Date Established :</strong>{' '}
                          <span style={{ borderBottom: '1px dotted #000', minWidth: '100px', display: 'inline-block', fontFamily: '"Courier New", monospace' }}>{formData.appDate || '                    '}</span>
                        </div>
                        <div>
                          <strong>Date de délivrance / Date Delivered :</strong>{' '}
                          <span style={{ borderBottom: '1px dotted #000', minWidth: '100px', display: 'inline-block', fontFamily: '"Courier New", monospace' }}>{formData.visaDate || '                    '}</span>
                        </div>
                      </div>
                      <div style={{ textAlign: 'center', width: '170px' }}>
                        <div style={{ fontWeight: 'bold', textTransform: 'uppercase', fontSize: '9px', lineHeight: '1.4' }}>
                          Le Conservateur Foncier /<br/>The Land Registrar
                        </div>
                        <div style={{ height: '40px' }}></div>
                        <div style={{ borderTop: '1px solid #000', paddingTop: '2px', fontFamily: '"Courier New", monospace', fontSize: '9px', fontWeight: 'bold' }}>
                          NDUMBE SHADRACK
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </article>

              {/* PAGE 4: SITE PLAN */}
              <article className="cert-page" id="page-siteplan">
                <div className="cert-page-border"></div>
                <div className="cert-page-content" style={{ fontFamily: '"Times New Roman", Times, serif', fontSize: '11px', display: 'flex', flexDirection: 'column', height: '100%' }}>

                  {/* 3-column header table */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr 1fr', border: '1px solid #000', marginBottom: '8px', fontSize: '9px' }}>
                    <div style={{ padding: '3px 6px', borderRight: '1px solid #000', lineHeight: '1.4' }}>
                      <div style={{ fontWeight: 'bold', textTransform: 'uppercase', fontSize: '8px' }}>Ministry of State Property,</div>
                      <div style={{ fontWeight: 'bold', textTransform: 'uppercase', fontSize: '8px' }}>Surveys and Land Tenure</div>
                      <div style={{ fontStyle: 'italic', marginTop: '1px', fontSize: '7.5px' }}>Ministère des Domaines,<br/>du Cadastre et des<br/>Affaires Foncières</div>
                    </div>
                    <div style={{ padding: '3px 6px', borderRight: '1px solid #000', textAlign: 'center', lineHeight: '1.5' }}>
                      <div style={{ fontWeight: 'bold', fontSize: '10px', textTransform: 'uppercase' }}>REPUBLIC OF CAMEROON</div>
                      <div style={{ fontStyle: 'italic', fontSize: '8px' }}>Peace - Work - Fatherland</div>
                      <div style={{ fontWeight: 'bold', fontSize: '10px', textTransform: 'uppercase', marginTop: '1px' }}>REPUBLIQUE DU CAMEROUN</div>
                      <div style={{ fontStyle: 'italic', fontSize: '8px' }}>Paix - Travail - Patrie</div>
                      <div style={{ marginTop: '2px', fontWeight: 'bold', textTransform: 'uppercase', fontSize: '8.5px' }}>
                        FAKO / {(formData.division || 'FAKO').toUpperCase()}
                      </div>
                    </div>
                    <div style={{ padding: '3px 6px', lineHeight: '1.4' }}>
                      <div style={{ fontWeight: 'bold', fontSize: '8.5px' }}>South West Region</div>
                      <div style={{ fontStyle: 'italic', fontSize: '7.5px' }}>Région du Sud Ouest</div>
                      <div style={{ marginTop: '2px', fontWeight: 'bold', fontSize: '8.5px' }}>Land Registry Office</div>
                      <div style={{ fontStyle: 'italic', fontSize: '7.5px' }}>Conservation Foncière</div>
                    </div>
                  </div>

                  {/* Title */}
                  <div style={{ marginBottom: '8px' }}>
                    <div style={{ fontWeight: 'bold', fontSize: '14px', textTransform: 'uppercase', textDecoration: 'underline' }}>
                      ALLOCATION SITE PLAN
                    </div>
                    <div style={{ fontStyle: 'italic', fontSize: '11px' }}>Plan de Situation et de Bornage</div>
                    <div style={{ marginTop: '3px', fontSize: '12px' }}>
                      FOR / POUR:{' '}
                      <strong style={{ fontFamily: '"Courier New", monospace' }}>{formData.ownerName || '.....................................'}</strong>
                    </div>
                  </div>

                  {/* Canvas + Situation Plan inset */}
                  <div style={{ display: 'flex', gap: '8px', flex: 1, minHeight: 0 }}>
                    <div style={{ border: '1px solid #000', background: '#fff', flex: 1 }}>
                      <canvas ref={canvasRef} id="sitePlanCanvas" width="410" height="300" style={{ display: 'block', width: '100%', height: '100%' }}></canvas>
                    </div>
                    <div style={{ width: '95px', flexShrink: 0, display: 'flex', flexDirection: 'column', gap: '5px' }}>
                      <div style={{ border: '1px solid #000', padding: '3px', background: '#fff', fontSize: '8px', textAlign: 'center', flex: 1 }}>
                        <div style={{ fontWeight: 'bold', marginBottom: '2px', textTransform: 'uppercase' }}>Situation Plan</div>
                        <svg width="80" height="60" viewBox="0 0 80 60">
                          <rect x="2" y="2" width="76" height="56" fill="none" stroke="#000" strokeWidth="1"/>
                          <rect x="28" y="20" width="24" height="20" fill="#aaa" stroke="#000" strokeWidth="1.5"/>
                          <text x="40" y="33" fontSize="6" fontFamily="Arial" textAnchor="middle" fill="#000" fontWeight="bold">PLOT</text>
                          <line x1="2" y1="30" x2="28" y2="30" stroke="#555" strokeWidth="0.5" strokeDasharray="2,2"/>
                          <line x1="52" y1="30" x2="78" y2="30" stroke="#555" strokeWidth="0.5" strokeDasharray="2,2"/>
                          <text x="8" y="12" fontSize="6" fontFamily="Arial" fill="#000">N↑</text>
                        </svg>
                      </div>
                      <div style={{ border: '1px solid #000', padding: '3px', background: '#fff', fontSize: '7.5px', lineHeight: '1.6' }}>
                        <div style={{ fontWeight: 'bold', marginBottom: '2px' }}>LEGEND</div>
                        <div>▭ Plot boundary</div>
                        <div>↑ North</div>
                        <div>• Survey mark</div>
                      </div>
                    </div>
                  </div>

                  {/* Footer details */}
                  <div style={{ marginTop: '6px', fontSize: '10px', lineHeight: '1.8' }}>
                    <div><strong>AREA OF PLOT = <span style={{ fontFamily: '"Courier New", monospace', fontSize: '12px' }}>{formData.area || '0'}</span> m²</strong></div>
                    <div>SCALE: 1:500</div>
                    <div>Survey Plan Ref: <span style={{ fontFamily: '"Courier New", monospace', fontWeight: 'bold' }}>{formData.surveyPlan || '.........'}</span></div>
                  </div>
                </div>
              </article>

            </div>
          </div>
          )}

        </section>
      </div>

      {/* Save as Land Title Modal */}
      {showSaveModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[1000] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-bold text-gray-900">Save as New Land Title</h2>
              <button onClick={() => setShowSaveModal(false)} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">&times;</button>
            </div>

            <form onSubmit={handleSaveAsLandTitle} className="px-6 py-5 space-y-4">
              {/* Pre-filled summary */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-800 space-y-1">
                <p><span className="font-semibold">Title No.:</span> {formData.certNo || <span className="italic text-red-500">missing — fill in the form</span>}</p>
                <p><span className="font-semibold">Owner:</span> {formData.ownerName || <span className="italic text-red-500">missing — fill in the form</span>}</p>
                <p><span className="font-semibold">Area:</span> {formData.area ? `${formData.area} m²` : '—'}</p>
                <p><span className="font-semibold">Division:</span> {formData.division || '—'}</p>
              </div>

              <p className="text-xs text-gray-500">Fill in the fields below that are required by the database but not shown in the certificate template.</p>

              {/* Parcel Number */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Parcel Number <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  name="parcelNumber"
                  value={saveExtra.parcelNumber}
                  onChange={handleSaveModalChange}
                  required
                  placeholder="e.g. 1234/FAKO"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>

              {/* Owner NIN */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Owner National ID (NIN) <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  name="ownerNIN"
                  value={saveExtra.ownerNIN}
                  onChange={handleSaveModalChange}
                  required
                  placeholder="e.g. 123456789"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>

              {/* Registration Date */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Registration Date <span className="text-red-500">*</span></label>
                <input
                  type="date"
                  name="registrationDate"
                  value={saveExtra.registrationDate}
                  onChange={handleSaveModalChange}
                  required
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>

              {/* Arrondissement */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Arrondissement <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  name="arrondissement"
                  value={saveExtra.arrondissement}
                  onChange={handleSaveModalChange}
                  required
                  placeholder="e.g. Buea Town"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>

              {/* Region */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Region <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  name="region"
                  value={saveExtra.region}
                  onChange={handleSaveModalChange}
                  required
                  placeholder="e.g. South West"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>

              {/* Location Description */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Location Description <span className="text-red-500">*</span></label>
                <textarea
                  name="locationDescription"
                  value={saveExtra.locationDescription}
                  onChange={handleSaveModalChange}
                  required
                  rows={2}
                  placeholder="Physical address or location description of the parcel"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400 resize-none"
                />
              </div>

              {/* Land Type + Land Use */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Land Type <span className="text-red-500">*</span></label>
                  <select
                    name="landType"
                    value={saveExtra.landType}
                    onChange={handleSaveModalChange}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                  >
                    <option value="communal">Communal</option>
                    <option value="state">State</option>
                    <option value="national">National</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Land Use <span className="text-red-500">*</span></label>
                  <select
                    name="landUseClassification"
                    value={saveExtra.landUseClassification}
                    onChange={handleSaveModalChange}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                  >
                    <option value="residential">Residential</option>
                    <option value="commercial">Commercial</option>
                    <option value="agricultural">Agricultural</option>
                    <option value="mixed">Mixed</option>
                  </select>
                </div>
              </div>

              {/* GPS Coordinates */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-sm font-semibold text-gray-700">GPS Coordinates <span className="text-gray-400 font-normal">(optional)</span></label>
                  <button type="button" onClick={handleGPS} disabled={gpsLoading} className="text-xs px-3 py-1 rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-700 font-semibold transition disabled:opacity-50">
                    {gpsLoading ? '⏳ Locating…' : '📍 Auto-fill GPS'}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input type="number" step="any" name="gpsLat" value={saveExtra.gpsLat || ''} onChange={handleSaveModalChange} placeholder="Latitude" className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400" />
                  <input type="number" step="any" name="gpsLng" value={saveExtra.gpsLng || ''} onChange={handleSaveModalChange} placeholder="Longitude" className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400" />
                </div>
              </div>

              {/* Acquisition Mode */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Acquisition Mode</label>
                <select
                  name="acquisitionMode"
                  value={saveExtra.acquisitionMode}
                  onChange={handleSaveModalChange}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                >
                  <option value="direct_application">Direct Application</option>
                  <option value="total_alienation">Total Alienation</option>
                  <option value="partial_alienation">Partial Alienation</option>
                </select>
              </div>

              <div className="flex gap-3 pt-2 justify-end border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowSaveModal(false)}
                  className="px-4 py-2 text-sm font-semibold rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 text-sm font-semibold rounded-lg bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white transition"
                >
                  {isSaving ? 'Saving…' : 'Save Land Title'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
