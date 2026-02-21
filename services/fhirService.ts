
import { 
  collection, 
  addDoc, 
  getDocs, 
  getDoc, 
  doc, 
  query, 
  where, 
  orderBy, 
  limit,
  serverTimestamp,
  updateDoc,
  setDoc,
  onSnapshot,
  Unsubscribe
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { 
  ref, 
  uploadBytes, 
  getDownloadURL 
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-storage.js";
import { db, storage } from "./firebase";
import { AnyFhirResource, AuditEventResource, PatientResource, PractitionerResource, OrganizationResource, User } from '../types';

/**
 * Production FHIR Service backed by Firestore with Real-time capabilities
 */
class FhirService {
  private resourcesColl = collection(db, 'resources');
  private auditColl = collection(db, 'audit_events');
  private usersColl = collection(db, 'users');

  async getPatient(id: string): Promise<PatientResource | undefined> {
    const docRef = doc(db, 'resources', id);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists() && docSnap.data().resourceType === 'Patient') {
      return { id: docSnap.id, ...docSnap.data() } as PatientResource;
    }
    return undefined;
  }

  async getPractitioner(id: string): Promise<PractitionerResource | undefined> {
    const docRef = doc(db, 'resources', id);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists() && docSnap.data().resourceType === 'Practitioner') {
      return { id: docSnap.id, ...docSnap.data() } as PractitionerResource;
    }
    return undefined;
  }

  /**
   * Hospital Management
   */
  async addHospital(name: string, city: string): Promise<OrganizationResource> {
    const hospital: Omit<OrganizationResource, 'id'> = {
      resourceType: 'Organization',
      active: true,
      name,
      address: [{ line: [], city, state: '', postalCode: '' }],
      createdAt: serverTimestamp()
    };
    const docRef = await addDoc(this.resourcesColl, hospital);
    return { id: docRef.id, ...hospital } as OrganizationResource;
  }

  async getExistingHospitals(): Promise<string[]> {
    const q = query(
      this.resourcesColl, 
      where('resourceType', '==', 'Organization')
    );
    const querySnapshot = await getDocs(q);
    const hospitals: string[] = [];
    querySnapshot.forEach((doc) => {
      const data = doc.data() as OrganizationResource;
      if (data.name) hospitals.push(data.name);
    });
    return hospitals.sort();
  }

  async getAllHospitals(): Promise<OrganizationResource[]> {
    const q = query(this.resourcesColl, where('resourceType', '==', 'Organization'));
    const snapshot = await getDocs(q);
    const hospitals: OrganizationResource[] = [];
    snapshot.forEach(doc => {
      hospitals.push({ id: doc.id, ...doc.data() } as OrganizationResource);
    });
    return hospitals;
  }

  /**
   * Admin User Management
   */
  async getAllManagedUsers(): Promise<User[]> {
    const q = query(this.usersColl);
    const snapshot = await getDocs(q);
    const users: User[] = [];
    snapshot.forEach(doc => {
      const data = doc.data() as User;
      if (data.role === 'DOCTOR' || data.role === 'RECEPTION') {
        users.push({ ...data, id: doc.id });
      }
    });
    return users;
  }

  async assignUserToHospital(userId: string, hospitalName: string): Promise<void> {
    const userRef = doc(db, 'users', userId);
    await updateDoc(userRef, { hospital: hospitalName });

    // Also update the associated Practitioner resource if it exists
    const userDoc = await getDoc(userRef);
    const userData = userDoc.data() as User;
    if (userData.practitionerId) {
      const practitionerRef = doc(db, 'resources', userData.practitionerId);
      const practitionerDoc = await getDoc(practitionerRef);
      if (practitionerDoc.exists()) {
        const pData = practitionerDoc.data() as PractitionerResource;
        const newExtensions = (pData.extension || []).filter(ex => !ex.url.includes('hospital-name'));
        newExtensions.push({ 
          url: 'http://medwallet.local/fhir/StructureDefinition/hospital-name', 
          valueString: hospitalName 
        });
        await updateDoc(practitionerRef, { extension: newExtensions });
      }
    }
  }

  /**
   * Real-time subscription to a patient's clinical history
   */
  subscribeToPatientHistory(patientId: string, onUpdate: (resources: AnyFhirResource[]) => void): Unsubscribe {
    const q = query(
      this.resourcesColl, 
      where('subject.reference', '==', `Patient/${patientId}`)
    );
    
    return onSnapshot(q, (snapshot) => {
      const resources: AnyFhirResource[] = [];
      snapshot.forEach((doc) => {
        resources.push({ id: doc.id, ...doc.data() } as AnyFhirResource);
      });
      onUpdate(resources);
    }, (error) => {
      console.error("History subscription error:", error);
    });
  }

  /**
   * Real-time subscription to a specific patient's profile
   */
  subscribeToPatientProfile(patientId: string, onUpdate: (patient: PatientResource) => void): Unsubscribe {
    const docRef = doc(db, 'resources', patientId);
    return onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists() && docSnap.data().resourceType === 'Patient') {
        onUpdate({ id: docSnap.id, ...docSnap.data() } as PatientResource);
      }
    });
  }

  /**
   * Real-time subscription to audit logs
   */
  subscribeToAuditLogs(onUpdate: (logs: AuditEventResource[]) => void): Unsubscribe {
    const q = query(this.auditColl, orderBy('createdAt', 'desc'), limit(10));
    return onSnapshot(q, (snapshot) => {
      const logs: AuditEventResource[] = [];
      snapshot.forEach(doc => {
        logs.push({ id: doc.id, ...doc.data() } as AuditEventResource);
      });
      onUpdate(logs);
    });
  }

  async getPatientHistory(patientId: string): Promise<AnyFhirResource[]> {
    const q = query(
      this.resourcesColl, 
      where('subject.reference', '==', `Patient/${patientId}`)
    );
    const querySnapshot = await getDocs(q);
    const resources: AnyFhirResource[] = [];
    querySnapshot.forEach((doc) => {
      resources.push({ id: doc.id, ...doc.data() } as AnyFhirResource);
    });
    
    const patientDoc = await this.getPatient(patientId);
    if (patientDoc) resources.push(patientDoc);

    return resources;
  }

  async uploadFile(file: File, path: string): Promise<string> {
    const storageRef = ref(storage, path);
    await uploadBytes(storageRef, file);
    return getDownloadURL(storageRef);
  }

  async addResource(resource: AnyFhirResource, actorId: string): Promise<AnyFhirResource> {
    const docData = {
      ...resource,
      meta: {
        lastUpdated: new Date().toISOString(),
        versionId: '1'
      },
      createdAt: serverTimestamp()
    };
    
    const docRef = await addDoc(this.resourcesColl, docData);
    
    await this.logEvent({
      resourceType: 'AuditEvent',
      type: { code: 'C', display: 'Create' },
      action: 'C',
      recorded: new Date().toISOString(),
      outcome: '0',
      agent: [{ name: actorId, requestor: true }],
      entity: [{ what: { reference: `${resource.resourceType}/${docRef.id}` } }]
    });

    return { id: docRef.id, ...docData } as AnyFhirResource;
  }

  async logEvent(event: Omit<AuditEventResource, 'id'>): Promise<void> {
    await addDoc(this.auditColl, {
      ...event,
      createdAt: serverTimestamp()
    });
  }

  async searchPatients(queryString: string): Promise<PatientResource[]> {
    const q = query(
      this.resourcesColl, 
      where('resourceType', '==', 'Patient')
    );
    
    const querySnapshot = await getDocs(q);
    const results: PatientResource[] = [];
    const normalizedQuery = queryString.toLowerCase();

    querySnapshot.forEach((doc) => {
      const data = doc.data() as PatientResource;
      const fullName = `${data.name[0].given.join(' ')} ${data.name[0].family}`.toLowerCase();
      if (fullName.includes(normalizedQuery)) {
        results.push({ id: doc.id, ...data } as PatientResource);
      }
    });

    return results;
  }

  async seedInitialData(patientId: string) {
    const docRef = doc(db, 'resources', patientId);
    const docSnap = await getDoc(docRef);
    if (!docSnap.exists()) {
      const patient: PatientResource = {
        resourceType: 'Patient',
        id: patientId,
        active: true,
        name: [{ family: 'Default', given: ['Patient'] }],
        gender: 'unknown',
        birthDate: '2000-01-01',
        telecom: [{ system: 'phone', value: '555-0000', use: 'mobile' }],
        address: [{ line: ['Initial Registration Path'], city: 'HealthCity', state: 'MD', postalCode: '10101' }]
      };
      await setDoc(docRef, patient);
    }
  }

  async getRecentAuditLogs(patientId: string): Promise<AuditEventResource[]> {
    const q = query(this.auditColl, orderBy('createdAt', 'desc'), limit(10));
    const snapshot = await getDocs(q);
    const logs: AuditEventResource[] = [];
    snapshot.forEach(doc => {
      logs.push({ id: doc.id, ...doc.data() } as AuditEventResource);
    });
    return logs;
  }
}

export const fhirService = new FhirService();
