
export enum UserRole {
  PATIENT = 'PATIENT',
  DOCTOR = 'DOCTOR',
  RECEPTION = 'RECEPTION',
  ADMIN = 'ADMIN'
}

export interface User {
  id: string;
  name: string;
  role: UserRole;
  email: string;
  patientId?: string | null;
  practitionerId?: string | null;
  hospital?: string | null; // Added for Reception/Doctor affiliation
  onboardingComplete?: boolean;
}

// HL7 FHIR Resource Definitions
export type FhirResourceType = 
  | 'Patient' 
  | 'Practitioner'
  | 'Condition' 
  | 'ClinicalImpression' 
  | 'MedicationRequest' 
  | 'DiagnosticReport' 
  | 'DocumentReference' 
  | 'Encounter' 
  | 'AuditEvent'
  | 'Organization';

export interface BaseFhirResource {
  resourceType: FhirResourceType;
  id?: string;
  meta?: {
    lastUpdated: string;
    versionId: string;
  };
  createdAt?: any; // Firestore serverTimestamp
}

export interface OrganizationResource extends BaseFhirResource {
  resourceType: 'Organization';
  active: boolean;
  name: string;
  telecom?: { system: string; value: string }[];
  address?: { line: string[]; city: string; state: string; postalCode: string }[];
}

export interface PatientResource extends BaseFhirResource {
  resourceType: 'Patient';
  active: boolean;
  name: { family: string; given: string[] }[];
  telecom: { system: string; value: string; use: string }[];
  gender: 'male' | 'female' | 'other' | 'unknown';
  birthDate: string;
  address: { line: string[]; city: string; state: string; postalCode: string }[];
}

export interface PractitionerResource extends BaseFhirResource {
  resourceType: 'Practitioner';
  active: boolean;
  name: { family: string; given: string[] }[];
  telecom: { system: string; value: string }[];
  qualification?: { code: { text: string }; issuer?: { display: string } }[];
  extension?: { url: string; valueString: string }[]; // For Hospital, Specialization
}

export interface ConditionResource extends BaseFhirResource {
  resourceType: 'Condition';
  clinicalStatus: { coding: { system: string; code: string; display: string }[] };
  code: { coding: { system: string; code: string; display: string }[] };
  subject: { reference: string }; // Patient/id
  recordedDate: string;
}

export interface MedicationRequestResource extends BaseFhirResource {
  resourceType: 'MedicationRequest';
  status: string;
  intent: string;
  medicationCodeableConcept: { coding: { display: string; code: string }[] };
  subject: { reference: string };
  authoredOn: string;
  requester: { reference: string; display: string };
}

export interface EncounterResource extends BaseFhirResource {
  resourceType: 'Encounter';
  status: 'planned' | 'arrived' | 'finished';
  class: { display: string };
  subject: { reference: string };
  period: { start: string; end?: string };
}

export interface AuditEventResource extends BaseFhirResource {
  resourceType: 'AuditEvent';
  type: { code: string; display: string };
  action: string;
  recorded: string;
  outcome: string;
  agent: { name: string; requestor: boolean }[];
  entity: { what: { reference: string }; name?: string }[];
}

export interface ClinicalImpressionResource extends BaseFhirResource {
  resourceType: 'ClinicalImpression';
  status: string;
  subject: { reference: string };
  date: string;
  summary: string;
  assessor: { reference: string; display: string };
}

export interface DiagnosticReportResource extends BaseFhirResource {
  resourceType: 'DiagnosticReport';
  status: string;
  category: { coding: { display: string }[] }[];
  code: { coding: { display: string }[] };
  subject: { reference: string };
  effectiveDateTime: string;
  performer?: { reference?: string; display?: string }[];
  result: { reference: string; display: string }[];
  presentedForm?: {
    contentType: string;
    url?: string;
    data?: string;
    title?: string;
  }[];
}

export interface DocumentReferenceResource extends BaseFhirResource {
  resourceType: 'DocumentReference';
  status: 'current' | 'superseded' | 'entered-in-error';
  type: { coding: { display: string }[] };
  subject: { reference: string };
  date: string;
  content: { attachment: { url: string; title: string; contentType: string } }[];
}

export type AnyFhirResource = 
  | PatientResource 
  | PractitionerResource
  | ConditionResource 
  | MedicationRequestResource 
  | EncounterResource 
  | AuditEventResource
  | ClinicalImpressionResource
  | DiagnosticReportResource
  | DocumentReferenceResource
  | OrganizationResource;

export interface AuthContextType {
  user: User | null;
  login: (name: string, role: UserRole) => Promise<{ needOnboarding: boolean }>;
  completeRegistration: (userData: any) => Promise<void>;
  logout: () => Promise<void>;
  isAuthenticated: boolean;
}
