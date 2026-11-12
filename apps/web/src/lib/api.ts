export type * from '@carsharing/contracts';

export async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let message = `Lỗi hệ thống (${response.status})`;
    try {
      const payload: unknown = await response.json();
      if (payload && typeof payload === 'object' && 'error' in payload) {
        const error = payload.error;
        if (
          error &&
          typeof error === 'object' &&
          'message' in error &&
          typeof error.message === 'string'
        ) {
          message = error.message;
        }
      }
    } catch {
      // Non-JSON responses retain the status-based message.
    }
    throw new Error(message);
  }
  return response.json() as Promise<T>;
}
