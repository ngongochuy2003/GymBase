import { parseWebEnv } from '@gymbase/web-shared/config';

export const env = parseWebEnv({ apiUrl: import.meta.env.VITE_API_URL });
