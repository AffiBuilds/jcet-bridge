import type { LucideIcon } from 'lucide-react';
import {
  Bell,
  BookOpen,
  ClipboardList,
  FileCheck2,
  LayoutDashboard,
  Library,
  Settings,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Upload,
} from 'lucide-react';
import type { Role } from '../types/api';

export interface DashboardNavItem {
  label: string;
  to: string;
  end?: boolean;
  icon: LucideIcon;
  roles: Role[];
}

export const DASHBOARD_NAV_ITEMS: DashboardNavItem[] = [
  {
    label: 'Dashboard',
    to: '/dashboard',
    end: true,
    icon: LayoutDashboard,
    roles: ['STUDENT', 'LECTURER', 'LIBRARIAN'],
  },
  {
    label: 'Ask AI',
    to: '/dashboard/ai',
    icon: Sparkles,
    roles: ['STUDENT', 'LECTURER', 'LIBRARIAN'],
  },
  {
    label: 'Academic Track Record',
    to: '/dashboard/track-record',
    icon: TrendingUp,
    roles: ['STUDENT'],
  },
  {
    label: 'Resources',
    to: '/dashboard/resources',
    icon: BookOpen,
    roles: ['STUDENT', 'LECTURER', 'LIBRARIAN'],
  },
  {
    label: 'Question Papers',
    to: '/dashboard/papers',
    icon: FileCheck2,
    roles: ['STUDENT', 'LECTURER', 'LIBRARIAN'],
  },
  {
    label: 'Assignments',
    to: '/dashboard/assignments',
    icon: ClipboardList,
    roles: ['STUDENT', 'LECTURER'],
  },
  {
    label: 'Library',
    to: '/dashboard/library',
    icon: Library,
    roles: ['STUDENT'],
  },
  {
    label: 'Upload Resource',
    to: '/dashboard/resources/upload',
    icon: Upload,
    roles: ['LECTURER'],
  },
  {
    label: 'Moderation Queue',
    to: '/dashboard/moderation',
    icon: ShieldCheck,
    roles: ['LECTURER'],
  },
  {
    label: 'Announcements',
    to: '/dashboard/announcements',
    icon: Bell,
    roles: ['STUDENT', 'LECTURER', 'LIBRARIAN'],
  },
  {
    label: 'Settings',
    to: '/dashboard/settings',
    icon: Settings,
    roles: ['STUDENT', 'LECTURER', 'LIBRARIAN'],
  },
];
