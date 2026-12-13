import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { LookupBase } from '../models/lookup.base.model';

/**
 * Lookup payloads as they arrive after ApiResponseInterceptor strips the server's
 * ApiResponse envelope: some lookup endpoints answer with a bare array, paged ones
 * with { items, totalCount } — consumers (drop-down's fetchUrl) normalize both.
 */
export type LookupPayload = Array<LookupBase> | { items?: Array<LookupBase>; totalCount?: number } | null;

@Injectable({
  providedIn: 'root'
})
export class LookupService {

  private _lookups: Array<{ key: string, lookups: LookupPayload }> = []

  constructor(private http: HttpClient) {
  }

  getLookup(url: string): Observable<LookupPayload> {
    let value = this._lookups.find(l => l.key == url)

    if (value)
      return of(value.lookups);
    return this.http.get<LookupPayload>(url);
  }

  saveLookup(key: string, lookups: LookupPayload) {
    this._lookups.push({ key, lookups })
  }
}
