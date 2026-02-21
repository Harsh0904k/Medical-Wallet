
import React, { useState, useEffect } from 'react';
import Timeline from './Timeline';
import { fhirService } from '../services/fhirService';
import { AnyFhirResource, AuditEventResource, PatientResource } from '../types';
import { useAuth } from '../context/AuthContext';
import { ICONS } from '../constants';

interface PatientDashboardProps {
  activeView: string;
}

const PatientDashboard: React.FC<PatientDashboardProps> = ({ activeView }) => {
  const { user } = useAuth();
  const [history, setHistory] = useState<AnyFhirResource[]>([]);
  const [patient, setPatient] = useState<PatientResource | null>(null);
  const [showQR, setShowQR] = useState(false);
  const [qrToken, setQrToken] = useState('');
  const [expiryTime, setExpiryTime] = useState(0);
  const [logs, setLogs] = useState<AuditEventResource[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [viewingReport, setViewingReport] = useState<{src?: string, content?: string, title: string, type: 'image' | 'text'} | null>(null);

  useEffect(() => {
    if (!user || !user.patientId) return;

    const pId = user.patientId;
    
    // Seed initial data if needed
    fhirService.seedInitialData(pId);

    // Subscribe to History
    const unsubscribeHistory = fhirService.subscribeToPatientHistory(pId, (records) => {
      setHistory(records);
      setLoading(false);
    });

    // Subscribe to Patient Profile
    const unsubscribeProfile = fhirService.subscribeToPatientProfile(pId, (profile) => {
      setPatient(profile);
    });

    // Subscribe to Audit Logs
    const unsubscribeAudit = fhirService.subscribeToAuditLogs((auditLogs) => {
      setLogs(auditLogs);
    });

    // Cleanup listeners on unmount
    return () => {
      unsubscribeHistory();
      unsubscribeProfile();
      unsubscribeAudit();
    };
  }, [user]);

  const generateAccessQR = () => {
    if (!user?.patientId) return;
    const expires = Date.now() + 5 * 60 * 1000;
    const tokenPayload = btoa(JSON.stringify({ patientId: user.patientId, expires, signedBy: 'MedWallet' }));
    setQrToken(tokenPayload);
    setExpiryTime(5 * 60);
    setShowQR(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDownload = (doc: any) => {
    const form = doc.presentedForm?.[0];
    const title = (doc.code?.coding?.[0]?.display || 'medical_report').replace(/\s+/g, '_').toLowerCase();
    
    if (form) {
      const imgSrc = form.data ? `data:${form.contentType};base64,${form.data}` : form.url;
      if (!imgSrc) return;
      const link = document.createElement('a');
      link.href = imgSrc;
      link.download = `${title}.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } else {
      const textContent = doc.result?.[0]?.display || "No clinical data available.";
      const blob = new Blob([`MEDWALLET CLINICAL RECORD\n\nTitle: ${title}\nDate: ${new Date(doc.effectiveDateTime || doc.date).toLocaleString()}\n\n${textContent}`], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${title}.txt`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }
  };

  useEffect(() => {
    let timer: any;
    if (showQR && expiryTime > 0) {
      timer = setInterval(() => setExpiryTime(prev => prev - 1), 1000);
    } else if (expiryTime === 0 && showQR) {
      setShowQR(false);
    }
    return () => clearInterval(timer);
  }, [showQR, expiryTime]);

  const clinicalRecords = history.filter(r => 
    ['Condition', 'MedicationRequest', 'ClinicalImpression', 'Encounter'].includes(r.resourceType)
  );

  const documentRecords = history.filter(r => 
    ['DiagnosticReport', 'DocumentReference'].includes(r.resourceType)
  );

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] space-y-4">
        <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-slate-500 animate-pulse font-medium tracking-wide">Syncing Wallet...</p>
      </div>
    );
  }

  const renderDiagnosticVault = () => (
    <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4">
        <div>
          <h2 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight">Diagnostic Vault</h2>
          <p className="text-slate-500 text-sm font-medium">Lab results & imaging references.</p>
        </div>
        <div className="p-3 bg-rose-50 rounded-2xl text-rose-600 border border-rose-100 hidden md:block">
          {ICONS.File}
        </div>
      </div>

      <div className="bg-white rounded-[2rem] md:rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 md:p-8 space-y-4">
          {documentRecords.length > 0 ? (
            documentRecords.map((doc: any) => {
              const form = doc.presentedForm?.[0];
              const title = doc.code?.coding?.[0]?.display || doc.type?.coding?.[0]?.display || 'Medical Document';
              const imgSrc = form ? (form.data ? `data:${form.contentType};base64,${form.data}` : form.url) : null;
              const textSummary = doc.result?.[0]?.display;

              return (
                <div key={doc.id} className="group flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 md:p-6 bg-slate-50 rounded-2xl md:rounded-3xl border border-slate-100 hover:border-blue-200 transition-all gap-4">
                  <div className="flex items-center gap-4 md:gap-6">
                    <div className="w-12 h-12 md:w-14 md:h-14 bg-white rounded-xl md:rounded-2xl shadow-sm flex items-center justify-center text-blue-600 border border-slate-100">
                      {form ? ICONS.File : ICONS.Plus}
                    </div>
                    <div>
                      <p className="font-black text-slate-900 tracking-tight text-base md:text-lg leading-tight">
                        {title}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[10px] md:text-xs font-bold text-slate-500">{new Date(doc.effectiveDateTime || doc.date).toLocaleDateString()}</span>
                        <span className="w-1 h-1 bg-slate-300 rounded-full"></span>
                        <span className="text-[9px] md:text-[10px] font-black uppercase tracking-widest text-blue-500">{form ? 'Scanned Record' : 'Manual Entry'}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 w-full sm:w-auto">
                    <button 
                      onClick={() => setViewingReport({ 
                        src: imgSrc || undefined, 
                        content: textSummary, 
                        title, 
                        type: imgSrc ? 'image' : 'text' 
                      })}
                      className="flex-grow sm:flex-grow-0 px-4 py-2 bg-white text-blue-600 text-xs font-bold rounded-xl border border-slate-200 text-center active:scale-95 transition-all"
                    >
                      View Report
                    </button>
                    <button 
                      onClick={() => handleDownload(doc)}
                      className="p-2.5 text-slate-400 hover:text-blue-600 bg-white sm:bg-transparent rounded-xl border border-slate-200 sm:border-transparent active:scale-95 transition-all"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="text-center py-16 md:py-24 text-slate-300">
              <p className="font-black text-lg md:text-xl text-slate-400">No Documents</p>
              <p className="text-xs mt-2 font-medium">Your reports will appear here in real-time.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  const renderClinicalTimeline = () => (
    <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4">
        <div>
          <h2 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight">Clinical Timeline</h2>
          <p className="text-slate-500 text-sm font-medium">History of medical encounters.</p>
        </div>
        <div className="p-3 bg-indigo-50 rounded-2xl text-indigo-600 border border-indigo-100 hidden md:block">
          {ICONS.History}
        </div>
      </div>

      <div className="bg-white rounded-[2rem] md:rounded-[2.5rem] border border-slate-200 p-6 md:p-10 shadow-sm">
        {clinicalRecords.length > 0 ? (
          <Timeline resources={clinicalRecords} />
        ) : (
          <div className="text-center py-20 text-slate-400">
            <p className="font-black">Empty Record</p>
          </div>
        )}
      </div>
    </div>
  );

  const renderHealthProfile = () => (
    <div className="space-y-6 md:space-y-8 animate-in fade-in duration-500 pb-10">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl md:text-4xl font-black text-slate-900 tracking-tight">Health Profile</h2>
          <p className="text-slate-500 text-sm font-medium">Secure identity for <span className="text-blue-600 font-black">{user?.name}</span></p>
        </div>
        {!showQR && (
          <button 
            onClick={generateAccessQR}
            className="w-full md:w-auto flex items-center justify-center gap-3 px-8 py-4 bg-blue-600 text-white rounded-2xl hover:bg-blue-700 shadow-xl transition-all font-black active:scale-95 text-xs uppercase tracking-widest"
          >
            {ICONS.QR} Authorize Access
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 md:gap-8">
        <div className="lg:col-span-8 space-y-6 md:space-y-8 order-2 lg:order-1">
          <div className="bg-gradient-to-br from-indigo-600 to-blue-700 text-white rounded-[2rem] md:rounded-[2.5rem] p-6 md:p-10 shadow-2xl relative overflow-hidden border-4 border-white">
            <div className="relative z-10 flex flex-col md:flex-row justify-between gap-6">
              <div className="flex items-center gap-4 md:gap-8">
                 <div className="w-16 h-16 md:w-24 md:h-24 rounded-2xl md:rounded-[2rem] bg-white/20 flex items-center justify-center backdrop-blur-md border border-white/20 text-2xl md:text-4xl font-black">
                   {user?.name[0]}
                 </div>
                 <div>
                   <h4 className="text-xl md:text-3xl font-black mb-1 tracking-tighter">{user?.name}</h4>
                   <div className="flex items-center gap-2">
                     <span className="px-2 py-0.5 bg-black/20 rounded-lg text-[9px] font-black uppercase tracking-widest border border-white/10">{patient?.gender}</span>
                     <span className="text-blue-100/80 font-bold text-xs md:text-sm">{patient?.birthDate}</span>
                   </div>
                 </div>
              </div>
            </div>
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6 pt-8 mt-8 border-t border-white/10 relative z-10">
              <div>
                 <p className="text-[9px] font-black uppercase tracking-widest opacity-60 mb-1">Blood</p>
                 <p className="font-black text-base md:text-lg">O+</p>
              </div>
              <div>
                 <p className="text-[9px] font-black uppercase tracking-widest opacity-60 mb-1">Organ Donor</p>
                 <p className="font-black text-base md:text-lg">Yes</p>
              </div>
              <div className="col-span-2 md:col-span-1">
                 <p className="text-[9px] font-black uppercase tracking-widest opacity-60 mb-1">Registry ID</p>
                 <p className="font-mono text-[10px] truncate bg-black/10 px-2 py-1 rounded-lg border border-white/10">{patient?.id}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-[2rem] border border-slate-200 p-6 md:p-10 shadow-sm">
            <h3 className="text-xs font-black text-slate-900 mb-4 uppercase tracking-[0.2em] flex items-center gap-3">
              <span className="p-2 bg-emerald-50 rounded-lg text-emerald-600">{ICONS.Shield}</span>
              System Status: Connected
            </h3>
            <p className="text-slate-500 text-sm leading-relaxed font-medium">
              Your medical wallet is currently connected to the HL7 FHIR stream. Any updates made by clinical staff will appear instantly.
            </p>
          </div>
        </div>

        <div className="lg:col-span-4 space-y-6 md:space-y-8 order-1 lg:order-2">
          {showQR && (
            <div className="bg-slate-900 text-white rounded-[2rem] md:rounded-[2.5rem] p-6 md:p-10 shadow-2xl flex flex-col items-center animate-in fade-in zoom-in duration-300 border border-slate-800 ring-4 ring-blue-500/10">
               <div className="bg-white p-4 md:p-6 rounded-2xl md:rounded-[2rem] mb-6 md:mb-8 shadow-inner relative">
                  <img 
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${qrToken}`} 
                    alt="Access QR" 
                    className="w-40 h-40 md:w-48 md:h-48"
                  />
                  <div className="absolute inset-0 border-4 border-blue-500/20 rounded-[2rem] pointer-events-none animate-pulse"></div>
               </div>
               <p className="text-slate-400 text-[10px] md:text-xs text-center mb-6 leading-relaxed font-medium">
                 Scan to establish a 5-min FHIR session.
               </p>
               <div className="w-full flex items-center justify-between bg-slate-800/50 p-4 rounded-xl mb-4">
                 <span className="text-[9px] font-black text-slate-500 uppercase">Revokes In</span>
                 <span className="text-amber-400 font-black tabular-nums">{Math.floor(expiryTime / 60)}:{(expiryTime % 60).toString().padStart(2, '0')}</span>
               </div>
               <button 
                onClick={() => setShowQR(false)}
                className="w-full py-3 md:py-4 bg-rose-500/10 hover:bg-rose-500 text-rose-400 hover:text-white rounded-xl font-black text-[10px] uppercase tracking-widest"
               >
                 Terminate Sharing
               </button>
            </div>
          )}

          <div className="bg-white rounded-[2rem] p-6 border border-slate-200 shadow-sm">
            <h3 className="text-[9px] font-black text-slate-400 mb-6 uppercase tracking-[0.2em] flex items-center gap-2">
              {ICONS.Shield} Privacy Log
            </h3>
            <div className="space-y-4">
              {logs.slice(0, 3).map(log => (
                <div key={log.id} className="flex gap-4 group">
                  <div className="flex-shrink-0 w-1 h-8 bg-slate-100 rounded-full group-hover:bg-blue-400 transition-colors"></div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold text-slate-800 truncate">
                      {log.type.display} by {log.agent[0].name}
                    </p>
                    <p className="text-[8px] text-slate-400 font-black uppercase mt-1">
                      {new Date(log.recorded).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {viewingReport && (
        <div className="fixed inset-0 z-[100] bg-slate-900/95 backdrop-blur-md flex flex-col p-4 md:p-10 animate-in fade-in duration-300">
           <div className="flex justify-between items-center mb-6 text-white max-w-5xl mx-auto w-full">
              <h3 className="text-lg font-black uppercase tracking-widest">{viewingReport.title}</h3>
              <button 
                onClick={() => setViewingReport(null)}
                className="p-3 bg-white/10 rounded-2xl hover:bg-rose-500 transition-all text-white active:scale-95"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
              </button>
           </div>
           
           <div className="flex-grow flex items-center justify-center overflow-hidden max-w-5xl mx-auto w-full">
              {viewingReport.type === 'image' && viewingReport.src ? (
                <img 
                  src={viewingReport.src} 
                  alt="Report" 
                  className="max-w-full max-h-full object-contain rounded-2xl shadow-2xl border border-white/10"
                />
              ) : (
                <div className="w-full h-full bg-white rounded-3xl p-8 md:p-12 overflow-y-auto shadow-2xl">
                   <div className="max-w-2xl mx-auto">
                     <div className="flex items-center gap-4 mb-8 pb-6 border-b border-slate-100">
                        <div className="p-4 bg-blue-50 rounded-2xl text-blue-600">{ICONS.File}</div>
                        <div>
                           <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Clinical Laboratory Record</p>
                           <h4 className="text-2xl font-black text-slate-900">{viewingReport.title}</h4>
                        </div>
                     </div>
                     <pre className="text-sm md:text-base text-slate-600 font-medium leading-relaxed whitespace-pre-wrap font-sans">
                        {viewingReport.content}
                     </pre>
                   </div>
                </div>
              )}
           </div>

           <div className="mt-6 flex justify-center">
              <button 
                onClick={() => {
                   if (viewingReport.type === 'image' && viewingReport.src) {
                      const link = document.createElement('a');
                      link.href = viewingReport.src;
                      link.download = `medwallet_${viewingReport.title.replace(/\s+/g, '_')}.jpg`;
                      link.click();
                   } else {
                      const blob = new Blob([viewingReport.content || ""], { type: 'text/plain' });
                      const url = URL.createObjectURL(blob);
                      const link = document.createElement('a');
                      link.href = url;
                      link.download = `medwallet_${viewingReport.title.replace(/\s+/g, '_')}.txt`;
                      link.click();
                      URL.revokeObjectURL(url);
                   }
                }}
                className="px-10 py-4 bg-blue-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl active:scale-95"
              >
                Save Record to Device
              </button>
           </div>
        </div>
      )}
    </div>
  );

  const getActiveViewContent = () => {
    switch (activeView) {
      case 'records': return renderClinicalTimeline();
      case 'documents': return renderDiagnosticVault();
      default: return renderHealthProfile();
    }
  };

  return getActiveViewContent();
};

export default PatientDashboard;
