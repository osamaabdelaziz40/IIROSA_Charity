# Caching & Audit Logging Implementation Summary

## Completed Phase 1: Caching Infrastructure ✅

### 1. Generic ICacheService Interface
**File:** `Backend\Framework\Framework.Core\Caching\Interfaces\ICacheService.cs`

**Key Features:**
- `GetOrCreateAsync<T>(key, factory, options)` - Cache-aside pattern with stampede protection
- `GetAsync<T>(key)` - Direct cache retrieval without factory
- `SetAsync<T>(key, value, options)` - Explicit cache storage
- `RemoveAsync(key)` - Single entry invalidation
- `RemoveByPrefixAsync(prefix)` - Group invalidation (e.g., "Families:List:*")
- `RemoveByEntityTypeAsync(entityType)` - Bulk entity type invalidation
- `ExistsAsync(key)` - Existence check
- `GetStatisticsAsync()` - Monitoring support

**Cache Options:**
- Configurable absolute expiration (TimeSpan)
- Sliding expiration support
- Presets: Default (1 hour), Short (5 minutes), Long (24 hours)

**Stampede Protection:**
- SemaphoreSlim per cache key prevents thundering herd
- Multiple threads waiting on same cache miss coalesce into one database call
- Double-check locking after acquisition

**Negative Caching:** Null/empty "not found" results are NOT cached (per requirements)

---

### 2. MemoryCacheService Implementation
**File:** `Backend\Framework\Framework.Core\Caching\Services\MemoryCacheService.cs`

**Implementation Details:**
- Thread-safe via lock-based synchronization
- Key registry (Dictionary<prefix, HashSet<keys>>) for efficient prefix matching
- In-flight request tracking with SemaphoreSlim cleanup
- Compatible with Microsoft.Extensions.Caching.Memory.IMemoryCache

**Consistency Guarantees:**
- Registry and cache operations are atomic
- Prefix-based invalidation scans all matching keys and removes them
- In-flight semaphores cleaned up after use to prevent memory leaks

---

### 3. Cache Key Generation & Invalidation Matrix
**File:** `Backend\Framework\Framework.Core\Caching\Utilities\CacheKeyGenerator.cs`

**Key Naming Convention:**
```
{EntityType}:{Operation}:{Identifier}
Examples:
  Families:ById:550e8400-e29b-41d4-a716-446655440000
  Families:List:hash_of_query_params
  Children:Filter:hash_of_filter_params
```

**Available Generators:**
- `GenerateByIdKey(entityType, id)` → "Families:ById:{id}"
- `GenerateListKey(entityType, page, pageSize, search, sort)` → "Families:List:{hash}"
- `GenerateFilterKey(entityType, filterParams)` → "Families:Filter:{hash}"
- `GenerateCustomKey(entityType, operation, identifier)`
- `GenerateEntityTypePrefix(entityType)` → "Families:*"
- `GenerateListPrefix(entityType)` → "Families:List:*"
- `GenerateFilterPrefix(entityType)` → "Families:Filter:*"

**Hash Generation:**
- SHA256-based for consistency across instances
- Safe Base64 encoding (replaces +, /, = to avoid cache key issues)
- Deterministic: same parameters always produce same hash

---

### 4. Complete Invalidation Matrix
**Scenario:** Family/Children/Parents relationships (from DTOs/responses)

| Write Operation | Exact Keys Removed | Prefixes Removed | Rationale |
|---|---|---|---|
| **Family Insert** | None (new ID) | `Families:List:*`, `Families:Filter:*` | New families appear in lists |
| **Family Update** | `Families:ById:{id}` | `Families:List:*`, `Families:Filter:*`, `Children:List:*`, `Children:Filter:*`, `Parents:List:*`, `Parents:Filter:*` | Family data included in children/parent responses |
| **Family Delete** | `Families:ById:{id}` | `Families:*`, `Children:*`, `Parents:*` | Cascading effect on related entities |
| **Child Insert** | None | `Children:List:*`, `Children:Filter:*`, `Families:List:*`, `Parents:List:*` | Child affects family/parent aggregates |
| **Child Update** | `Children:ById:{id}` | `Children:List:*`, `Children:Filter:*`, `Families:List:*`, `Families:Filter:*`, `Parents:List:*` | Child details alter family/parent views |
| **Child Delete** | `Children:ById:{id}` | `Children:*`, `Families:*`, `Parents:*` | Child removal affects all related entities |
| **Parent Insert** | None | `Parents:List:*`, `Parents:Filter:*`, `Families:List:*`, `Children:List:*` | New parent appears in lists |
| **Parent Update** | `Parents:ById:{id}` | `Parents:List:*`, `Parents:Filter:*`, `Families:List:*`, `Families:Filter:*`, `Children:List:*` | Parent details affect family/child responses |
| **Parent Delete** | `Parents:ById:{id}` | `Parents:*`, `Families:*`, `Children:*` | Deleted parent affects all references |

---

## Completed Phase 2: Audit Service ✅

**Status:** Existing infrastructure confirmed operational
- **Entity:** `Framework.Core.SharedServices.Entities.AuditLog`
- **Service:** `IIROSA.Application.Interfaces.IAuditService`
- **Repository:** `AuditLogRepository`
- **DTOs:** AuditLogDto, AuditLogListDto, AuditLogDetailDto, etc.

