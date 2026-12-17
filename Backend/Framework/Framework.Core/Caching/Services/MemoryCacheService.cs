using Framework.Core.Caching.Interfaces;
using Microsoft.Extensions.Caching.Memory;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Framework.Core.Caching.Services
{
    /// <summary>
    /// Generic in-memory cache service implementing cache-aside pattern with stampede protection.
    /// Thread-safe and supports prefix-based invalidation via key registry.
    /// </summary>
    public class MemoryCacheService : ICacheService
    {
        private readonly IMemoryCache _cache;
        private readonly object _keyLock = new object();

        /// <summary>
        /// Thread-safe registry of all cached keys grouped by prefix.
        /// Used for efficient prefix-based invalidation.
        /// </summary>
        private readonly Dictionary<string, HashSet<string>> _keyRegistry = new Dictionary<string, HashSet<string>>();

        /// <summary>
        /// For each cache key, holds a SemaphoreSlim to prevent cache stampede.
        /// Multiple threads waiting on the same cache miss will coalesce into one DB call.
        /// </summary>
        private readonly Dictionary<string, System.Threading.SemaphoreSlim> _inFlightRequests = new Dictionary<string, System.Threading.SemaphoreSlim>();
        private readonly object _inFlightLock = new object();

        public MemoryCacheService(IMemoryCache cache)
        {
            _cache = cache ?? throw new ArgumentNullException(nameof(cache));
        }

        /// <summary>
        /// Gets data from cache or retrieves it from factory (with stampede protection).
        /// </summary>
        public async Task<T> GetOrCreateAsync<T>(string key, Func<Task<T>> factory, CacheOptions options = null) where T : class
        {
            if (string.IsNullOrEmpty(key))
                throw new ArgumentException("Cache key cannot be null or empty", nameof(key));

            if (factory == null)
                throw new ArgumentNullException(nameof(factory));

            // Attempt to get from cache first
            if (_cache.TryGetValue(key, out object cachedValue) && cachedValue is T typedValue)
            {
                return typedValue;
            }

            // Get or create the semaphore for this key (stampede protection)
            System.Threading.SemaphoreSlim semaphore;
            lock (_inFlightLock)
            {
                if (!_inFlightRequests.TryGetValue(key, out semaphore))
                {
                    semaphore = new System.Threading.SemaphoreSlim(1, 1);
                    _inFlightRequests[key] = semaphore;
                }
            }

            // All threads waiting on the same key will coordinate here
            await semaphore.WaitAsync();
            try
            {
                // Double-check cache in case another thread already populated it
                if (_cache.TryGetValue(key, out object cachedValue2) && cachedValue2 is T typedValue2)
                {
                    return typedValue2;
                }

                // Retrieve from factory (database, API, etc.)
                T value = await factory();

                // Store in cache (but DON'T cache null/"not found" results)
                if (value != null)
                {
                    await SetAsync(key, value, options);
                }

                return value;
            }
            finally
            {
                semaphore.Release();

                // Cleanup in-flight tracking after some time to avoid memory leak
                lock (_inFlightLock)
                {
                    if (semaphore.CurrentCount == 1)
                    {
                        _inFlightRequests.Remove(key);
                    }
                }
            }
        }

        /// <summary>
        /// Gets from cache without fallback factory.
        /// </summary>
        public Task<T> GetAsync<T>(string key) where T : class
        {
            if (string.IsNullOrEmpty(key))
                throw new ArgumentException("Cache key cannot be null or empty", nameof(key));

            if (_cache.TryGetValue(key, out object cachedValue) && cachedValue is T typedValue)
            {
                return Task.FromResult(typedValue);
            }

            return Task.FromResult<T>(null);
        }

        /// <summary>
        /// Stores data in cache with expiration options.
        /// </summary>
        public Task SetAsync<T>(string key, T value, CacheOptions options = null) where T : class
        {
            if (string.IsNullOrEmpty(key))
                throw new ArgumentException("Cache key cannot be null or empty", nameof(key));

            options ??= CacheOptions.Default;

            // Create cache entry options
            var cacheEntryOptions = new MemoryCacheEntryOptions();

            if (options.AbsoluteExpiration.HasValue)
            {
                cacheEntryOptions.AbsoluteExpirationRelativeToNow = options.AbsoluteExpiration;
            }

            if (options.SlidingExpiration.HasValue)
            {
                cacheEntryOptions.SlidingExpiration = options.SlidingExpiration;
            }

            // Track this key in the registry for prefix-based invalidation
            TrackKey(key);

            // Set in memory cache
            _cache.Set(key, value, cacheEntryOptions);

            return Task.CompletedTask;
        }

        /// <summary>
        /// Removes a single cache entry by exact key.
        /// </summary>
        public Task RemoveAsync(string key)
        {
            if (string.IsNullOrEmpty(key))
                throw new ArgumentException("Cache key cannot be null or empty", nameof(key));

            lock (_keyLock)
            {
                // Remove from registry
                foreach (var prefix in _keyRegistry.Keys.ToList())
                {
                    if (_keyRegistry[prefix].Remove(key) && _keyRegistry[prefix].Count == 0)
                    {
                        _keyRegistry.Remove(prefix);
                    }
                }
            }

            _cache.Remove(key);
            return Task.CompletedTask;
        }

        /// <summary>
        /// Removes all entries matching a prefix pattern.
        /// Example: "Families:List:*" removes all Families:List:{queryHash} entries.
        /// </summary>
        public Task RemoveByPrefixAsync(string prefix)
        {
            if (string.IsNullOrEmpty(prefix))
                throw new ArgumentException("Prefix cannot be null or empty", nameof(prefix));

            lock (_keyLock)
            {
                if (_keyRegistry.TryGetValue(prefix, out var keysToRemove))
                {
                    foreach (var key in keysToRemove)
                    {
                        _cache.Remove(key);
                    }
                    _keyRegistry.Remove(prefix);
                }
            }

            return Task.CompletedTask;
        }

        /// <summary>
        /// Removes all entries for an entity type (e.g., "Families", "Children").
        /// </summary>
        public async Task RemoveByEntityTypeAsync(string entityType)
        {
            if (string.IsNullOrEmpty(entityType))
                throw new ArgumentException("Entity type cannot be null or empty", nameof(entityType));

            // Remove all prefixes that start with the entity type
            var prefixesToRemove = new List<string>();

            lock (_keyLock)
            {
                prefixesToRemove.AddRange(
                    _keyRegistry.Keys.Where(p => p.StartsWith(entityType + ":")).ToList()
                );
            }

            foreach (var prefix in prefixesToRemove)
            {
                await RemoveByPrefixAsync(prefix);
            }
        }

        /// <summary>
        /// Checks if a key exists in cache.
        /// </summary>
        public Task<bool> ExistsAsync(string key)
        {
            if (string.IsNullOrEmpty(key))
                throw new ArgumentException("Cache key cannot be null or empty", nameof(key));

            return Task.FromResult(_cache.TryGetValue(key, out _));
        }

        /// <summary>
        /// Gets cache statistics for monitoring.
        /// </summary>
        public Task<CacheStatistics> GetStatisticsAsync()
        {
            lock (_keyLock)
            {
                var stats = new CacheStatistics
                {
                    CollectionTime = DateTime.UtcNow,
                    TotalEntries = _keyRegistry.Values.Sum(hs => hs.Count),
                    EntriesByPrefix = _keyRegistry.ToDictionary(kvp => kvp.Key, kvp => kvp.Value.Count)
                };

                return Task.FromResult(stats);
            }
        }

        /// <summary>
        /// Internal helper to track cache keys by prefix for group invalidation.
        /// </summary>
        private void TrackKey(string key)
        {
            lock (_keyLock)
            {
                // Extract prefix from key (e.g., "Families:ById" from "Families:ById:123")
                var parts = key.Split(':');
                if (parts.Length >= 2)
                {
                    var prefix = $"{parts[0]}:{parts[1]}:*";

                    if (!_keyRegistry.ContainsKey(prefix))
                    {
                        _keyRegistry[prefix] = new HashSet<string>();
                    }

                    _keyRegistry[prefix].Add(key);
                }
            }
        }
    }
}
