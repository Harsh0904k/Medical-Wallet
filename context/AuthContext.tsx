
import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { 
  doc, 
  getDoc, 
  setDoc 
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { db } from '../services/firebase';
import { AuthContextType, User, UserRole } from '../types';

interface LoginResult {
  needOnboarding: boolean;
  role?: UserRole;
}

const AuthContext = createContext<(AuthContextType & { login: (name: string) => Promise<LoginResult> }) | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedUser = localStorage.getItem('med_wallet_session');
    if (savedUser) {
      try {
        setUser(JSON.parse(savedUser));
      } catch (e) {
        localStorage.removeItem('med_wallet_session');
      }
    }
    setLoading(false);
  }, []);

  const login = async (name: string): Promise<LoginResult> => {
    try {
      // Admin Special Case
      if (name === 'harsh@0904') {
        const adminData: User = {
          id: 'admin_harsh',
          name: 'Super Admin',
          role: UserRole.ADMIN,
          email: 'admin@medwallet.local',
          onboardingComplete: true
        };
        setUser(adminData);
        localStorage.setItem('med_wallet_session', JSON.stringify(adminData));
        return { needOnboarding: false, role: UserRole.ADMIN };
      }

      const userId = name.trim().toLowerCase().replace(/\s+/g, '_');
      const userDocRef = doc(db, 'users', userId);
      const userDoc = await getDoc(userDocRef);

      if (userDoc.exists()) {
        const userData = { id: userId, ...userDoc.data() } as User;
        setUser(userData);
        localStorage.setItem('med_wallet_session', JSON.stringify(userData));
        return { needOnboarding: false, role: userData.role };
      } else {
        // User not found in system
        return { needOnboarding: true };
      }
    } catch (error) {
      console.error("Login check failed:", error);
      throw error;
    }
  };

  const completeRegistration = async (registrationData: any) => {
    setLoading(true);
    try {
      const { name, role, details } = registrationData;
      const userId = name.trim().toLowerCase().replace(/\s+/g, '_');
      
      let userData: User;

      if (role === UserRole.PATIENT) {
        const patientId = `p_${userId}`;
        const patientResource = {
          resourceType: 'Patient',
          id: patientId,
          active: true,
          name: [{ 
            family: name.split(' ').slice(-1)[0] || '', 
            given: name.split(' ').slice(0, -1).length ? name.split(' ').slice(0, -1) : [name]
          }],
          gender: details.gender,
          birthDate: details.birthDate,
          telecom: [{ system: 'phone', value: details.contact, use: 'mobile' }],
          address: [{ line: [details.address], city: 'Unknown', state: 'Unknown', postalCode: '00000' }]
        };
        await setDoc(doc(db, 'resources', patientId), patientResource);
        userData = { id: userId, name: name.trim(), role, email: `${userId}@medwallet.local`, patientId, onboardingComplete: true };
      } else if (role === UserRole.DOCTOR) {
        const practitionerId = `dr_${userId}`;
        const practitionerResource = {
          resourceType: 'Practitioner',
          id: practitionerId,
          active: true,
          name: [{ 
            family: name.split(' ').slice(-1)[0] || '', 
            given: name.split(' ').slice(0, -1).length ? name.split(' ').slice(0, -1) : [name]
          }],
          telecom: [{ system: 'phone', value: details.phone }],
          qualification: [{ code: { text: details.degree }, issuer: { display: details.hospital } }],
          extension: [
            { url: 'http://medwallet.local/fhir/StructureDefinition/specialization', valueString: details.specialization },
            { url: 'http://medwallet.local/fhir/StructureDefinition/hospital-name', valueString: details.hospital }
          ]
        };
        await setDoc(doc(db, 'resources', practitionerId), practitionerResource);
        userData = { id: userId, name: name.trim(), role, email: `${userId}@medwallet.local`, practitionerId, onboardingComplete: true, hospital: details.hospital };
      } else {
        // Reception Role
        userData = { 
          id: userId,
          name: name.trim(), 
          role, 
          email: `${userId}@medwallet.local`, 
          hospital: details.hospital,
          onboardingComplete: true
        };
      }
      
      await setDoc(doc(db, 'users', userId), userData);
      setUser(userData);
      localStorage.setItem('med_wallet_session', JSON.stringify(userData));
    } catch (error) {
      console.error("Registration failed:", error);
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    localStorage.removeItem('med_wallet_session');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, isAuthenticated: !!user, completeRegistration }}>
      {loading ? (
        <div className="h-screen w-screen flex flex-col items-center justify-center bg-slate-900 text-white">
          <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-4"></div>
          <p className="text-slate-400 font-medium tracking-wide">Securing Clinical Data...</p>
        </div>
      ) : children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
