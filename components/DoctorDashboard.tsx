
import React, { useState, useEffect } from 'react';
import Timeline from './Timeline';
import { fhirService } from '../services/fhirService';
import { AnyFhirResource, PatientResource, PractitionerResource } from '../types';
import { useAuth } from '../context/AuthContext';
import { ICONS } from '../constants';
import QRScanner from './QRScanner';

const DoctorDashboard: React.FC = () => {
  const { user } = useAuth();
  const [practitionerProfile, setPractitionerProfile] = useState<PractitionerResource | null>(null);
  const [activePatient, setActivePatient] = useState<PatientResource | null>(null);
  const [history, setHistory] = useState<AnyFhirResource[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [activeTab, setActiveTab] = useState<'history' | 'add'>('history');
  
  const [clinicalNote, setClinicalNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Session Management State
  const [timeLeft, setTimeLeft] = useState<number | null>(null);

  useEffect(() => {
    const loadDoctorProfile = async () => {
      if (user?.practitionerId) {
        const profile = await fhirService.getPractitioner(user.practitionerId);
        if (profile) {
          setPractitionerProfile(profile);
        }
      }
    };
    loadDoctorProfile();
  }, [user]);

  // Real-time listener for the active patient session
  useEffect(() => {
    if (!activePatient?.id) {
      setTimeLeft(null);
      return;
    }

    const unsubscribe = fhirService.subscribeToPatientHistory(activePatient.id, (records) => {
      setHistory(records);
    });

    // Start 5-minute countdown (300 seconds)
    setTimeLeft(300);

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

    return () => {
      unsubscribe();
      clearInterval(timer);
    };
  }, [activePatient]);

  const handleTerminateSession = async (reason: string = "Manual logout") => {
    if (activePatient) {
      await fhirService.logEvent({
        resourceType: 'AuditEvent',
        type: { code: 'E', display: 'Execute' },
        action: 'E',
        recorded: new Date().toISOString(),
        outcome: '0',
        agent: [{ name: user?.name || 'Dr.', requestor: true }],
        entity: [{ what: { reference: `Patient/${activePatient.id}` }, name: `Session Terminated: ${reason}` }]
      });
    }
    setActivePatient(null);
    setHistory([]);
    setClinicalNote('');
    setTimeLeft(null);
  };

  const handleQRDetected = async (qrData: string) => {
    setIsScanning(false);
    setIsVerifying(true);
    try {
      const payload = JSON.parse(atob(qrData));
      const { patientId, expires } = payload;
      if (Date.now() > expires) {
        alert("Wallet access token expired. Please ask the patient to regenerate.");
        setIsVerifying(false);
        return;
      }
      const patient = await fhirService.getPatient(patientId);
      if (patient) {
        setActivePatient(patient);
        await fhirService.logEvent({
          resourceType: 'AuditEvent',
          type: { code: 'R', display: 'Read' },
          action: 'R',
          recorded: new Date().toISOString(),
          outcome: '0',
          agent: [{ name: user?.name || 'Dr.', requestor: true }],
          entity: [{ what: { reference: `Patient/${patient.id}` }, name: 'Secure QR Access' }]
        });
      }
    } catch (err) {
      alert("Invalid QR structure.");
    } finally {
      setIsVerifying(false);
    }
  };

  const handleAddClinicalNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePatient || !clinicalNote.trim()) return;
    setIsSubmitting(true);

    let providerDisplay = user?.name || 'Doctor';
    if (practitionerProfile) {
      const hospital = practitionerProfile.extension?.find(ex => ex.url.includes('hospital-name'))?.valueString || 'Facility';
      const degree = practitionerProfile.qualification?.[0]?.code?.text || '';
      const specialization = practitionerProfile.extension?.find(ex => ex.url.includes('specialization'))?.valueString || '';
      providerDisplay = `${user?.name} | ${hospital} | ${degree} | ${specialization}`;
    }

    const newNote: any = {
      resourceType: 'ClinicalImpression',
      status: 'completed',
      subject: { reference: `Patient/${activePatient.id}` },
      date: new Date().toISOString(),
      summary: clinicalNote,
      assessor: { 
        reference: `Practitioner/${user?.practitionerId || user?.id}`, 
        display: providerDisplay 
      }
    };

    try {
      await fhirService.addResource(newNote, user?.name || 'Doctor');
      setClinicalNote('');
      setActiveTab('history');
    } catch (err) {
      alert("Encryption/Registry Error.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isScanning) return <QRScanner onScan={handleQRDetected} onClose={() => setIsScanning(false)} />;
  if (isVerifying) return <div className="h-[60vh] flex flex-col items-center justify-center space-y-4"><div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div><p className="text-slate-500 font-bold uppercase tracking-widest text-xs">Decrypting Access Token...</p></div>;

  if (!activePatient) {
    return (
      <div className="max-w-4xl mx-auto py-10 md:py-20 px-4">
        <div className="bg-white p-8 md:p-12 rounded-[2.5rem] border border-slate-200 shadow-xl space-y-6 md:space-y-8 text-center animate-in fade-in slide-in-from-bottom-8">
          <div className="w-20 h-20 md:w-24 md:h-24 bg-blue-50 rounded-[2rem] flex items-center justify-center text-blue-600 mx-auto border border-blue-100 shadow-inner">
             <svg className="w-10 h-10 md:w-12 md:h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z"></path></svg>
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl md:text-4xl font-black text-slate-900 tracking-tight leading-tight">Registry Locked</h2>
            <p className="text-slate-600 text-sm md:text-base max-w-sm mx-auto font-medium">Clinician credentials verified. Scan a patient's mobile MedWallet to open a secure 5-minute FHIR session.</p>
          </div>
          <button 
            onClick={() => setIsScanning(true)}
            className="w-full py-4 md:py-5 bg-blue-600 text-white rounded-2xl font-black text-lg md:text-xl hover:bg-blue-700 shadow-xl active:scale-95 transition-all flex items-center justify-center gap-4"
          >
            {ICONS.QR} Authorize Session
          </button>
        </div>
      </div>
    );
  }

  // Timer Color logic
  const getTimerColor = () => {
    if (timeLeft === null) return 'bg-emerald-600';
    if (timeLeft < 30) return 'bg-rose-600 animate-pulse';
    if (timeLeft < 120) return 'bg-amber-500';
    return 'bg-emerald-600';
  };

  return (
    <div className="relative animate-in fade-in duration-500 pb-20 md:pb-0">
      {/* Session Countdown Header - Changed from sticky to relative to allow scrolling */}
      {timeLeft !== null && (
        <div className={`relative z-[60] -mx-4 md:-mx-12 -mt-4 md:-mt-12 mb-4 md:mb-12 py-3 px-6 text-white flex justify-between items-center transition-colors duration-500 ${getTimerColor()}`}>
          <div className="flex items-center gap-3">
             <div className="bg-white/20 p-1.5 rounded-lg">{ICONS.Shield}</div>
             <p className="text-[10px] font-black uppercase tracking-widest">Active Clinical Session Security</p>
          </div>
          <div className="flex items-center gap-4">
             <div className="flex flex-col items-end">
                <p className="text-[8px] font-black uppercase opacity-60 leading-none mb-1">Session Expiring In</p>
                <p className="text-lg font-black tabular-nums leading-none">
                  {Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}
                </p>
             </div>
          </div>
        </div>
      )}

      {/* Patient Header - Changed from sticky to relative to allow scrolling */}
      <div className="relative z-40 bg-white border-b border-slate-200 shadow-md -mx-4 md:-mx-12 transition-all">
        <div className="max-w-7xl mx-auto px-4 md:px-12 py-4 md:py-8">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="flex gap-4 md:gap-6 items-center w-full md:w-auto">
              <div className="w-14 h-14 md:w-20 md:h-20 rounded-2xl md:rounded-3xl bg-indigo-50 border-2 border-white shadow-md flex items-center justify-center text-xl md:text-3xl font-bold text-indigo-600">
                {activePatient.name[0].given[0][0]}{activePatient.name[0].family[0]}
              </div>
              <div className="flex-grow">
                <h2 className="text-xl md:text-3xl font-black text-slate-900 tracking-tight leading-tight">
                  {activePatient.name[0].given[0]} {activePatient.name[0].family}
                </h2>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-[10px] md:text-sm font-bold text-emerald-600 flex items-center gap-1.5 uppercase">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span> Encrypted Registry Link
                  </span>
                </div>
              </div>
            </div>
            <button 
              onClick={() => handleTerminateSession("Manual Revoke")} 
              className="w-full md:w-auto px-8 py-3 bg-slate-100 hover:bg-rose-50 hover:text-rose-600 text-slate-600 rounded-xl text-xs font-black uppercase tracking-widest transition-all border-2 border-transparent active:scale-95"
            >
              Close Session
            </button>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 md:px-12 flex items-center border-t border-slate-50">
          <button 
            onClick={() => setActiveTab('history')} 
            className={`flex-1 md:flex-none md:w-48 px-4 py-4 font-black text-[10px] md:text-xs uppercase tracking-widest border-b-4 transition-all text-center ${activeTab === 'history' ? 'border-blue-600 text-blue-600 bg-blue-50/30' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
          >
            Clinical Timeline
          </button>
          <button 
            onClick={() => setActiveTab('add')} 
            className={`flex-1 md:flex-none md:w-48 px-4 py-4 font-black text-[10px] md:text-xs uppercase tracking-widest border-b-4 transition-all text-center ${activeTab === 'add' ? 'border-blue-600 text-blue-600 bg-blue-50/30' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
          >
            New Clinical Note
          </button>
        </div>
      </div>

      <div className="max-w-3xl mx-auto py-8">
        {activeTab === 'history' ? (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
             <Timeline resources={history} />
          </div>
        ) : (
          <div className="animate-in slide-in-from-right-4 duration-500">
            <div className="bg-white p-6 md:p-10 rounded-[2.5rem] border border-slate-200 shadow-sm">
               <div className="mb-6 flex items-center gap-3">
                  <div className="p-3 bg-blue-50 rounded-2xl text-blue-600">{ICONS.File}</div>
                  <div>
                    <h3 className="text-xl font-black text-slate-900 tracking-tight">Add Clinical Impression</h3>
                    <p className="text-xs text-slate-500 font-medium">Findings will be synced directly to patient's medical wallet.</p>
                  </div>
               </div>
               <form onSubmit={handleAddClinicalNote} className="space-y-6">
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-3 ml-1">Impression & Subjective Notes</label>
                    <textarea 
                      rows={10} 
                      value={clinicalNote} 
                      onChange={(e) => setClinicalNote(e.target.value)} 
                      className="w-full px-6 py-5 rounded-3xl border-2 border-slate-50 bg-slate-50 focus:border-blue-500 focus:bg-white outline-none transition-all resize-none text-sm font-medium leading-relaxed" 
                      placeholder="Enter detailed clinical findings, symptoms, and plan..." 
                      required
                    ></textarea>
                  </div>
                  <div className="flex flex-col sm:flex-row justify-end gap-4 pt-4">
                     <button 
                       type="submit" 
                       disabled={isSubmitting} 
                       className="w-full sm:w-auto px-12 py-5 bg-blue-600 text-white rounded-2xl font-black hover:bg-blue-700 shadow-xl shadow-blue-200 disabled:opacity-50 text-xs uppercase tracking-widest active:scale-95 transition-all flex items-center justify-center gap-3"
                     >
                       {isSubmitting ? (
                         <>
                           <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                           Syncing...
                         </>
                       ) : (
                         <>
                           {ICONS.Plus} Record to Wallet
                         </>
                       )}
                     </button>
                  </div>
               </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default DoctorDashboard;
