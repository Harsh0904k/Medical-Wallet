
import React, { useState, useRef, useEffect } from 'react';
import { fhirService } from '../services/fhirService';
import { PatientResource, DiagnosticReportResource } from '../types';
import { useAuth } from '../context/AuthContext';
import { ICONS } from '../constants';
import QRScanner from './QRScanner';

const ReceptionDashboard: React.FC = () => {
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<PatientResource | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [reportData, setReportData] = useState({ title: '', category: 'Laboratory', summary: '' });
  
  // Session Management State
  const [timeLeft, setTimeLeft] = useState<number | null>(null);

  // Manual Builder State
  const [isManualMode, setIsManualMode] = useState(false);
  const [manualMetrics, setManualMetrics] = useState({
    cbc: { hb: '', wbc: '', platelets: '' },
    lipid: { total: '', hdl: '', ldl: '', tri: '' },
    vitals: { bp: '', hr: '', spo2: '' }
  });

  // Session Management Effect
  useEffect(() => {
    if (!selectedPatient) {
      setTimeLeft(null);
      return;
    }

    setTimeLeft(300); // 5 minutes

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev === null) return null;
        if (prev <= 1) {
          clearInterval(timer);
          handleTerminateSession("Auto-timeout");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [selectedPatient]);

  const handleTerminateSession = async (reason: string = "Manual logout") => {
    if (selectedPatient) {
      await fhirService.logEvent({
        resourceType: 'AuditEvent',
        type: { code: 'E', display: 'Execute' },
        action: 'E',
        recorded: new Date().toISOString(),
        outcome: '0',
        agent: [{ name: user?.name || 'Admin', requestor: true }],
        entity: [{ what: { reference: `Patient/${selectedPatient.id}` }, name: `Intake Session Ended: ${reason}` }]
      });
    }
    setSelectedPatient(null);
    setSelectedFile(null);
    setFilePreview(null);
    setIsManualMode(false);
    setTimeLeft(null);
  };

  const handleQRDetected = async (qrData: string) => {
    setIsScanning(false);
    setIsVerifying(true);
    try {
      const payload = JSON.parse(atob(qrData));
      const { patientId, expires } = payload;
      if (Date.now() > expires) {
        alert("Wallet access token expired. Patient must regenerate QR.");
        setIsVerifying(false);
        return;
      }
      const patient = await fhirService.getPatient(patientId);
      if (patient) {
        setSelectedPatient(patient);
        setSelectedFile(null);
        setFilePreview(null);
        await fhirService.logEvent({
          resourceType: 'AuditEvent',
          type: { code: 'R', display: 'Read' },
          action: 'R',
          recorded: new Date().toISOString(),
          outcome: '0',
          agent: [{ name: user?.name || 'Admin', requestor: true }],
          entity: [{ what: { reference: `Patient/${patient.id}` }, name: 'Admin QR Access' }]
        });
      }
    } catch (err) {
      alert("Invalid QR format.");
    } finally {
      setIsVerifying(false);
    }
  };

  const compressImageToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onerror = (error) => reject(error);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target?.result as string;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const MAX_WIDTH = 800;
          const MAX_HEIGHT = 800;
          let width = img.width;
          let height = img.height;
          if (width > height) {
            if (width > MAX_WIDTH) {
              height *= MAX_WIDTH / width;
              width = MAX_WIDTH;
            }
          } else {
            if (height > MAX_HEIGHT) {
              width *= MAX_HEIGHT / height;
              height = MAX_HEIGHT;
            }
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) return reject(new Error('Canvas context not available'));
          ctx.drawImage(img, 0, 0, width, height);
          const base64Data = canvas.toDataURL('image/jpeg', 0.6).split(',')[1];
          resolve(base64Data);
        };
      };
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFile(file);
      setFilePreview(URL.createObjectURL(file));
    }
  };

  const formatManualSummary = () => {
    let summary = "";
    if (manualMetrics.cbc.hb || manualMetrics.cbc.wbc || manualMetrics.cbc.platelets) {
      summary += "COMPLETE BLOOD COUNT:\n";
      if (manualMetrics.cbc.hb) summary += `• Hemoglobin: ${manualMetrics.cbc.hb} g/dL\n`;
      if (manualMetrics.cbc.wbc) summary += `• WBC Count: ${manualMetrics.cbc.wbc} 10^3/µL\n`;
      if (manualMetrics.cbc.platelets) summary += `• Platelets: ${manualMetrics.cbc.platelets} 10^3/µL\n`;
      summary += "\n";
    }
    if (manualMetrics.lipid.total || manualMetrics.lipid.hdl || manualMetrics.lipid.ldl) {
      summary += "LIPID PROFILE:\n";
      if (manualMetrics.lipid.total) summary += `• Total Cholesterol: ${manualMetrics.lipid.total} mg/dL\n`;
      if (manualMetrics.lipid.hdl) summary += `• HDL: ${manualMetrics.lipid.hdl} mg/dL\n`;
      if (manualMetrics.lipid.ldl) summary += `• LDL: ${manualMetrics.lipid.ldl} mg/dL\n`;
      if (manualMetrics.lipid.tri) summary += `• Triglycerides: ${manualMetrics.lipid.tri} mg/dL\n`;
      summary += "\n";
    }
    if (manualMetrics.vitals.bp || manualMetrics.vitals.hr || manualMetrics.vitals.spo2) {
      summary += "VITAL SIGNS:\n";
      if (manualMetrics.vitals.bp) summary += `• Blood Pressure: ${manualMetrics.vitals.bp} mmHg\n`;
      if (manualMetrics.vitals.hr) summary += `• Heart Rate: ${manualMetrics.vitals.hr} bpm\n`;
      if (manualMetrics.vitals.spo2) summary += `• SpO2: ${manualMetrics.vitals.spo2} %\n`;
    }
    return summary.trim() || reportData.summary;
  };

  const handleUpdateReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient) return;
    
    const finalSummary = isManualMode ? formatManualSummary() : reportData.summary;
    const finalTitle = isManualMode ? "Structured Laboratory Report" : reportData.title;

    if (!finalSummary || !finalTitle) {
      alert("Validation Error: Please enter a report title and metrics.");
      return;
    }

    setIsSubmitting(true);
    
    try {
      let embeddedBase64 = '';
      if (selectedFile) {
        embeddedBase64 = await compressImageToBase64(selectedFile);
      }

      const attribution = `${user?.name} | Registry Desk | Intake Admin | Reception`;

      const newReport: Omit<DiagnosticReportResource, 'id'> = {
        resourceType: 'DiagnosticReport',
        status: 'final',
        category: [{ coding: [{ display: reportData.category }] }],
        code: { coding: [{ display: finalTitle }] },
        subject: { reference: `Patient/${selectedPatient.id}` },
        effectiveDateTime: new Date().toISOString(),
        performer: [{ display: attribution }],
        result: [{ reference: `Observation/new`, display: finalSummary }],
        ...(embeddedBase64 && { 
          presentedForm: [{ 
            contentType: 'image/jpeg', 
            data: embeddedBase64, 
            title: finalTitle 
          }] 
        })
      };

      await fhirService.addResource(newReport as any, user?.name || 'Reception');
      
      handleTerminateSession("Successful Sync");
      alert(`Wallet synchronization complete for ${selectedPatient.name[0].given[0]}`);
    } catch (err) {
      console.error("Sync error:", err);
      alert("Registry Sync failure.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const getTimerColor = () => {
    if (timeLeft === null) return 'bg-indigo-600';
    if (timeLeft < 30) return 'bg-rose-600 animate-pulse';
    if (timeLeft < 120) return 'bg-amber-500';
    return 'bg-indigo-600';
  };

  if (isScanning) return <QRScanner onScan={handleQRDetected} onClose={() => setIsScanning(false)} />;
  if (isVerifying) return <div className="h-[60vh] flex flex-col items-center justify-center space-y-4"><div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div><p className="text-slate-500 font-bold uppercase tracking-widest text-xs">Authorizing Access...</p></div>;

  return (
    <div className="space-y-6 md:space-y-8 max-w-6xl mx-auto pb-20 md:pb-0">
      {/* Session Countdown Banner */}
      {timeLeft !== null && (
        <div className={`sticky top-0 z-[60] -mx-4 md:-mx-12 -mt-4 md:-mt-12 mb-4 md:mb-12 py-3 px-6 text-white flex justify-between items-center transition-colors duration-500 ${getTimerColor()} shadow-lg`}>
          <div className="flex items-center gap-3">
             <div className="bg-white/20 p-1.5 rounded-lg">{ICONS.Shield}</div>
             <p className="text-[10px] font-black uppercase tracking-widest">Intake Session Security</p>
          </div>
          <div className="flex items-center gap-4">
             <div className="flex flex-col items-end">
                <p className="text-[8px] font-black uppercase opacity-60 leading-none mb-1">Time Remaining</p>
                <p className="text-lg font-black tabular-nums leading-none">
                  {Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}
                </p>
             </div>
          </div>
        </div>
      )}

      <div className="bg-white p-6 md:p-10 rounded-[2rem] md:rounded-[2.5rem] border border-slate-200 shadow-xl flex flex-col md:flex-row gap-6 md:gap-8 items-center text-center md:text-left">
         <div className="bg-indigo-600 p-4 md:p-6 rounded-2xl md:rounded-[2rem] text-white shadow-xl">
           {ICONS.Staff}
         </div>
         <div className="flex-grow">
           <h2 className="text-xl md:text-3xl font-black text-slate-900 tracking-tight leading-tight">Admin Intake</h2>
           <p className="text-slate-500 text-xs md:text-sm font-medium">Capture clinical documents for patient wallet sync.</p>
         </div>
         {!selectedPatient && (
           <button 
             onClick={() => setIsScanning(true)}
             className="w-full md:w-auto px-8 py-4 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-all flex items-center justify-center gap-3 active:scale-95 shadow-lg text-xs uppercase tracking-widest"
           >
             {ICONS.QR} Verify Identity
           </button>
         )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 md:gap-8">
        <div className="lg:col-span-4">
           {selectedPatient ? (
             <div className="bg-white rounded-[2rem] border border-slate-200 p-6 md:p-8 shadow-sm space-y-6 animate-in zoom-in duration-500">
                <div className="flex items-center gap-4">
                   <div className="w-14 h-14 bg-indigo-50 rounded-xl flex items-center justify-center text-lg font-bold text-indigo-600 border-2 border-white shadow-md">
                      {selectedPatient.name[0].given[0][0]}{selectedPatient.name[0].family[0]}
                   </div>
                   <div className="min-w-0">
                      <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Authorized Registry Session</p>
                      <h3 className="text-lg font-bold text-slate-900 truncate">{selectedPatient.name[0].given[0]} {selectedPatient.name[0].family}</h3>
                   </div>
                </div>
                <div className="grid grid-cols-1 gap-4 pt-4 border-t border-slate-50">
                  <div className="space-y-1">
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Date of Birth</p>
                    <p className="text-xs font-bold text-slate-700">{selectedPatient.birthDate}</p>
                  </div>
                  <div className="flex flex-col gap-2">
                    <button 
                      onClick={() => setIsManualMode(!isManualMode)} 
                      className={`w-full py-3 px-4 rounded-xl text-[10px] font-black uppercase tracking-widest border-2 transition-all ${isManualMode ? 'bg-indigo-50 border-indigo-200 text-indigo-600' : 'bg-slate-50 border-slate-100 text-slate-500 hover:border-indigo-200'}`}
                    >
                      {isManualMode ? 'Standard Capture' : 'Manual Entry Mode'}
                    </button>
                    <button onClick={() => handleTerminateSession("Manual Cancel")} className="text-[9px] font-black text-rose-600 uppercase tracking-widest text-center hover:underline py-2">Revoke Access</button>
                  </div>
                </div>
             </div>
           ) : (
             <div className="bg-slate-100/50 rounded-[2rem] border-4 border-dashed border-slate-200 h-48 lg:h-full flex flex-col items-center justify-center p-8 text-center space-y-4">
                <div className="p-4 bg-white rounded-2xl shadow-sm text-slate-200">{ICONS.QR}</div>
                <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Awaiting Scanner</p>
                <p className="text-[10px] text-slate-400 max-w-[180px]">Scan a patient wallet to begin high-speed record synchronization.</p>
             </div>
           )}
        </div>

        <div className="lg:col-span-8">
          <div className="bg-white rounded-[2rem] border border-slate-200 p-6 md:p-8 shadow-sm">
            {selectedPatient ? (
              <form onSubmit={handleUpdateReport} className="space-y-8">
                {isManualMode ? (
                  <div className="space-y-8 animate-in slide-in-from-right-4 duration-500">
                    <div className="flex items-center gap-3 mb-2">
                       <div className="p-2 bg-indigo-50 rounded-lg text-indigo-600">{ICONS.Plus}</div>
                       <h3 className="text-lg font-black text-slate-900">Lab Data Entry</h3>
                    </div>

                    <div className="space-y-4 p-6 bg-slate-50 rounded-3xl border border-slate-100">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">1. CBC Metrics</p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-slate-500 ml-1">Hb (g/dL)</label>
                          <input type="number" step="0.1" value={manualMetrics.cbc.hb} onChange={e => setManualMetrics({...manualMetrics, cbc: {...manualMetrics.cbc, hb: e.target.value}})} className="w-full px-4 py-2.5 rounded-xl border-2 border-white focus:border-indigo-500 outline-none transition-all text-xs font-bold" />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-slate-500 ml-1">WBC (10^3/µL)</label>
                          <input type="number" step="0.1" value={manualMetrics.cbc.wbc} onChange={e => setManualMetrics({...manualMetrics, cbc: {...manualMetrics.cbc, wbc: e.target.value}})} className="w-full px-4 py-2.5 rounded-xl border-2 border-white focus:border-indigo-500 outline-none transition-all text-xs font-bold" />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-slate-500 ml-1">Plt (10^3/µL)</label>
                          <input type="number" value={manualMetrics.cbc.platelets} onChange={e => setManualMetrics({...manualMetrics, cbc: {...manualMetrics.cbc, platelets: e.target.value}})} className="w-full px-4 py-2.5 rounded-xl border-2 border-white focus:border-indigo-500 outline-none transition-all text-xs font-bold" />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4 p-6 bg-slate-50 rounded-3xl border border-slate-100">
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">2. Lipids</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-slate-500 ml-1">Total</label>
                          <input type="number" value={manualMetrics.lipid.total} onChange={e => setManualMetrics({...manualMetrics, lipid: {...manualMetrics.lipid, total: e.target.value}})} className="w-full px-4 py-2.5 rounded-xl border-2 border-white focus:border-indigo-500 outline-none transition-all text-xs font-bold" />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-slate-500 ml-1">HDL</label>
                          <input type="number" value={manualMetrics.lipid.hdl} onChange={e => setManualMetrics({...manualMetrics, lipid: {...manualMetrics.lipid, hdl: e.target.value}})} className="w-full px-4 py-2.5 rounded-xl border-2 border-white focus:border-indigo-500 outline-none transition-all text-xs font-bold" />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-slate-500 ml-1">LDL</label>
                          <input type="number" value={manualMetrics.lipid.ldl} onChange={e => setManualMetrics({...manualMetrics, lipid: {...manualMetrics.lipid, ldl: e.target.value}})} className="w-full px-4 py-2.5 rounded-xl border-2 border-white focus:border-indigo-500 outline-none transition-all text-xs font-bold" />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-slate-500 ml-1">Trig</label>
                          <input type="number" value={manualMetrics.lipid.tri} onChange={e => setManualMetrics({...manualMetrics, lipid: {...manualMetrics.lipid, tri: e.target.value}})} className="w-full px-4 py-2.5 rounded-xl border-2 border-white focus:border-indigo-500 outline-none transition-all text-xs font-bold" />
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-5 animate-in slide-in-from-left-4 duration-500">
                    <div className="space-y-2">
                      <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest ml-1">Documentation Title</label>
                      <input required type="text" placeholder="e.g. Annual Blood Panel" value={reportData.title} onChange={e => setReportData({...reportData, title: e.target.value})} className="w-full px-5 py-3 rounded-xl border-2 border-slate-50 bg-slate-50 focus:bg-white focus:border-indigo-500 outline-none transition-all text-xs font-medium" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest ml-1">Observation Summary</label>
                      <textarea required rows={4} placeholder="Brief clinical findings..." value={reportData.summary} onChange={e => setReportData({...reportData, summary: e.target.value})} className="w-full px-5 py-3 rounded-xl border-2 border-slate-50 bg-slate-50 focus:bg-white focus:border-indigo-500 outline-none transition-all text-xs font-medium resize-none" />
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest ml-1">Scan Reference Image</label>
                  <div onClick={() => fileInputRef.current?.click()} className={`relative w-full h-32 rounded-3xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer overflow-hidden transition-all ${filePreview ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 bg-slate-50 hover:border-indigo-300'}`}>
                    {filePreview ? (
                      <>
                        <img src={filePreview} alt="Preview" className="w-full h-full object-cover opacity-60" />
                        <div className="absolute inset-0 flex items-center justify-center">
                           <span className="bg-white/90 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase shadow-sm">Recapture Document</span>
                        </div>
                      </>
                    ) : (
                      <div className="text-center p-4">
                        <div className="mb-2 flex justify-center text-slate-300">{ICONS.Plus}</div>
                        <span className="text-[9px] font-bold text-slate-400 uppercase">Sync Physical Record</span>
                      </div>
                    )}
                  </div>
                  <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/*" />
                </div>
                
                <button 
                  type="submit" 
                  disabled={isSubmitting} 
                  className="w-full py-5 bg-indigo-600 text-white rounded-2xl font-black text-xs uppercase tracking-[0.2em] shadow-xl active:scale-95 disabled:opacity-50 disabled:bg-slate-300 flex items-center justify-center gap-3 transition-all"
                >
                  {isSubmitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      Committing...
                    </>
                  ) : 'Sync with Mobile Wallet'}
                </button>
              </form>
            ) : (
              <div className="py-20 text-center space-y-4">
                <div className="w-16 h-16 bg-slate-50 rounded-3xl flex items-center justify-center mx-auto text-slate-200 border border-slate-100">{ICONS.Shield}</div>
                <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Session Encryption Off</p>
                <p className="text-[10px] text-slate-400 leading-relaxed px-12">Registry access requires a 2nd-factor scan from the patient's device.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReceptionDashboard;
