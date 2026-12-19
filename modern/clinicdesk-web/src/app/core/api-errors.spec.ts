import { HttpErrorResponse } from '@angular/common/http';
import { toApiError } from './api-errors';

describe('toApiError', () => {
  it('reads the v1 Web API 2 {"Message"} body', () => {
    const e = toApiError(new HttpErrorResponse({ status: 409, error: { Message: 'This time slot is already booked.' } }));
    expect(e.status).toBe(409);
    expect(e.detail).toBe('This time slot is already booked.');
  });

  it('reads a v2 ProblemDetails body and camel-cases field names', () => {
    const e = toApiError(new HttpErrorResponse({
      status: 400,
      error: { title: 'One or more validation errors occurred.', status: 400, errors: { FullName: ['Full name is required.'] } },
    }));
    expect(e.title).toBe('One or more validation errors occurred.');
    expect(e.fieldErrors).toEqual({ fullName: ['Full name is required.'] });
  });

  it('explains a network failure', () => {
    const e = toApiError(new HttpErrorResponse({ status: 0, error: new ProgressEvent('error') }));
    expect(e.title).toBe('The server cannot be reached');
  });
});
