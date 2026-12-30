/**
 * Every user-facing string of the kit. English by default; an app overrides any subset through
 * `<UiProvider labels={…}>` and keeps them reactive by passing getters:
 *
 * ```tsx
 * <UiProvider labels={{ get close() { return t.common.close(); } }}>
 * ```
 */
export interface UiLabels {
  // Shared
  close: string;
  clear: string;
  loading: string;
  noOptions: string;
  search: string;
  selectAll: string;
  deselectAll: string;
  selectedCount: (count: number) => string;
  removeItem: (label: string) => string;
  showPassword: string;
  hidePassword: string;
  // Alerts
  ok: string;
  cancel: string;
  confirm: string;
  yes: string;
  no: string;
  delete: string;
  deleteTitle: string;
  deleteText: (item: string) => string;
  loadingTitle: string;
  // Toasts
  notifications: string;
  dismissToast: string;
  online: string;
  onlineDetail: string;
  offline: string;
  offlineDetail: string;
  // Date and time
  openCalendar: string;
  openTime: string;
  previousMonth: string;
  nextMonth: string;
  month: string;
  year: string;
  week: string;
  today: string;
  now: string;
  hours: string;
  minutes: string;
  seconds: string;
  period: string;
  apply: string;
  rangeSeparator: string;
  // Stepper and forms
  previous: string;
  next: string;
  complete: string;
  stepOf: (current: number, total: number) => string;
  optional: string;
  required: string;
  notProvided: string;
  formErrors: (count: number) => string;
  // Validation
  errorRequired: string;
  errorEmail: string;
  errorPattern: string;
  errorMinLength: (min: number) => string;
  errorMaxLength: (max: number) => string;
  errorMin: (min: number) => string;
  errorMax: (max: number) => string;
  // Table
  tableEmpty: string;
  actions: string;
  selectRow: string;
  deselectRow: string;
  selectAllRows: string;
  deselectAllRows: string;
  clearSelection: string;
  sortBy: (column: string) => string;
  columns: string;
  showAllColumns: string;
  hideAllColumns: string;
  resetColumns: string;
  activeFilters: string;
  clearFilters: string;
  filterColumn: (column: string) => string;
  removeFilter: (column: string) => string;
  filterMin: string;
  filterMax: string;
  clearSearch: string;
  pagination: string;
  itemsPerPage: string;
  firstPage: string;
  previousPage: string;
  nextPage: string;
  lastPage: string;
  goToPage: (page: number) => string;
  pageOfTotal: (page: number, total: number) => string;
  rangeOfTotal: (from: number, to: number, total: number) => string;
}

export const DEFAULT_LABELS: UiLabels = {
  close: 'Close',
  clear: 'Clear',
  loading: 'Loading…',
  noOptions: 'No options found',
  search: 'Search…',
  selectAll: 'Select all',
  deselectAll: 'Deselect all',
  selectedCount: (count) => `${count} selected`,
  removeItem: (label) => `Remove ${label}`,
  showPassword: 'Show password',
  hidePassword: 'Hide password',
  ok: 'OK',
  cancel: 'Cancel',
  confirm: 'Confirm',
  yes: 'Yes',
  no: 'No',
  delete: 'Delete',
  deleteTitle: 'Are you sure?',
  deleteText: (item) => (item ? `"${item}" will be deleted. This cannot be undone.` : 'This cannot be undone.'),
  loadingTitle: 'Processing…',
  notifications: 'Notifications',
  dismissToast: 'Dismiss notification',
  online: 'Back online',
  onlineDetail: 'Your connection was restored.',
  offline: 'You are offline',
  offlineDetail: 'Check your connection. Some features will not work.',
  openCalendar: 'Open calendar',
  openTime: 'Choose a time',
  previousMonth: 'Previous month',
  nextMonth: 'Next month',
  month: 'Month',
  year: 'Year',
  week: 'Wk',
  today: 'Today',
  now: 'Now',
  hours: 'Hours',
  minutes: 'Minutes',
  seconds: 'Seconds',
  period: 'AM/PM',
  apply: 'Apply',
  rangeSeparator: '–',
  previous: 'Previous',
  next: 'Next',
  complete: 'Complete',
  stepOf: (current, total) => `Step ${current} of ${total}`,
  optional: 'optional',
  required: 'required',
  notProvided: 'Not provided',
  formErrors: (count) => (count === 1 ? '1 field needs attention.' : `${count} fields need attention.`),
  errorRequired: 'This field is required.',
  errorEmail: 'Enter a valid email address.',
  errorPattern: 'The format is not valid.',
  errorMinLength: (min) => `Enter at least ${min} characters.`,
  errorMaxLength: (max) => `Enter at most ${max} characters.`,
  errorMin: (min) => `Must be ${min} or more.`,
  errorMax: (max) => `Must be ${max} or less.`,
  tableEmpty: 'No data available',
  actions: 'Actions',
  selectRow: 'Select row',
  deselectRow: 'Deselect row',
  selectAllRows: 'Select all rows',
  deselectAllRows: 'Deselect all rows',
  clearSelection: 'Clear selection',
  sortBy: (column) => `Sort by ${column}`,
  columns: 'Columns',
  showAllColumns: 'Show all',
  hideAllColumns: 'Hide all',
  resetColumns: 'Reset',
  activeFilters: 'Active filters',
  clearFilters: 'Clear all filters',
  filterColumn: (column) => `Filter ${column}`,
  removeFilter: (column) => `Remove filter: ${column}`,
  filterMin: 'Min',
  filterMax: 'Max',
  clearSearch: 'Clear search',
  pagination: 'Pagination',
  itemsPerPage: 'Rows per page',
  firstPage: 'First page',
  previousPage: 'Previous page',
  nextPage: 'Next page',
  lastPage: 'Last page',
  goToPage: (page) => `Go to page ${page}`,
  pageOfTotal: (page, total) => `Page ${page} of ${total}`,
  rangeOfTotal: (from, to, total) => `${from}–${to} of ${total}`,
};
