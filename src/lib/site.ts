import type { Site } from './types';
import { useLoad } from './useLoad';

/** Whether this website has an owner who looks at reports, and whether that is you. */
export const useSite = () => useLoad<Site>('/site', { events: ['site'] });

/** "One report to look at" */
export const reportsText = (open: number) =>
  `${open === 1 ? 'One report' : `${open} reports`} to look at`;
