import { format } from 'date-fns';

/**
 * Format a Date or ISO string to HH:mm:ss DD/MM/YYYY.
 */
export const formatDate = (date: string | Date): string => {
  const d = typeof date === 'string' ? new Date(date) : date;
  return format(d, 'HH:mm:ss dd/MM/yyyy');
};
