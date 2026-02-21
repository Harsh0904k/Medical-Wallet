
import React from 'react';
import { 
  User, 
  Stethoscope, 
  ClipboardList, 
  History, 
  QrCode, 
  FileText, 
  Activity, 
  PlusCircle, 
  LogOut,
  ShieldCheck,
  Calendar,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  Menu,
  X
} from 'lucide-react';

export const ICONS = {
  Patient: <User className="w-5 h-5" />,
  Doctor: <Stethoscope className="w-5 h-5" />,
  Staff: <ClipboardList className="w-5 h-5" />,
  History: <History className="w-5 h-5" />,
  QR: <QrCode className="w-5 h-5" />,
  File: <FileText className="w-5 h-5" />,
  Activity: <Activity className="w-5 h-5" />,
  Plus: <PlusCircle className="w-5 h-5" />,
  Logout: <LogOut className="w-5 h-5" />,
  Shield: <ShieldCheck className="w-5 h-5" />,
  Calendar: <Calendar className="w-5 h-5" />,
  Search: <Search className="w-5 h-5" />,
  Success: <CheckCircle2 className="w-5 h-5 text-emerald-500" />,
  Clock: <Clock className="w-5 h-5 text-amber-500" />,
  Error: <AlertCircle className="w-5 h-5 text-rose-500" />,
  Menu: <Menu className="w-6 h-6" />,
  Close: <X className="w-6 h-6" />
};

export const COLORS = {
  primary: 'blue-600',
  secondary: 'slate-600',
  accent: 'emerald-500',
  background: 'slate-50',
  surface: 'white',
  border: 'slate-200'
};
