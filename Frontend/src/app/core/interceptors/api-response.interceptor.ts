import { Injectable } from '@angular/core';
import {
  HttpRequest,
  HttpHandler,
  HttpEvent,
  HttpInterceptor,
  HttpResponse
} from '@angular/common/http';
import { Observable, map } from 'rxjs';

/**
 * The API envelopes every successful JSON body in the Framework.Core ApiResponse contract
 * (applied server-side by ApiResponseWrapperFilter):
 *   { success, message, value, modelStateErrors, confirm }
 *
 * This interceptor strips the envelope so feature services keep receiving the raw payload
 * (DTO, list, paged result) exactly as before the envelope existed. Behaviour rules:
 *
 * - HTTP 2xx + `success: true`            → emit `value` (the payload) as the response body.
 * - HTTP 2xx + `success` false/absent     → pass the envelope through untouched: a 200 with
 *   `success: false` is a soft failure (e.g. Auth login's ApiResponse without a token) whose
 *   existing consumers read the whole body.
 * - Blobs / arrays / non-envelope bodies  → untouched, so downloads and third-party endpoints
 *   are unaffected.
 *
 * Register AFTER AuthInterceptor so the token is attached on the way out; on the way back this
 * interceptor maps the response before AuthInterceptor's error handling sees it.
 */
@Injectable()
export class ApiResponseInterceptor implements HttpInterceptor {
  intercept(
    request: HttpRequest<unknown>,
    next: HttpHandler
  ): Observable<HttpEvent<unknown>> {
    return next.handle(request).pipe(
      map(event => (event instanceof HttpResponse ? this.unwrap(event) : event))
    );
  }

  private unwrap(response: HttpResponse<unknown>): HttpResponse<unknown> {
    const body = response.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return response;
    }

    const envelope = body as {
      success?: boolean;
      Success?: boolean;
      value?: unknown;
      Value?: unknown;
    };

    const success = envelope.success ?? envelope.Success;
    if (success !== true) {
      return response;
    }

    // Only unwrap a genuine envelope. `value` may be null (message-only responses) but the
    // key must be present, otherwise a DTO that happens to carry a `success` flag passes raw.
    const hasValue = 'value' in envelope || 'Value' in envelope;
    if (!hasValue) {
      return response;
    }

    return response.clone({
      body: envelope.value !== undefined ? envelope.value : envelope.Value
    });
  }
}
