using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace Framework.Core.Caching.Interfaces
{
    /// <summary>
    /// Generic cache service interface supporting cache-aside pattern with stampede protection.
    /// Provides methods for retrieving, storing, and invalidating cached entries.
    /// </summary>
    public interface ICacheService
    {
        /// <summary>
        /// Gets data from cache or retrieves it from the provided factory function.
        /// Implements cache-aside pattern with request coalescing (stampede protection).
        /// </summary>
        /// <typeparam name="T">Type of the cached data</typeparam>
        /// <param name="key">Unique cache key</param>
        /// <param name="factory">Async factory function to retrieve data from source (DB, API, etc)</param>
        /// <param name="options">Cache expiration and other options (optional)</param>
        /// <returns>Cached or freshly retrieved data</returns>
        Task<T> GetOrCreateAsync<T>(string key, Func<Task<T>> factory, CacheOptions options = null) where T : class;

        /// <summary>
        /// Gets data from cache without fallback to factory.
        /// </summary>
        /// <typeparam name="T">Type of the cached data</typeparam>
        /// <param name="key">Unique cache key</param>
        /// <returns>Cached data, or null if not found</returns>
        Task<T> GetAsync<T>(string key) where T : class;

        /// <summary>
        /// Stores data in cache with optional expiration.
        /// </summary>
        /// <typeparam name="T">Type of the data to cache</typeparam>
        /// <param name="key">Unique cache key</param>
        /// <param name="value">Data to cache</param>
        /// <param name="options">Cache expiration and other options (optional)</param>
        Task SetAsync<T>(string key, T value, CacheOptions options = null) where T : class;

        /// <summary>
        /// Removes a single cache entry by exact key match.
        /// </summary>
        /// <param name="key">Exact cache key to remove</param>
        Task RemoveAsync(string key);

        /// <summary>
        /// Removes all cache entries matching a prefix pattern (e.g., "Families:*", "Children:List:*").
        /// Thread-safe and efficient via internal tracking.
        /// </summary>
        /// <param name="prefix">Prefix pattern (supports wildcard * at end)</param>
        Task RemoveByPrefixAsync(string prefix);

        /// <summary>
        /// Removes all cache entries associated with a specific module/entity type.
        /// Useful for bulk invalidation after operations.
        /// </summary>
        /// <param name="entityType">Entity type (e.g., "Families", "Children", "Parents")</param>
        Task RemoveByEntityTypeAsync(string entityType);

        /// <summary>
        /// Checks if a key exists in cache.
        /// </summary>
        /// <param name="key">Cache key</param>
        /// <returns>True if key exists, false otherwise</returns>
        Task<bool> ExistsAsync(string key);

        /// <summary>
        /// Gets cache statistics for monitoring and debugging.
        /// </summary>
        /// <returns>Cache statistics object</returns>
        Task<CacheStatistics> GetStatisticsAsync();
    }

    /// <summary>
    /// Options for cache storage and expiration.
    /// </summary>
    public class CacheOptions
    {
        /// <summary>
        /// Absolute expiration time for the cache entry.
        /// </summary>
        public TimeSpan? AbsoluteExpiration { get; set; }

        /// <summary>
        /// Sliding expiration - resets on every cache hit.
        /// </summary>
        public TimeSpan? SlidingExpiration { get; set; }

        /// <summary>
        /// Default to 1 hour absolute expiration if not specified.
        /// </summary>
        public static CacheOptions Default => new CacheOptions 
        { 
            AbsoluteExpiration = TimeSpan.FromHours(1) 
        };

        /// <summary>
        /// Short-lived cache (5 minutes).
        /// </summary>
        public static CacheOptions Short => new CacheOptions 
        { 
            AbsoluteExpiration = TimeSpan.FromMinutes(5) 
        };

        /// <summary>
        /// Long-lived cache (24 hours).
        /// </summary>
        public static CacheOptions Long => new CacheOptions 
        { 
            AbsoluteExpiration = TimeSpan.FromHours(24) 
        };
    }

    /// <summary>
    /// Cache statistics for monitoring.
    /// </summary>
    public class CacheStatistics
    {
        public int TotalEntries { get; set; }
        public long ApproximateMemoryBytes { get; set; }
        public DateTime CollectionTime { get; set; }
        public Dictionary<string, int> EntriesByPrefix { get; set; } = new Dictionary<string, int>();
    }
}
