import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { enqueue } from '../../store/offlineQueue';
import { useOfflineQueue } from '../../hooks/useOfflineQueue';
import LoadingSpinner from '../../components/common/LoadingSpinner';

const MAX_SIZE = 10 * 1024 * 1024; // 10 MB
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/tiff', 'image/webp', 'application/pdf'];
const LAND_TITLE = 'land_title';

export default function HTRUploadPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { isOnline, queueCount, refreshCount } = useOfflineQueue();
  const fileInputRef = useRef(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  const [files, setFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const [cameraAvailable, setCameraAvailable] = useState(null); // null = checking
  const [processing, setProcessing] = useState(false);
  // Alternate ID prompt state
  const [showAlternateIdPrompt, setShowAlternateIdPrompt] = useState(false);
  const [alternateId, setAlternateId] = useState('');
  const [pendingNavigationState, setPendingNavigationState] = useState(null);

  useEffect(() => {
    const checkCamera = async () => {
      if (!navigator.mediaDevices?.enumerateDevices) {
        setCameraAvailable(false);
        return;
      }
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const hasCamera = devices.some((d) => d.kind === 'videoinput');
        if (!hasCamera) { setCameraAvailable(false); return; }

        if (navigator.permissions?.query) {
          const result = await navigator.permissions.query({ name: 'camera' });
          setCameraAvailable(result.state !== 'denied');
          result.onchange = () => setCameraAvailable(result.state !== 'denied');
        } else {
          setCameraAvailable(true);
        }
      } catch {
        setCameraAvailable(false);
      }
    };
    checkCamera();
  }, []);

  const setSelectedFiles = (selectedFiles) => {
    const validFiles = [];
    const rejected = [];

    selectedFiles.forEach((selectedFile) => {
      if (!ALLOWED_TYPES.includes(selectedFile.type)) {
        rejected.push(`${selectedFile.name}: unsupported format`);
      } else if (selectedFile.size > MAX_SIZE) {
        rejected.push(`${selectedFile.name}: larger than 10 MB`);
      } else {
        validFiles.push(selectedFile);
      }
    });

    if (rejected.length > 0) {
      toast.error(`Some files were skipped. ${rejected.slice(0, 2).join('; ')}${rejected.length > 2 ? '...' : ''}`);
    }
    if (validFiles.length === 0) return;

    previews.forEach((preview) => {
      if (preview.url?.startsWith('blob:')) URL.revokeObjectURL(preview.url);
    });

    setFiles(validFiles);
    setPreviews(validFiles.map((selectedFile) => ({
      name: selectedFile.name,
      url: URL.createObjectURL(selectedFile),
      isImage: selectedFile.type.startsWith('image/'),
    })));
  };

  const handleFileSelect = (e) => {
    const selectedFiles = Array.from(e.target.files || []);
    if (selectedFiles.length === 0) return;
    setSelectedFiles(selectedFiles);
    e.target.value = '';
  };

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('not_supported');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      setCameraActive(true);
    } catch (err) {
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setCameraError('denied');
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setCameraError('not_found');
      } else {
        setCameraError('unavailable');
      }
    }
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);
    canvas.toBlob((blob) => {
      const capturedFile = new File([blob], `capture-${Date.now()}.jpg`, { type: 'image/jpeg' });
      previews.forEach((preview) => {
        if (preview.url?.startsWith('blob:')) URL.revokeObjectURL(preview.url);
      });
      setFiles([capturedFile]);
      setPreviews([{ name: capturedFile.name, url: canvas.toDataURL('image/jpeg'), isImage: true }]);
      video.srcObject?.getTracks().forEach((t) => t.stop());
      setCameraActive(false);
    }, 'image/jpeg', 0.92);
  };

  const handleUpload = async () => {
    if (files.length === 0) return toast.error('No file selected.');

    if (!isOnline) {
      try {
        for (const selectedFile of files) {
          await enqueue(LAND_TITLE, selectedFile);
        }
        await refreshCount();
        toast.success(files.length === 1 ? t('htr.offlineQueued') : `${files.length} documents saved to offline queue.`);
      } catch (err) {
        toast.error(err.message || 'Failed to save to offline queue.');
      }
      return;
    }

    setProcessing(true);
    try {
      let data;
      let results = null;

      if (files.length > 1) {
        const formData = new FormData();
        files.forEach((selectedFile) => formData.append('documents', selectedFile));

        const response = await api.post('/htr/upload-batch', formData);
        data = response.data;
      } else {
        results = [];
        for (const selectedFile of files) {
          const formData = new FormData();
          formData.append('document', selectedFile);

          const response = await api.post('/htr/upload', formData);
          results.push({ ...response.data, fileName: selectedFile.name });
        }
        data = results[0];
      }

      toast.success(
        files.length > 1
          ? `${files.length} land certificate pages processed as one record.`
          : results.length === 1
          ? (data.htrStatus === 'success' ? t('htr.htrComplete') : t('htr.htrNeedsReview'))
          : `${results.length} documents processed. Opening the first result.`
      );

      // Show alternate ID prompt before navigating to form
      const navState = {
        htrData: data.extractedData,
        originalHtrData: data.extractedData,
        documentType: data.documentType || LAND_TITLE,
        imageUrl: data.imageUrl,
        imageUrls: data.imageUrls,
        confidences: data.confidences,
        overallConfidence: data.overallConfidence,
        htrTimestamp: Date.now(),
      };
      setPendingNavigationState(navState);
      setShowAlternateIdPrompt(true);
    } catch (err) {
      const status = err.response?.status;
      const msg = err.response?.data?.message;
      const reasoning = err.response?.data?.classification?.reasoning;

      if (status === 422) {
        toast.error(
          `${msg}${reasoning ? ` (${reasoning})` : ''}`,
          { duration: 6000 }
        );
      } else {
        toast.error(msg || t('common.serverError'));
      }
    } finally {
      setProcessing(false);
    }
  };

  const canUpload = files.length > 0;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h2 className="text-2xl font-bold text-gray-900">{t('htr.title')}</h2>

      {queueCount > 0 && (
        <div className="bg-orange-50 border border-orange-200 rounded-lg px-4 py-3 text-sm text-orange-800">
          {t('htr.queueCount', { count: queueCount })}
        </div>
      )}
      {!isOnline && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 text-sm text-amber-900">
          Offline - documents will be queued and processed when connectivity is restored.
        </div>
      )}

      <div className="card space-y-4">
        <p className="text-sm font-semibold text-gray-700">{t('htr.uploadOrCapture', 'Upload or Capture Document')}</p>
        <div className="flex gap-3">
          {cameraAvailable !== false && (
            <button onClick={startCamera} disabled={cameraActive || cameraAvailable === null} className="btn-secondary flex-1">
              {t('htr.capturePhoto')}
            </button>
          )}
          <button onClick={() => { setCameraError(null); fileInputRef.current?.click(); }} className="btn-secondary flex-1">
            {t('htr.uploadFile')}
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.tiff,.tif,.pdf"
          multiple
          onChange={handleFileSelect}
          className="hidden"
        />

        {cameraActive && (
          <div className="space-y-2">
            <video ref={videoRef} className="w-full rounded-lg border border-gray-200" playsInline muted />
            <button onClick={capturePhoto} className="btn-primary w-full">Capture</button>
          </div>
        )}
        <canvas ref={canvasRef} className="hidden" />

        {previews.length > 0 && (
          <div>
            <p className="text-xs font-medium text-gray-500 uppercase mb-2">
              {t('htr.preview')} ({files.length} selected)
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {previews.map((preview) => (
                <div key={`${preview.name}-${preview.url}`} className="rounded-lg border border-gray-200 bg-gray-50 overflow-hidden">
                  {preview.isImage ? (
                    <img src={preview.url} alt={preview.name} className="h-32 object-contain w-full bg-white" />
                  ) : (
                    <div className="h-32 flex items-center justify-center text-sm font-medium text-gray-500 bg-white">
                      PDF
                    </div>
                  )}
                  <p className="text-xs text-gray-600 px-2 py-1 truncate" title={preview.name}>{preview.name}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {canUpload && (
        <button onClick={handleUpload} disabled={processing} className="btn-primary w-full py-3 text-base justify-center">
          {processing ? (
            <span className="flex items-center gap-2">
              <LoadingSpinner size="sm" />
              {t('htr.processing')}
            </span>
          ) : (
            `${isOnline ? `Extract Text from ${files.length === 1 ? 'Document' : `${files.length} Documents`}` : 'Save to Offline Queue'}`
          )}
        </button>
      )}

      {/* Alternate ID Prompt — shown after successful HTR extraction */}
      {showAlternateIdPrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl p-6 w-full max-w-md space-y-4 shadow-xl">
            <h3 className="text-lg font-bold text-gray-900">Alternate Identification</h3>
            <p className="text-sm text-gray-600">
              If the document owner's NIN (National Identification Number) was not visible on the scanned document,
              you may provide an alternate ID reference here. This is optional.
            </p>
            <div>
              <label className="text-xs text-gray-500 block mb-1">Alternate ID (passport, voter card, etc.)</label>
              <input
                type="text"
                value={alternateId}
                onChange={(e) => setAlternateId(e.target.value)}
                className="input-field w-full"
                placeholder="e.g., PASS-CM-123456"
                autoFocus
              />
            </div>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => {
                  // Skip — navigate without alternate ID
                  setShowAlternateIdPrompt(false);
                  navigate('/land-titles/new', { state: pendingNavigationState });
                }}
                className="btn-secondary text-sm"
              >
                Skip
              </button>
              <button
                onClick={() => {
                  // Include alternate ID in the HTR data
                  const state = { ...pendingNavigationState };
                  if (alternateId.trim()) {
                    state.htrData = { ...state.htrData, alternateId: alternateId.trim() };
                  }
                  setShowAlternateIdPrompt(false);
                  navigate('/land-titles/new', { state });
                }}
                className="btn-primary text-sm"
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
