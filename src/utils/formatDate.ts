import { format } from 'date-fns';

/**
 * Format a Date or ISO string to DD/MM/YYYY.
 */
export const formatDate = (date: string | Date): string => {
  const d = typeof date === 'string' ? new Date(date) : date;
  return format(d, 'dd/MM/yyyy');
};
