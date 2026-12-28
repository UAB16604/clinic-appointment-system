export type Role = 'patient' | 'doctor' | 'admin';
export type Status = 'booked' | 'completed' | 'cancelled';
export interface User { id: number; name: string; email: string; role: Role }
export interface Doctor { id: number; name: string; email: string; specialty: string; room: string; active: boolean }
export interface Slot { time: string; free: boolean }
export interface Hours { weekday: number; start: string; end: string }
export interface Appointment {
  id: number; day: string; time: string; reason: string; notes: string; status: Status; upcoming: boolean;
  doctor: string; specialty: string; room: string; patient: string;
}
export interface Summary {
  totals: { patients: number; doctors: number; today: number; upcoming: number; completed: number; cancelled: number };
  week: { day: string; visits: number }[];
}

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function api<T = void>(method: 'GET' | 'POST' | 'PUT' | 'PATCH', path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'No connection. Check your internet and try again.');
  }
  const data = res.headers.get('content-type')?.includes('json') ? await res.json() : undefined;
  if (!res.ok) throw new ApiError(res.status, data?.error ?? 'The service is not available right now. Please try again.');
  return data as T;
}
