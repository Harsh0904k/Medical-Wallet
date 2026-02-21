
import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { UserRole } from './types';
import Layout from './components/Layout';
import PatientDashboard from './components/PatientDashboard';
import DoctorDashboard from './components/DoctorDashboard';
import ReceptionDashboard from './components/ReceptionDashboard';
import AdminDashboard from './components/AdminDashboard';
import { ICONS } from './constants';
import { fhirService } from './services/fhirService';

const OnboardingForm: React.FC<{ name: string; onComplete: (details: any) => void; onCancel: () => void }> = ({ name, onComplete, onCancel }) => {
  const [details, setDetails] = useState({
    contact: '',
    birthDate: '',
    gender: 'unknown',
    address: '',
    emergencyContact: '',
    emergencyName: ''
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onComplete(details);
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4 animate-in fade-in duration-500">
      <div className="max-w-xl w-full bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-700/10">
        <div className="bg-blue-600 p-8 text-white relative">
          <div className="absolute top-4 right-4 opacity-20">{ICONS.Shield}</div>
          <h2 className="text-2xl font-bold mb-1">Patient Intake</h2>
          <p className="text-blue-100 text-sm">Welcome, {name}. Please complete your clinical profile.</p>
        </div>
        <form onSubmit={handleSubmit} className="p-8 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Contact Number</label>
              <input required type="tel" value={details.contact} onChange={e => setDetails({...details, contact: e.target.value})} placeholder="+91 98765 43210" className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-100 rounded-xl focus:border-blue-500 focus:bg-white outline-none transition-all" />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Date of Birth</label>
              <input required type="date" value={details.birthDate} onChange={e => setDetails({...details, birthDate: e.target.value})} className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-100 rounded-xl focus:border-blue-500 focus:bg-white outline-none transition-all" />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Gender Identity</label>
              <select value={details.gender} onChange={e => setDetails({...details, gender: e.target.value as any})} className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-100 rounded-xl focus:border-blue-500 focus:bg-white outline-none transition-all">
                <option value="unknown">Select...</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Emergency Contact Name</label>
              <input required type="text" value={details.emergencyName} onChange={e => setDetails({...details, emergencyName: e.target.value})} placeholder="Spouse / Parent Name" className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-100 rounded-xl focus:border-blue-500 focus:bg-white outline-none transition-all" />
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Residential Address</label>
            <textarea required rows={2} value={details.address} onChange={e => setDetails({...details, address: e.target.value})} placeholder="Full street address, City, Zip" className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-100 rounded-xl focus:border-blue-500 focus:bg-white outline-none transition-all" />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Family Helpline / Emergency Phone</label>
            <input required type="tel" value={details.emergencyContact} onChange={e => setDetails({...details, emergencyContact: e.target.value})} placeholder="+91 98765 43210" className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-100 rounded-xl focus:border-blue-500 focus:bg-white outline-none transition-all" />
          </div>
          <div className="pt-4 flex gap-3">
            <button type="button" onClick={onCancel} className="flex-1 py-4 bg-slate-100 text-slate-600 rounded-xl font-bold hover:bg-slate-200 transition-all">Cancel</button>
            <button type="submit" className="flex-[2] py-4 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 shadow-xl shadow-blue-200 transition-all active:scale-95">Complete My Wallet</button>
          </div>
        </form>
      </div>
    </div>
  );
};

const Login: React.FC = () => {
  const { login, completeRegistration } = useAuth();
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const isAdmin = name === 'harsh@0904';

  const handleRegistrationComplete = async (details: any) => {
    await completeRegistration({ name, role: UserRole.PATIENT, details });
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter your identity name');
      return;
    }
    setError('');
    setIsProcessing(true);
    try {
      const result = await login(name);
      if (result.needOnboarding) {
        setShowOnboarding(true);
      }
    } catch (err) {
      setError('Connection failed. Please check your registry identity.');
    } finally {
      setIsProcessing(false);
    }
  };

  if (showOnboarding) {
    return <OnboardingForm name={name} onComplete={handleRegistrationComplete} onCancel={() => setShowOnboarding(false)} />;
  }

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="max-w-md w-full space-y-8 bg-white p-8 sm:p-10 rounded-3xl shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-blue-50 rounded-full -mr-16 -mt-16"></div>
        <div className="text-center relative z-10">
          <div className={`w-16 h-16 ${isAdmin ? 'bg-slate-900' : 'bg-blue-600'} text-white rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-xl transition-colors`}>{ICONS.Shield}</div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">MedWallet</h1>
          <p className="mt-2 text-slate-500 font-medium">{isAdmin ? 'Master Registry Administration' : 'Secure FHIR Clinical Portal'}</p>
        </div>
        
        <form onSubmit={handleLogin} className="space-y-6 relative z-10">
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-1">Identity Information</label>
            <div className="relative">
              <input 
                type="text" 
                autoFocus
                disabled={isProcessing} 
                value={name} 
                onChange={(e) => setName(e.target.value)} 
                placeholder="Enter your registered name..." 
                className={`w-full px-4 py-4 bg-slate-50 border-2 rounded-xl outline-none transition-all font-medium ${name ? (isAdmin ? 'border-slate-900 ring-4 ring-slate-100' : 'border-blue-500 bg-white ring-4 ring-blue-50') : 'border-slate-100 focus:border-blue-200'} ${isProcessing ? 'opacity-50 cursor-not-allowed' : ''}`} 
              />
              {name && !isProcessing && (
                <div className={`absolute right-4 top-1/2 -translate-y-1/2 ${isAdmin ? 'text-slate-900' : 'text-blue-500'} animate-in zoom-in`}>
                  <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" /></svg>
                </div>
              )}
            </div>
            {error && <p className="text-xs font-bold text-rose-500 ml-1">{error}</p>}
          </div>

          <button 
            type="submit" 
            disabled={!name.trim() || isProcessing}
            className={`w-full py-5 rounded-2xl font-black text-xs uppercase tracking-[0.2em] shadow-xl transition-all active:scale-95 flex items-center justify-center gap-3 ${isAdmin ? 'bg-slate-900 text-white' : 'bg-blue-600 text-white disabled:bg-slate-300'}`}
          >
            {isProcessing ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                Verifying...
              </>
            ) : (
              isAdmin ? 'Execute Master Control' : 'Secure Entry'
            )}
          </button>
        </form>

        <div className="text-center text-[10px] text-slate-400 uppercase tracking-widest font-black opacity-50">HL7 FHIR v4.0.1 Compliant System</div>
      </div>
    </div>
  );
};

const DashboardRouter: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('dashboard');
  if (!user) return <Login />;
  const getDashboard = () => {
    switch (user.role) {
      case UserRole.PATIENT: return <PatientDashboard activeView={activeTab} />;
      case UserRole.DOCTOR: return <DoctorDashboard />;
      case UserRole.RECEPTION: return <ReceptionDashboard />;
      case UserRole.ADMIN: return <AdminDashboard />;
      default: return <div>Unauthorized</div>;
    }
  };
  return <Layout activeTab={activeTab} onTabChange={setActiveTab}>{getDashboard()}</Layout>;
};

const App: React.FC = () => {
  return <AuthProvider><DashboardRouter /></AuthProvider>;
};

export default App;