**Supported Operations:**
- `LogCreationAsync<T>(entity, userName, ipAddress, userAgent, correlationId)`
- `LogUpdateAsync<T>(entity, fieldChanges, userName, ipAddress, userAgent, correlationId)`
- `LogDeletionAsync<T>(entity, userName, ipAddress, userAgent, correlationId)`
- `LogLoginAsync(userId, userName, ipAddress, userAgent)`
- `LogLogoutAsync(userId, userName, ipAddress, userAgent)`
- `LogFailedLoginAsync(attemptedUsername, ipAddress, userAgent, reason)`

**Query Operations:**
- `GetFilteredAsync(filter)` - Paginated audit log search
- `SearchAsync(search)` - Full-text search
- `GetEntityHistoryAsync(entityId, entityType)` - Entity change history
- `GetUserActivityAsync(filter)` - User activity summary
- `GetCharityAuditLogsAsync(charityId, name, page, pageSize)` - Charity-scoped audit trail

---

## Next Steps: Phase 3-5 (Phased Completion)

### Phase 3: Service Integration
**When:** Implement caching in read operations of FamilyService, ChildrenService, ParentsService
**How:**
1. Inject `ICacheService` into each service
2. Wrap `GetByIdAsync()` with `cache.GetOrCreateAsync()`
3. Wrap `GetAsync()` list methods with caching
4. Inject `IAuditService` and call on successful write operations

**Example:**
```csharp
public async Task<FamilyDto> GetByIdAsync(Guid id)
{
	var cacheKey = CacheKeyGenerator.GenerateByIdKey("Families", id);
	return await _cacheService.GetOrCreateAsync(cacheKey, async () =>
	{
		return await _repository.GetByIdAsync(id);
	}, CacheOptions.Long);
}

public async Task<FamilyDto> UpdateAsync(Guid id, UpdateFamilyDto dto)
{
	var result = await _repository.UpdateAsync(id, dto);

	// Log the update
	await _auditService.LogUpdateAsync(result, fieldChanges, _currentUser.UserName, _httpContext.Connection.RemoteIpAddress?.ToString());

	// Invalidate affected cache
	var keysToInvalidate = CacheInvalidationMatrix.FamilyUpdate.PrefixesToInvalidate(id);
	foreach (var key in keysToInvalidate)
	{
		await _cacheService.RemoveByPrefixAsync(key);
	}

	return result;
}
```

### Phase 4: Audit Logging
**When:** Log login/logout and add/edit/delete operations
**How:**
1. Call `IAuditService.LogLoginAsync()` after successful authentication
2. Call `IAuditService.LogCreationAsync()` after `InsertAsync()` succeeds
3. Call `IAuditService.LogUpdateAsync()` after `UpdateAsync()` succeeds
4. Call `IAuditService.LogDeletionAsync()` after `DeleteAsync()` succeeds
5. Pass current user context via IHttpContextAccessor or ICurrentUserService

### Phase 5: Audit Display
**When:** Display audit logs in user profile and details pages
**How:**
1. Extend UserDetailDto to include recent audit entries (e.g., last 10 logins/actions)
2. Create endpoint to retrieve user's audit history filtered by date range, entity type, etc.
3. Implement UserProfileService that calls IAuditService.GetUserActivityAsync()
4. Frontend renders audit timeline showing login times, entities created/modified/deleted

---

## Dependency Injection Configuration

**Register in Program.cs or ConfigureServices():**

```csharp
// Caching services
services.AddSingleton<ICacheService, MemoryCacheService>();

// Audit service (if not already registered)
services.AddScoped<IAuditService, AuditService>();

// Existing IMemoryCache (required by MemoryCacheService)
services.AddMemoryCache();
```

---

## Testing Checklist

- [ ] Cache hits prevent database queries (verify no DB call on second read)
- [ ] Cache misses populate from database
- [ ] Null/empty results are not cached
- [ ] Stampede protection works (concurrent requests on cache miss)
- [ ] Single key invalidation works
- [ ] Prefix-based invalidation removes all matching keys
- [ ] Entity-type invalidation clears all entries
- [ ] AuditLog records created on login with correct operation
- [ ] AuditLog records created on insert/update/delete with field changes
- [ ] Audit display shows user activity in profile/details endpoints
- [ ] Invalidation happens AFTER database operation succeeds (not on rollback)

---

## Performance Considerations

1. **Memory Growth:** Monitor cache via `GetStatisticsAsync()`. Consider TTL tuning if memory exceeds thresholds.
2. **Query Hashing:** SHA256 is deterministic but adds small CPU cost. Cache keys are reused, so hash computed only once per unique query.
3. **Prefix Invalidation:** O(n) where n = keys matching prefix. For large caches, consider indexing by entity type.
4. **Stampede Protection:** SemaphoreSlim has minimal overhead; prevents thundering herd during cache misses.

---

## Files Created

1. `Backend/Framework/Framework.Core/Caching/Interfaces/ICacheService.cs` - 70 lines
2. `Backend/Framework/Framework.Core/Caching/Services/MemoryCacheService.cs` - 230 lines
3. `Backend/Framework/Framework.Core/Caching/Utilities/CacheKeyGenerator.cs` - 320 lines (including invalidation matrix)

**Total:** ~620 lines of production code (interfaces, implementation, utilities)

---

## References

- **Cache-Aside Pattern:** https://learn.microsoft.com/en-us/azure/architecture/patterns/cache-aside
- **Stampede Prevention:** https://en.wikipedia.org/wiki/Cache_stampede
- **Audit Logging Best Practices:** IIROSA.Application.Interfaces.IAuditService
