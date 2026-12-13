import { TrendingUp, Users, Activity, Layers, Globe } from 'lucide-react';

/** The sections of the admin panel (shown in the sidebar on desktop, as tabs on small screens). */
export const ADMIN_TABS = [
  { key: 'overview', label: 'Overview', icon: TrendingUp },
  { key: 'users', label: 'Users', icon: Users },
  { key: 'activity', label: 'Activity', icon: Activity },
  { key: 'jobs', label: 'Jobs', icon: Layers },
  { key: 'websites', label: 'Websites', icon: Globe },
];
