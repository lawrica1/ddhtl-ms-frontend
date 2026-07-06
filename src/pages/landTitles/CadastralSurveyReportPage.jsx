import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../../services/api';
import LoadingSpinner from '../../components/common/LoadingSpinner';

const blankCoordinate = {
  fromBeacon: '',
  bearing: '',
  distance: '',
  toBeacon: '',
  x: '',
  y: '',
  remarks: '',
};

const blankParty = { name: '', capacity: '' };

const todayIso = () => new Date().toISOString().slice(0, 10);

const formatLongDate = (date) => {
  if (!date) return '';
  try {
    return new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date(date));
  } catch {
    return date;
  }
};

const dotted = (value, className = '') => (
  <span className={`inline-block min-w-24 border-b border-dotted border-gray-500 px-1 font-mono text-[11px] leading-5 ${className}`}>
    {value || '\u00a0'}
  </span>
);

export default function CadastralSurveyReportPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [record, setRecord] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  const [form, setForm] = useState({
    taskId: searchParams.get('taskId') || '',
    surveyorName: '',
    surveyDate: todayIso(),
    surveyTime: '',
    applicationReference: '',
    locationKnownAs: '',
    parties: [
      { name: '', capacity: 'Applicant / Requerant' },
      { ...blankParty },
      { ...blankParty },
      { ...blankParty },
    ],
    boundaryDescription: '',
    complaintStatus: 'none',
    complaintNotes: '',
    lang: 'en',
  });
  const [coordinates, setCoordinates] = useState([
    { fromBeacon: 'B1', bearing: '', distance: '', toBeacon: 'B2', x: '', y: '', remarks: '' },
    { fromBeacon: 'B2', bearing: '', distance: '', toBeacon: 'B3', x: '', y: '', remarks: '' },
    { fromBeacon: 'B3', bearing: '', distance: '', toBeacon: 'B4', x: '', y: '', remarks: '' },
    { fromBeacon: 'B4', bearing: '', distance: '', toBeacon: 'B1', x: '', y: '', remarks: '' },
  ]);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      api.get(`/land-titles/${id}`),
      api.get(`/survey-tasks?titleId=${id}`).catch(() => ({ data: { data: [] } })),
    ])
      .then(([recordRes, taskRes]) => {
        if (!mounted) return;
        const title = recordRes.data;
        const taskList = taskRes.data?.data || taskRes.data || [];
        const selectedTask = taskList.find((task) => task._id === searchParams.get('taskId')) || taskList[0];

        setRecord(title);
        setTasks(taskList);
        setForm((prev) => ({
          ...prev,
          taskId: prev.taskId || selectedTask?._id || '',
          surveyorName: selectedTask?.surveyorName || '',
          surveyDate: selectedTask?.surveyDate ? selectedTask.surveyDate.slice(0, 10) : prev.surveyDate,
          applicationReference: selectedTask?._id || title.technicalFileReference || '',
          locationKnownAs: title.locationDescription || '',
          boundaryDescription: title.boundaryDescription || '',
          parties: [
            { name: title.ownerName || '', capacity: 'Applicant / Requerant' },
            { ...blankParty },
            { ...blankParty },
            { ...blankParty },
          ],
        }));
        if (title.boundaryCoordinates?.length) {
          setCoordinates(title.boundaryCoordinates.map((coord) => ({
            fromBeacon: coord.fromBeacon || '',
            bearing: coord.bearing ?? '',
            distance: coord.distance ?? '',
            toBeacon: coord.toBeacon || '',
            x: coord.x ?? '',
            y: coord.y ?? '',
            remarks: coord.remarks || '',
          })));
        }
      })
      .catch(() => {
        toast.error('Could not load land title for the cadastral report.');
        navigate('/land-titles');
      })
      .finally(() => mounted && setLoading(false));

    return () => {
      mounted = false;
    };
  }, [id, navigate, searchParams]);

  const selectedTask = useMemo(
    () => tasks.find((task) => task._id === form.taskId),
    [tasks, form.taskId]
  );

  const dateParts = useMemo(() => {
    if (!form.surveyDate) return { year: '', day: '', month: '' };
    const date = new Date(`${form.surveyDate}T00:00:00`);
    return {
      year: date.getFullYear(),
      day: date.getDate(),
      month: new Intl.DateTimeFormat('en-GB', { month: 'long' }).format(date),
    };
  }, [form.surveyDate]);

  const updateField = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const updateParty = (index, field, value) => {
    setForm((prev) => ({
      ...prev,
      parties: prev.parties.map((party, i) => i === index ? { ...party, [field]: value } : party),
    }));
  };

  const updateCoordinate = (index, field, value) => {
    setCoordinates((prev) => prev.map((coord, i) => i === index ? { ...coord, [field]: value } : coord));
  };

  const addCoordinate = () => {
    setCoordinates((prev) => [...prev, { ...blankCoordinate }]);
  };

  const removeCoordinate = (index) => {
    setCoordinates((prev) => prev.length === 1 ? prev : prev.filter((_, i) => i !== index));
  };

  const buildPayload = () => {
    const filledParties = form.parties.filter((party) => party.name.trim() || party.capacity.trim());
    return {
      taskId: form.taskId || undefined,
      surveyorName: form.surveyorName,
      surveyDate: form.surveyDate,
      partiesPresent: filledParties
        .map((party) => [party.name, party.capacity].filter(Boolean).join(' - '))
        .join('; '),
      complaintStatus: form.complaintStatus,
      complaintNotes: form.complaintNotes,
      boundaryDescription: form.boundaryDescription,
      lang: form.lang,
      boundaryCoordinates: coordinates
        .filter((coord) => Object.values(coord).some((value) => String(value).trim()))
        .map((coord) => ({
          fromBeacon: coord.fromBeacon,
          bearing: coord.bearing === '' ? undefined : Number(coord.bearing),
          distance: coord.distance === '' ? undefined : Number(coord.distance),
          toBeacon: coord.toBeacon,
          x: coord.x === '' ? undefined : Number(coord.x),
          y: coord.y === '' ? undefined : Number(coord.y),
          remarks: coord.remarks,
        })),
    };
  };

  const handleGenerate = async () => {
    if (!form.surveyorName.trim()) return toast.error('Surveyor name is required.');
    if (!form.surveyDate) return toast.error('Survey date is required.');

    setGenerating(true);
    try {
      const { data } = await api.post(`/land-titles/${id}/survey-report`, buildPayload());
      toast.success('Cadastral survey report generated.');
      window.open(data.pdfUrl, '_blank');
      navigate(`/land-titles/${id}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to generate cadastral survey report.');
    } finally {
      setGenerating(false);
    }
  };

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col overflow-hidden -m-4 md:-m-6 bg-gray-100">
      <div className="flex-shrink-0 bg-white border-b border-gray-200 px-6 py-4">
        <Link to={`/land-titles/${id}`} className="text-sm text-gray-500 hover:text-[#005730] font-medium">
          Back to land title
        </Link>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#005730]">Direction du Cadastre / Department of Surveys</p>
            <h2 className="text-2xl font-black text-gray-900">Cadastral Survey Report</h2>
            <p className="text-sm text-gray-500 mt-1">
              Title {record.titleNumber} / {record.ownerName} / {record.arrondissement || 'Subdivision not set'}
            </p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => navigate(`/land-titles/${id}`)} className="btn-secondary" disabled={generating}>
              Cancel
            </button>
            <button onClick={handleGenerate} className="btn-primary" disabled={generating}>
              {generating ? 'Generating...' : 'Generate PDF'}
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 md:p-6">
        <div className="grid grid-cols-1 xl:grid-cols-[440px_minmax(0,1fr)] gap-5 items-start">
          <section className="space-y-4">
            <div className="card">
              <h3 className="text-sm font-bold text-gray-900 mb-4">Opening details</h3>
              <div className="space-y-3">
                {tasks.length > 0 && (
                  <div>
                    <label className="label">Survey task</label>
                    <select
                      value={form.taskId}
                      onChange={(event) => {
                        const task = tasks.find((item) => item._id === event.target.value);
                        setForm((prev) => ({
                          ...prev,
                          taskId: event.target.value,
                          surveyorName: task?.surveyorName || prev.surveyorName,
                          surveyDate: task?.surveyDate ? task.surveyDate.slice(0, 10) : prev.surveyDate,
                          applicationReference: task?._id || prev.applicationReference,
                        }));
                      }}
                      className="input-field"
                    >
                      {tasks.map((task) => (
                        <option key={task._id} value={task._id}>
                          {task.taskType} / {task.status}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label className="label">Surveyor name</label>
                  <input value={form.surveyorName} onChange={(event) => updateField('surveyorName', event.target.value)} className="input-field" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label">Survey date</label>
                    <input type="date" value={form.surveyDate} onChange={(event) => updateField('surveyDate', event.target.value)} className="input-field" />
                  </div>
                  <div>
                    <label className="label">Time</label>
                    <input type="time" value={form.surveyTime} onChange={(event) => updateField('surveyTime', event.target.value)} className="input-field" />
                  </div>
                </div>
                <div>
                  <label className="label">Application reference</label>
                  <input value={form.applicationReference} onChange={(event) => updateField('applicationReference', event.target.value)} className="input-field" />
                </div>
              </div>
            </div>

            <div className="card">
              <h3 className="text-sm font-bold text-gray-900 mb-4">Property and parties</h3>
              <div className="space-y-3">
                <div>
                  <label className="label">Place known as</label>
                  <input value={form.locationKnownAs} onChange={(event) => updateField('locationKnownAs', event.target.value)} className="input-field" />
                </div>
                {form.parties.map((party, index) => (
                  <div key={index} className="grid grid-cols-[1fr_140px] gap-2">
                    <input
                      value={party.name}
                      onChange={(event) => updateParty(index, 'name', event.target.value)}
                      className="input-field"
                      placeholder={`Person ${index + 1}`}
                    />
                    <input
                      value={party.capacity}
                      onChange={(event) => updateParty(index, 'capacity', event.target.value)}
                      className="input-field"
                      placeholder="Capacity"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="card">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-gray-900">Boundary coordinates</h3>
                <button type="button" onClick={addCoordinate} className="btn-secondary text-xs px-3 py-1.5">
                  Add row
                </button>
              </div>
              <div className="space-y-3">
                {coordinates.map((coord, index) => (
                  <div key={index} className="rounded-lg border border-gray-200 p-3 space-y-2">
                    <div className="grid grid-cols-4 gap-2">
                      <input value={coord.fromBeacon} onChange={(event) => updateCoordinate(index, 'fromBeacon', event.target.value)} className="input-field" placeholder="From" />
                      <input value={coord.toBeacon} onChange={(event) => updateCoordinate(index, 'toBeacon', event.target.value)} className="input-field" placeholder="To" />
                      <input type="number" value={coord.bearing} onChange={(event) => updateCoordinate(index, 'bearing', event.target.value)} className="input-field" placeholder="Bearing" />
                      <input type="number" value={coord.distance} onChange={(event) => updateCoordinate(index, 'distance', event.target.value)} className="input-field" placeholder="Distance" />
                    </div>
                    <div className="grid grid-cols-[1fr_1fr_1.5fr_auto] gap-2">
                      <input type="number" value={coord.x} onChange={(event) => updateCoordinate(index, 'x', event.target.value)} className="input-field" placeholder="X" />
                      <input type="number" value={coord.y} onChange={(event) => updateCoordinate(index, 'y', event.target.value)} className="input-field" placeholder="Y" />
                      <input value={coord.remarks} onChange={(event) => updateCoordinate(index, 'remarks', event.target.value)} className="input-field" placeholder="Remarks" />
                      <button type="button" onClick={() => removeCoordinate(index)} className="btn-secondary px-3" disabled={coordinates.length === 1}>
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="card">
              <h3 className="text-sm font-bold text-gray-900 mb-4">Closing section</h3>
              <div className="space-y-3">
                <div>
                  <label className="label">Boundary description</label>
                  <textarea rows={3} value={form.boundaryDescription} onChange={(event) => updateField('boundaryDescription', event.target.value)} className="input-field" />
                </div>
                <div>
                  <label className="label">Errors or complaints</label>
                  <select value={form.complaintStatus} onChange={(event) => updateField('complaintStatus', event.target.value)} className="input-field">
                    <option value="none">No complaint</option>
                    <option value="error_discovered">Boundary error discovered</option>
                    <option value="contestation_raised">Contestation raised</option>
                  </select>
                </div>
                {form.complaintStatus !== 'none' && (
                  <div>
                    <label className="label">Complaint notes</label>
                    <textarea rows={3} value={form.complaintNotes} onChange={(event) => updateField('complaintNotes', event.target.value)} className="input-field" />
                  </div>
                )}
              </div>
            </div>
          </section>

          <section className="bg-white border border-gray-200 shadow-sm mx-auto w-full max-w-[820px] min-h-[1120px] px-10 py-9 text-gray-950" style={{ fontFamily: '"Times New Roman", Times, serif' }}>
            <div className="grid grid-cols-2 text-[12px] leading-tight">
              <div>
                <p className="font-bold">REPUBLIQUE DU CAMEROUN</p>
                <p>Paix - Travail - Patrie</p>
                <p className="font-bold mt-3">DIRECTION DU CADASTRE</p>
              </div>
              <div className="text-right">
                <p className="font-bold">REPUBLIC OF CAMEROON</p>
                <p>Peace - Work - Fatherland</p>
                <p className="font-bold mt-3">DEPARTMENT OF SURVEYS</p>
              </div>
            </div>

            <div className="mt-8 border-b border-gray-700 pb-2">
              <h1 className="text-[25px] font-black uppercase leading-none tracking-wide">
                PROCES-VERBAL DE BORNAGE DE {dotted(record.titleNumber, 'min-w-52')}
              </h1>
              <p className="text-[20px] font-black uppercase leading-tight">CADASTRAL SURVEY REPORT OF {dotted('', 'min-w-72')}</p>
            </div>

            <div className="mt-5 text-[13px] leading-7">
              <p>
                L'an deux mil {dotted(dateParts.year, 'min-w-28')} le {dotted(dateParts.day, 'min-w-24')} du mois d' {dotted(dateParts.month, 'min-w-36')}
              </p>
              <p className="italic text-[11px] -mt-2">
                in the year two thousand {dotted(dateParts.year, 'min-w-28')} on the {dotted(dateParts.day, 'min-w-24')} day of the month of
              </p>
              <p>
                a {dotted(form.surveyTime, 'min-w-28')} heures.
              </p>
              <p>
                Nous soussigne {dotted(form.surveyorName, 'min-w-96')} dument assermente,
              </p>
              <p className="italic text-[11px] -mt-2">
                I, the undersigned, {dotted(form.surveyorName, 'min-w-80')} duly sworn,
              </p>
              <p>
                du Cadastre dument assermente, designe pour proceder au bornage d'un immeuble bati (1) sis
              </p>
              <p className="italic text-[11px] -mt-2">
                of the Department of Surveys, appointed to mark out the boundaries of a developed or undeveloped (1) property situated at
              </p>
              <p>{dotted(form.locationKnownAs || record.locationDescription, 'w-full')}</p>
            </div>

            <div className="grid grid-cols-2 gap-x-8 text-[13px] leading-7 mt-3">
              <p>Commune {dotted('', 'min-w-40')}<br /><span className="italic text-[11px]">Council</span></p>
              <p>Arrondissement {dotted(record.arrondissement, 'min-w-40')}<br /><span className="italic text-[11px]">Sub-Division</span></p>
              <p>Departement {dotted(record.division, 'min-w-40')}<br /><span className="italic text-[11px]">Division</span></p>
              <p>Region {dotted(record.region, 'min-w-40')}<br /><span className="italic text-[11px]">Region</span></p>
            </div>

            <div className="text-[13px] leading-7 mt-5">
              <p>
                Republique du Cameroun, suivant demande (2) en date du {dotted(formatLongDate(form.surveyDate), 'min-w-52')}
              </p>
              <p className="italic text-[11px] -mt-2">
                Republic of Cameroon in accordance with application (2) dated on
              </p>
              <p>
                No. {dotted(form.applicationReference || selectedTask?._id, 'min-w-44')} de M. {dotted(record.ownerName, 'min-w-80')}
              </p>
            </div>

            <div className="mt-14 text-[13px]">
              <p>Nous nous sommes rendus sur les lieux, et en presence de :</p>
              <p className="italic text-[11px]">Visited the property in the presence of:</p>
              <div className="grid grid-cols-[1fr_260px] gap-4 mt-4">
                <div>
                  <p className="font-bold">MM. <span className="italic font-normal">Messrs</span></p>
                  {form.parties.map((party, index) => (
                    <p key={index} className="border-b border-dotted border-gray-500 h-8 pt-2 font-mono text-[11px]">{party.name}</p>
                  ))}
                </div>
                <div className="border-l border-gray-400 pl-4">
                  <p className="font-bold">(qualite) <span className="italic font-normal">(capacity)</span></p>
                  {form.parties.map((party, index) => (
                    <p key={index} className="border-b border-dotted border-gray-500 h-8 pt-2 font-mono text-[11px]">{party.capacity}</p>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-10">
              <h3 className="text-center font-bold uppercase border-t border-gray-700 pt-3">Description des limites</h3>
              <p className="text-center italic text-[11px]">Description of the boundaries</p>
              <table className="w-full border-collapse text-[11px] mt-4">
                <thead>
                  <tr className="bg-gray-100">
                    {['From', 'Bearing', 'Distance', 'To', 'X', 'Y', 'Remarks'].map((head) => (
                      <th key={head} className="border border-gray-700 px-2 py-1">{head}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {coordinates.slice(0, 7).map((coord, index) => (
                    <tr key={index}>
                      <td className="border border-gray-700 px-2 py-1 h-7">{coord.fromBeacon}</td>
                      <td className="border border-gray-700 px-2 py-1">{coord.bearing}</td>
                      <td className="border border-gray-700 px-2 py-1">{coord.distance}</td>
                      <td className="border border-gray-700 px-2 py-1">{coord.toBeacon}</td>
                      <td className="border border-gray-700 px-2 py-1">{coord.x}</td>
                      <td className="border border-gray-700 px-2 py-1">{coord.y}</td>
                      <td className="border border-gray-700 px-2 py-1">{coord.remarks}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-8 text-[13px] leading-7">
              <h3 className="text-center font-bold uppercase border-t border-gray-700 pt-3">Nature et consistance de l'immeuble</h3>
              <p className="text-center italic text-[11px] leading-tight">Description of the property</p>
              <p className="mt-3">
                L'immeuble consiste en une parcelle de terrain urbain, rural (1); bati, non bati (1), couvrant une contenance superficielle de {dotted(record.surfaceArea ? `${record.surfaceArea} m2` : '', 'min-w-40')}.
              </p>
              <p>{dotted(form.boundaryDescription, 'w-full')}</p>
            </div>

            <div className="mt-8 text-[13px] leading-7">
              <h3 className="text-center font-bold uppercase border-t border-gray-700 pt-3">Erreurs ou contestations</h3>
              <p className="text-center italic text-[11px] leading-tight">Errors or complaints</p>
              <p>{dotted(form.complaintStatus === 'none' ? 'No complaint recorded' : form.complaintStatus, 'w-full')}</p>
              <p>{dotted(form.complaintNotes, 'w-full')}</p>
            </div>

            <div className="mt-8 grid grid-cols-3 gap-8 text-center text-[12px]">
              <div className="pt-16 border-t border-gray-700">Les Riverains<br /><span className="italic">Owners of adjacent property</span></div>
              <div className="pt-16 border-t border-gray-700">Le Requerant<br /><span className="italic">Applicant</span><br />{record.ownerName}</div>
              <div className="pt-16 border-t border-gray-700">Le Geometre<br /><span className="italic">Surveyor</span><br />{form.surveyorName}</div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
