import { HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, throwError } from 'rxjs';
import { ApiError } from './models';

const camel = (k: string) => k.charAt(0).toLowerCase() + k.slice(1);

/** Turns v1 {"Message"} bodies and v2 ProblemDetails into one ApiError with camelCase field names. */
export function toApiError(e: unknown): ApiError {
  if (!(e instanceof HttpErrorResponse)) return new ApiError(0, 'Unexpected error', String(e));
  if (e.status === 0) return new ApiError(0, 'The server cannot be reached', 'Check your connection and try again.');
  const body = e.error as Record<string, unknown> | null;
  if (body && typeof body === 'object') {
    if (typeof body['Message'] === 'string') return new ApiError(e.status, body['Message'], body['Message']);
    const errors = (body['errors'] ?? {}) as Record<string, string[]>;
    const fields = Object.fromEntries(Object.entries(errors).map(([k, v]) => [camel(k), v]));
    return new ApiError(e.status, String(body['title'] ?? 'Request failed'), (body['detail'] as string) ?? null, fields);
  }
  return new ApiError(e.status, e.statusText || 'Request failed', null);
}

export const mapErrors = <T>(source: Observable<T>) => source.pipe(catchError((e) => throwError(() => toApiError(e))));
