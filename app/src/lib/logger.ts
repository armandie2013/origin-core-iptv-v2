export const logger = {
  info(message: string, payload?: unknown) {
    if (payload !== undefined) {
      console.log(`[INFO] ${message}`, payload);
      return;
    }

    console.log(`[INFO] ${message}`);
  },

  error(message: string, payload?: unknown) {
    if (payload !== undefined) {
      console.error(`[ERROR] ${message}`, payload);
      return;
    }

    console.error(`[ERROR] ${message}`);
  },

  warn(message: string, payload?: unknown) {
    if (payload !== undefined) {
      console.warn(`[WARN] ${message}`, payload);
      return;
    }

    console.warn(`[WARN] ${message}`);
  },
};