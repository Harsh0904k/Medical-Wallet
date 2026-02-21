
import React, { useState, useEffect } from 'react';
import { fhirService } from '../services/fhirService';
import { OrganizationResource, User, UserRole } from '../types';
import { ICONS } from '../constants';
import { doc, updateDoc, getDocs, collection } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { db } from '../services/firebase';

const AdminDashboard: React.FC = () => {
  const [hospitals, setHospitals] = useState<OrganizationResource[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [isAddingHospital, setIsAddingHospital] = useState(false);
  const [newHospital, setNewHospital] = useState({ name: '', city: '' });
  const [loading, setLoading] = useState(true);
  const [activeView, setActiveView] = useState<'hospitals' | 'users'>('hospitals');

  const fetchData = async () => {
    setLoading(true);
    try {
      // Fetch all users to allow admin to manage roles
      const usersSnapshot = await getDocs(collection(db, 'users'));
      const allUsers: User[] = [];
      usersSnapshot.forEach(doc => {
        allUsers.push({ id: doc.id, ...doc.data() } as User);
      });

      const h = await fhirService.getAllHospitals();
      
      setHospitals(h);
      setUsers(allUsers.filter(u => u.role !== UserRole.ADMIN));
    } catch (error) {
      console.error("Error fetching admin data:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleAddHospital = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHospital.name || !newHospital.city) return;
    await fhirService.addHospital(newHospital.name, newHospital.city);
    setNewHospital({ name: '', city: '' });
    setIsAddingHospital(false);
    fetchData();
  };

  const handleUpdateUserRole = async (userId: string, role: UserRole) => {
    const userRef = doc(db, 'users', userId);
    await updateDoc(userRef, { role });
    fetchData();
  };

  const handleAssignHospital = async (userId: string, hospitalName: string) => {
    await fhirService.assignUserToHospital(userId, hospitalName);
    fetchData();
  };

  if (loading) {
    return (
      <div className="h-[60vh] flex flex-col items-center justify-center space-y-4">
        <div className="w-10 h-10 border-4 border-slate-900 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-slate-500 font-bold uppercase tracking-widest text-xs">Accessing HL7 Master Registry...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-20">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <h2 className="text-3xl md:text-4xl font-black text-slate-900 tracking-tighter">System Administration</h2>
          <p className="text-slate-500 text-sm font-medium">Global management of hospitals and clinical staff.</p>
        </div>
        <div className="flex gap-2 p-1 bg-slate-200 rounded-2xl">
          <button 
            onClick={() => setActiveView('hospitals')}
            className={`px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${activeView === 'hospitals' ? 'bg-white text-slate-900 shadow-md' : 'text-slate-500 hover:text-slate-700'}`}
          >
            Hospitals
          </button>
          <button 
            onClick={() => setActiveView('users')}
            className={`px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${activeView === 'users' ? 'bg-white text-slate-900 shadow-md' : 'text-slate-500 hover:text-slate-700'}`}
          >
            User Roles
          </button>
        </div>
      </div>

      {activeView === 'hospitals' ? (
        <div className="space-y-6 animate-in fade-in duration-500">
          <div className="flex justify-between items-center">
             <h3 className="text-xs font-black text-slate-400 uppercase tracking-[0.2em]">Active Facilities ({hospitals.length})</h3>
             <button 
               onClick={() => setIsAddingHospital(true)}
               className="px-6 py-3 bg-slate-900 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-slate-800 transition-all active:scale-95 shadow-lg"
             >
               + New Hospital
             </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
             {hospitals.map(h => (
               <div key={h.id} className="bg-white p-8 rounded-[2rem] border border-slate-200 shadow-sm hover:shadow-xl transition-all group">
                  <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                    {ICONS.Shield}
                  </div>
                  <h4 className="text-xl font-black text-slate-900 tracking-tight mb-1">{h.name}</h4>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-6">{h.address?.[0]?.city || 'Global'}</p>
                  
                  <div className="pt-6 border-t border-slate-50 flex items-center justify-between">
                     <span className="text-[10px] font-black text-emerald-500 uppercase tracking-widest bg-emerald-50 px-2 py-1 rounded">FHIR Ready</span>
                     <span className="text-[10px] text-slate-300 font-mono">ID: {h.id?.slice(-6)}</span>
                  </div>
               </div>
             ))}
          </div>

          {isAddingHospital && (
            <div className="fixed inset-0 z-[100] bg-slate-900/90 backdrop-blur-md flex items-center justify-center p-6">
               <div className="bg-white rounded-[2.5rem] w-full max-w-lg p-10 shadow-2xl animate-in zoom-in duration-300">
                  <div className="flex justify-between items-center mb-8">
                     <h3 className="text-2xl font-black text-slate-900 tracking-tight">Register Hospital</h3>
                     <button onClick={() => setIsAddingHospital(false)} className="p-2 text-slate-400 hover:text-slate-900 transition-colors">
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                     </button>
                  </div>
                  <form onSubmit={handleAddHospital} className="space-y-6">
                     <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Facility Name</label>
                        <input required type="text" value={newHospital.name} onChange={e => setNewHospital({...newHospital, name: e.target.value})} className="w-full px-6 py-4 bg-slate-50 border-2 border-slate-100 rounded-2xl outline-none focus:border-slate-900 focus:bg-white transition-all text-sm font-bold" placeholder="e.g. Apollo Medical Center" />
                     </div>
                     <div className="space-y-2">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">City</label>
                        <input required type="text" value={newHospital.city} onChange={e => setNewHospital({...newHospital, city: e.target.value})} className="w-full px-6 py-4 bg-slate-50 border-2 border-slate-100 rounded-2xl outline-none focus:border-slate-900 focus:bg-white transition-all text-sm font-bold" placeholder="e.g. Bangalore" />
                     </div>
                     <button type="submit" className="w-full py-5 bg-slate-900 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl active:scale-95 transition-all">
                        Commit to Registry
                     </button>
                  </form>
               </div>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden animate-in fade-in duration-500">
           <div className="overflow-x-auto">
             <table className="w-full text-left border-collapse min-w-[800px]">
                <thead>
                   <tr className="bg-slate-50 border-b border-slate-100">
                      <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Clinical User</th>
                      <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Assign Role</th>
                      <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Hospital Affiliation</th>
                   </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                   {users.map(u => (
                      <tr key={u.id} className="hover:bg-slate-50/50 transition-colors group">
                         <td className="px-8 py-6">
                            <div className="flex items-center gap-4">
                               <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400 font-black group-hover:bg-blue-600 group-hover:text-white transition-all">
                                  {u.name[0].toUpperCase()}
                               </div>
                               <div>
                                  <p className="text-sm font-black text-slate-900 tracking-tight">{u.name}</p>
                                  <p className="text-[10px] text-slate-400 font-mono">ID: {u.id?.slice(0, 10)}</p>
                               </div>
                            </div>
                         </td>
                         <td className="px-8 py-6">
                            <select 
                              value={u.role} 
                              onChange={(e) => handleUpdateUserRole(u.id, e.target.value as UserRole)}
                              className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 text-xs font-bold text-slate-700 outline-none focus:border-blue-500 transition-all cursor-pointer"
                            >
                               <option value={UserRole.PATIENT}>Patient</option>
                               <option value={UserRole.DOCTOR}>Doctor (Clinician)</option>
                               <option value={UserRole.RECEPTION}>Reception (Staff)</option>
                            </select>
                         </td>
                         <td className="px-8 py-6">
                            <select 
                              value={u.hospital || ''} 
                              disabled={u.role === UserRole.PATIENT}
                              onChange={(e) => handleAssignHospital(u.id, e.target.value)}
                              className={`bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 text-xs font-bold text-slate-700 outline-none focus:border-blue-500 transition-all cursor-pointer ${u.role === UserRole.PATIENT ? 'opacity-30 cursor-not-allowed' : ''}`}
                            >
                               <option value="">No Affiliation</option>
                               {hospitals.map(h => (
                                 <option key={h.id} value={h.name}>{h.name}</option>
                               ))}
                            </select>
                         </td>
                      </tr>
                   ))}
                </tbody>
             </table>
           </div>
           {users.length === 0 && (
             <div className="py-20 text-center text-slate-300">
                <p className="font-black text-lg">No System Users Found</p>
                <p className="text-xs mt-1">Users will appear here after their first secure login.</p>
             </div>
           )}
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
