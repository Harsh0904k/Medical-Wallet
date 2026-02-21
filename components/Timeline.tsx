
import React from 'react';
import { AnyFhirResource } from '../types';
import { ICONS } from '../constants';

interface TimelineProps {
  resources: AnyFhirResource[];
}

const Timeline: React.FC<TimelineProps> = ({ resources }) => {
  const sortedResources = [...resources].sort((a, b) => {
    const dateA = (a as any).recordedDate || (a as any).authoredOn || (a as any).period?.start || (a as any).date || (a as any).effectiveDateTime || '0';
    const dateB = (b as any).recordedDate || (b as any).authoredOn || (b as any).period?.start || (b as any).date || (b as any).effectiveDateTime || '0';
    return new Date(dateB).getTime() - new Date(dateA).getTime();
  });

  const getEventMeta = (resource: AnyFhirResource) => {
    let practitionerInfo = null;

    const parseProvider = (display?: string) => {
      if (!display || !display.includes('|')) return display;
      const [name, hospital, degree, spec] = display.split('|').map(s => s.trim());
      return { name, hospital, degree, spec };
    };

    switch (resource.resourceType) {
      case 'Condition':
        return { 
          icon: <div className="bg-amber-100 text-amber-700 p-2.5 rounded-2xl shadow-sm border border-amber-200">{ICONS.Activity}</div>,
          title: (resource as any).code?.coding?.[0]?.display || 'Health Condition',
          subtitle: 'Active Clinical Diagnosis',
          color: 'border-amber-500',
          provider: null
        };
      case 'MedicationRequest':
        practitionerInfo = parseProvider((resource as any).requester?.display);
        return { 
          icon: <div className="bg-blue-100 text-blue-700 p-2.5 rounded-2xl shadow-sm border border-blue-200">{ICONS.Doctor}</div>,
          title: (resource as any).medicationCodeableConcept?.coding?.[0]?.display || 'Medication',
          subtitle: 'Prescribed Medication',
          color: 'border-blue-500',
          provider: practitionerInfo
        };
      case 'Encounter':
        return { 
          icon: <div className="bg-indigo-100 text-indigo-700 p-2.5 rounded-2xl shadow-sm border border-indigo-200">{ICONS.Calendar}</div>,
          title: (resource as any).reasonCode?.coding?.[0]?.display || 'Medical Encounter',
          subtitle: `${(resource as any).class?.display || ''} Visit`,
          color: 'border-indigo-500',
          provider: null
        };
      case 'ClinicalImpression':
        practitionerInfo = parseProvider((resource as any).assessor?.display);
        return { 
          icon: <div className="bg-emerald-100 text-emerald-700 p-2.5 rounded-2xl shadow-sm border border-emerald-200">{ICONS.File}</div>,
          title: 'Clinical Note',
          subtitle: (resource as any).summary,
          color: 'border-emerald-500',
          provider: practitionerInfo
        };
      case 'DiagnosticReport':
        const category = (resource as any).category?.[0]?.coding?.[0]?.display || 'Laboratory';
        practitionerInfo = parseProvider((resource as any).performer?.[0]?.display);
        return {
          icon: <div className="bg-rose-100 text-rose-700 p-2.5 rounded-2xl shadow-sm border border-rose-200">{ICONS.Search}</div>,
          title: (resource as any).code?.coding?.[0]?.display || 'Laboratory Report',
          subtitle: (resource as any).result?.[0]?.display || `${category} Result Recorded`,
          color: 'border-rose-500',
          provider: practitionerInfo
        };
      default:
        return { 
          icon: <div className="bg-slate-100 text-slate-700 p-2.5 rounded-2xl shadow-sm border border-slate-200">{ICONS.Activity}</div>,
          title: resource.resourceType,
          subtitle: 'Health System Record Update',
          color: 'border-slate-300',
          provider: null
        };
    }
  };

  return (
    <div className="relative pl-12 space-y-10 before:content-[''] before:absolute before:left-[22px] before:top-6 before:bottom-0 before:w-1 before:bg-slate-100 before:rounded-full">
      {sortedResources.map((res, idx) => {
        if (res.resourceType === 'Patient' || res.resourceType === 'AuditEvent') return null;
        const meta = getEventMeta(res);
        const dateStr = (res as any).recordedDate || (res as any).authoredOn || (res as any).period?.start || (res as any).date || (res as any).effectiveDateTime;
        const formattedDate = dateStr ? new Date(dateStr).toLocaleDateString('en-US', {
           month: 'short', day: 'numeric', year: 'numeric'
        }) : 'Recent';

        return (
          <div key={res.id || idx} className="relative group">
            <div className="absolute -left-[44px] top-0 z-10 group-hover:scale-110 transition-all duration-300">
              {meta.icon}
            </div>
            <div className={`bg-white border-2 rounded-[2rem] p-8 shadow-sm group-hover:shadow-xl group-hover:shadow-slate-200/50 transition-all border-l-[12px] ${meta.color}`}>
              <div className="flex flex-col sm:flex-row justify-between items-start gap-3 mb-4">
                <h4 className="font-black text-slate-900 text-xl tracking-tight leading-tight">{meta.title}</h4>
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 bg-slate-100 px-3 py-1.5 rounded-lg self-start sm:self-auto border border-slate-200/50">
                  {formattedDate}
                </span>
              </div>
              
              <div className="mb-6">
                <p className="text-sm text-slate-600 leading-relaxed font-medium whitespace-pre-wrap">{meta.subtitle}</p>
              </div>

              {meta.provider && typeof meta.provider === 'object' && (
                <div className="mb-6 p-4 bg-slate-50 rounded-2xl border border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-white rounded-xl text-blue-600 shadow-sm border border-slate-100">
                      {ICONS.Doctor}
                    </div>
                    <div>
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Signed By</p>
                      <p className="text-xs font-bold text-slate-800">
                        {meta.provider.name} <span className="text-[10px] font-medium text-slate-400">({meta.provider.degree || 'Staff'})</span>
                      </p>
                      {meta.provider.spec && <p className="text-[10px] text-blue-500 font-bold uppercase mt-0.5">{meta.provider.spec}</p>}
                    </div>
                  </div>
                  <div className="md:text-right border-t md:border-t-0 md:border-l border-slate-200 pt-3 md:pt-0 md:pl-4">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Facility</p>
                    <p className="text-xs font-bold text-slate-700">{meta.provider.hospital}</p>
                  </div>
                </div>
              )}

              {meta.provider && typeof meta.provider === 'string' && (
                <div className="mb-6 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                  <p className="text-xs font-bold text-slate-700">Provider: {meta.provider}</p>
                </div>
              )}
              
              {res.resourceType === 'DiagnosticReport' && (res as any).presentedForm?.[0] && (
                <div className="mb-6 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">Record Preview</p>
                  {(() => {
                    const form = (res as any).presentedForm[0];
                    const imgSrc = form.data 
                      ? `data:${form.contentType};base64,${form.data}` 
                      : form.url;
                    
                    if (!imgSrc) return null;

                    return (
                      <div className="block relative group/img overflow-hidden rounded-xl border-2 border-white shadow-sm hover:shadow-lg transition-all bg-slate-200">
                        <img 
                          src={imgSrc} 
                          alt="Medical record attachment" 
                          className="w-full max-h-96 object-contain group-hover/img:scale-102 transition-transform duration-700"
                        />
                      </div>
                    );
                  })()}
                </div>
              )}

              <div className="flex items-center gap-2 pt-5 border-t border-slate-100">
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-300">FHIR HL7 Registry</span>
                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-[10px] font-bold text-slate-500 border border-slate-200/50">{res.resourceType}</span>
                <span className="text-[10px] text-slate-300 font-mono ml-auto">REF: {res.id?.slice(-8)}</span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default Timeline;
