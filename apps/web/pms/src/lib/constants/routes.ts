export const APP_HOME_PATH = '/';
export const LOGIN_PATH = '/login';
export const PASSWORD_RESET_PATH = '/password-reset';
export const PROJECT_SETTINGS_PATH = '/project-settings';
export const PMS_CODE_MANAGEMENT_PATH = '/admin/code';
export const SETTINGS_PATH = '/settings';
export const GLOBAL_SEARCH_PATH = '/ssoo/search';

export const ROOT_ENTRY_PATHS = [
  '/recovery', APP_HOME_PATH, LOGIN_PATH, PASSWORD_RESET_PATH, SETTINGS_PATH,
  PROJECT_SETTINGS_PATH, PMS_CODE_MANAGEMENT_PATH, GLOBAL_SEARCH_PATH,
  '/admin/menu', '/admin/role', '/admin/master', '/admin/templates',
  '/work',
] as const;
