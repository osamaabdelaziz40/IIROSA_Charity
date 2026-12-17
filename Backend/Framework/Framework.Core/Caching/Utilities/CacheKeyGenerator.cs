using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Cryptography;
using System.Text;

namespace Framework.Core.Caching.Utilities
{
    /// <summary>
    /// Utility for generating consistent cache keys following the pattern:
    /// EntityType:OperationType:Identifier
    /// Example: Families:ById:guid, Families:List:hash, Children:ById:guid
    /// </summary>
    public static class CacheKeyGenerator
    {
        // Prefix constants for each entity type
        public const string FamiliesPrefix = "Families";
        public const string ChildrenPrefix = "Children";
        public const string ParentsPrefix = "Parents";

        // Operation type constants
        public const string ByIdOperation = "ById";
        public const string ListOperation = "List";
        public const string FilterOperation = "Filter";

        /// <summary>
        /// Generates a cache key for fetching an entity by ID.
        /// Format: {entityType}:ById:{id}
        /// </summary>
        public static string GenerateByIdKey(string entityType, Guid id)
        {
            if (string.IsNullOrEmpty(entityType))
                throw new ArgumentException("Entity type cannot be null or empty", nameof(entityType));

            return $"{entityType}:{ByIdOperation}:{id}";
        }

        /// <summary>
        /// Generates a cache key for a list query with optional filter and pagination.
        /// Uses hash of filter parameters to create unique key for different queries.
        /// Format: {entityType}:List:{hash}
        /// </summary>
        public static string GenerateListKey(string entityType, int page = 1, int pageSize = 10, string searchText = null, string sortBy = null)
        {
            if (string.IsNullOrEmpty(entityType))
                throw new ArgumentException("Entity type cannot be null or empty", nameof(entityType));

            // Create a consistent hash of list parameters
            var hashInput = $"{page}#{pageSize}#{searchText ?? ""}#{sortBy ?? ""}";
            var hash = GenerateHash(hashInput);

            return $"{entityType}:{ListOperation}:{hash}";
        }

        /// <summary>
        /// Generates a cache key for a filtered query.
        /// Useful for queries beyond simple list (e.g., by role, by status, by date range).
        /// Format: {entityType}:Filter:{hash}
        /// </summary>
        public static string GenerateFilterKey(string entityType, Dictionary<string, object> filterParams)
        {
            if (string.IsNullOrEmpty(entityType))
                throw new ArgumentException("Entity type cannot be null or empty", nameof(entityType));

            if (filterParams == null || filterParams.Count == 0)
                return $"{entityType}:{FilterOperation}:all";

            // Create consistent hash from filter parameters
            var sortedParams = filterParams.OrderBy(kvp => kvp.Key).ToList();
            var hashInput = string.Join("#", sortedParams.Select(kvp => $"{kvp.Key}={kvp.Value}"));
            var hash = GenerateHash(hashInput);

            return $"{entityType}:{FilterOperation}:{hash}";
        }

        /// <summary>
        /// Generates a custom cache key with arbitrary parameters.
        /// Format: {entityType}:{operation}:{identifier}
        /// </summary>
        public static string GenerateCustomKey(string entityType, string operation, string identifier)
        {
            if (string.IsNullOrEmpty(entityType) || string.IsNullOrEmpty(operation) || string.IsNullOrEmpty(identifier))
                throw new ArgumentException("All parameters must be non-null and non-empty");

            return $"{entityType}:{operation}:{identifier}";
        }

        /// <summary>
        /// Generates a prefix pattern for invalidating all entries of a specific type.
        /// Example: "Families:*" matches all Families cache entries.
        /// </summary>
        public static string GenerateEntityTypePrefix(string entityType)
        {
            if (string.IsNullOrEmpty(entityType))
                throw new ArgumentException("Entity type cannot be null or empty", nameof(entityType));

            return $"{entityType}:*";
        }

        /// <summary>
        /// Generates a prefix pattern for invalidating all list entries of a specific type.
        /// Example: "Families:List:*" invalidates all Families lists regardless of filters.
        /// </summary>
        public static string GenerateListPrefix(string entityType)
        {
            if (string.IsNullOrEmpty(entityType))
                throw new ArgumentException("Entity type cannot be null or empty", nameof(entityType));

            return $"{entityType}:{ListOperation}:*";
        }

        /// <summary>
        /// Generates a prefix pattern for invalidating all filtered entries.
        /// </summary>
        public static string GenerateFilterPrefix(string entityType)
        {
            if (string.IsNullOrEmpty(entityType))
                throw new ArgumentException("Entity type cannot be null or empty", nameof(entityType));

            return $"{entityType}:{FilterOperation}:*";
        }

        /// <summary>
        /// Generates a SHA256 hash of a string for use in cache keys.
        /// Provides consistent hashing across application instances.
        /// </summary>
        private static string GenerateHash(string input)
        {
            if (string.IsNullOrEmpty(input))
                return "empty";

            using (var sha256 = SHA256.Create())
            {
                var hashBytes = sha256.ComputeHash(Encoding.UTF8.GetBytes(input));
                return Convert.ToBase64String(hashBytes).Replace("+", "-").Replace("/", "_").Replace("=", "");
            }
        }
    }

    /// <summary>
    /// Invalidation matrix defining which cache entries must be cleared on each write operation.
    /// This documents the relationships between entities and helps ensure cache consistency.
    /// </summary>
    public static class CacheInvalidationMatrix
    {
        /// <summary>
        /// When a Family is created:
        /// - Invalidate all Families lists (users expect new family in list)
        /// - Invalidate filtered queries (might match new family)
        /// - DO NOT invalidate individual Family:ById keys (new family has new ID, no old cache entry)
        /// </summary>
        public static class FamilyInsert
        {
            public static string[] PrefixesToInvalidate => new[]
            {
                CacheKeyGenerator.GenerateListPrefix(CacheKeyGenerator.FamiliesPrefix),
                CacheKeyGenerator.GenerateFilterPrefix(CacheKeyGenerator.FamiliesPrefix)
            };

            public static string Rationale => "New families must appear in list queries and filtered results";
        }

        /// <summary>
        /// When a Family is updated:
        /// - Invalidate Family:ById:{id} (family details changed)
        /// - Invalidate all Families lists (family may have moved in sort order)
        /// - Invalidate filtered queries (family may no longer match filter, or moved within results)
        /// - Invalidate Children lists/filters (child responses include family data)
        /// - Invalidate Parents lists/filters (parent responses may include family reference)
        /// </summary>
        public static class FamilyUpdate
        {
            public static string[] PrefixesToInvalidate(Guid familyId) => new[]
            {
                CacheKeyGenerator.GenerateByIdKey(CacheKeyGenerator.FamiliesPrefix, familyId),
                CacheKeyGenerator.GenerateListPrefix(CacheKeyGenerator.FamiliesPrefix),
                CacheKeyGenerator.GenerateFilterPrefix(CacheKeyGenerator.FamiliesPrefix),
                CacheKeyGenerator.GenerateListPrefix(CacheKeyGenerator.ChildrenPrefix),
                CacheKeyGenerator.GenerateFilterPrefix(CacheKeyGenerator.ChildrenPrefix),
                CacheKeyGenerator.GenerateListPrefix(CacheKeyGenerator.ParentsPrefix),
                CacheKeyGenerator.GenerateFilterPrefix(CacheKeyGenerator.ParentsPrefix)
            };

            public static string Rationale => "Family details affect family itself, children and parents responses which include family data";
        }

        /// <summary>
        /// When a Family is deleted:
        /// - Remove Family:ById:{id} (entity no longer exists)
        /// - Invalidate all Families lists (delete must reflect in lists)
        /// - Invalidate filtered queries
        /// - Invalidate all Children entries (children belong to family, children list/details affected)
        /// - Invalidate all Parents entries  (parents belong to families, may be affected)
        /// </summary>
        public static class FamilyDelete
        {
            public static string[] PrefixesToInvalidate(Guid familyId) => new[]
            {
                CacheKeyGenerator.GenerateByIdKey(CacheKeyGenerator.FamiliesPrefix, familyId),
                CacheKeyGenerator.GenerateListPrefix(CacheKeyGenerator.FamiliesPrefix),
                CacheKeyGenerator.GenerateFilterPrefix(CacheKeyGenerator.FamiliesPrefix),
                CacheKeyGenerator.GenerateEntityTypePrefix(CacheKeyGenerator.ChildrenPrefix),
                CacheKeyGenerator.GenerateEntityTypePrefix(CacheKeyGenerator.ParentsPrefix)
            };

            public static string Rationale => "Deleted family no longer returns, affects children and parents linked to that family";
        }

        /// <summary>
        /// When a Child is created:
        /// - Invalidate all Children lists (new child must appear)
        /// - Invalidate filtered Children queries
        /// - Invalidate Family lists/details (family now has additional child)
        /// </summary>
        public static class ChildInsert
        {
            public static string[] PrefixesToInvalidate => new[]
            {
                CacheKeyGenerator.GenerateListPrefix(CacheKeyGenerator.ChildrenPrefix),
                CacheKeyGenerator.GenerateFilterPrefix(CacheKeyGenerator.ChildrenPrefix),
                CacheKeyGenerator.GenerateListPrefix(CacheKeyGenerator.FamiliesPrefix),
                CacheKeyGenerator.GenerateListPrefix(CacheKeyGenerator.ParentsPrefix)
            };

            public static string Rationale => "New child affects children lists and family/parent response counts";
        }

        /// <summary>
        /// When a Child is updated:
        /// - Invalidate Child:ById:{id} (child details changed)
        /// - Invalidate all Children lists (child may move in sort order)
        /// - Invalidate filtered Children queries
        /// - Invalidate Family lists (family data may include child summary)
        /// - Invalidate Parent lists (parent-child relationships may be shown)
        /// </summary>
        public static class ChildUpdate
        {
            public static string[] PrefixesToInvalidate(Guid childId) => new[]
            {
                CacheKeyGenerator.GenerateByIdKey(CacheKeyGenerator.ChildrenPrefix, childId),
                CacheKeyGenerator.GenerateListPrefix(CacheKeyGenerator.ChildrenPrefix),
                CacheKeyGenerator.GenerateFilterPrefix(CacheKeyGenerator.ChildrenPrefix),
                CacheKeyGenerator.GenerateListPrefix(CacheKeyGenerator.FamiliesPrefix),
                CacheKeyGenerator.GenerateFilterPrefix(CacheKeyGenerator.FamiliesPrefix),
                CacheKeyGenerator.GenerateListPrefix(CacheKeyGenerator.ParentsPrefix)
            };

            public static string Rationale => "Child details affect family profiles and parent-child relationships";
        }

        /// <summary>
        /// When a Child is deleted:
        /// - Remove Child:ById:{id}
        /// - Invalidate all Children lists/filters
        /// - Invalidate Family lists/details (child no longer belongs to family)
        /// - Invalidate all Parent entries (parent-child relationships changed)
        /// </summary>
        public static class ChildDelete
        {
            public static string[] PrefixesToInvalidate(Guid childId) => new[]
            {
                CacheKeyGenerator.GenerateByIdKey(CacheKeyGenerator.ChildrenPrefix, childId),
                CacheKeyGenerator.GenerateListPrefix(CacheKeyGenerator.ChildrenPrefix),
                CacheKeyGenerator.GenerateFilterPrefix(CacheKeyGenerator.ChildrenPrefix),
                CacheKeyGenerator.GenerateEntityTypePrefix(CacheKeyGenerator.FamiliesPrefix),
                CacheKeyGenerator.GenerateEntityTypePrefix(CacheKeyGenerator.ParentsPrefix)
            };

            public static string Rationale => "Deleted child no longer appears, affects family and parent records";
        }

        /// <summary>
        /// When a Parent is created:
        /// - Invalidate all Parents lists (new parent must appear)
        /// - Invalidate filtered Parents queries
        /// - Invalidate Family lists (family now has additional parent)
        /// - Invalidate Children lists (child may show parent info)
        /// </summary>
        public static class ParentInsert
        {
            public static string[] PrefixesToInvalidate => new[]
            {
                CacheKeyGenerator.GenerateListPrefix(CacheKeyGenerator.ParentsPrefix),
                CacheKeyGenerator.GenerateFilterPrefix(CacheKeyGenerator.ParentsPrefix),
                CacheKeyGenerator.GenerateListPrefix(CacheKeyGenerator.FamiliesPrefix),
                CacheKeyGenerator.GenerateListPrefix(CacheKeyGenerator.ChildrenPrefix)
            };

            public static string Rationale => "New parent affects parent lists and may affect family/child records";
        }

        /// <summary>
        /// When a Parent is updated:
        /// - Invalidate Parent:ById:{id}
        /// - Invalidate all Parents lists/filters
        /// - Invalidate Family lists (family data may include parent info)
        /// - Invalidate Children lists (child responses may show parent details)
        /// </summary>
        public static class ParentUpdate
        {
            public static string[] PrefixesToInvalidate(Guid parentId) => new[]
            {
                CacheKeyGenerator.GenerateByIdKey(CacheKeyGenerator.ParentsPrefix, parentId),
                CacheKeyGenerator.GenerateListPrefix(CacheKeyGenerator.ParentsPrefix),
                CacheKeyGenerator.GenerateFilterPrefix(CacheKeyGenerator.ParentsPrefix),
                CacheKeyGenerator.GenerateListPrefix(CacheKeyGenerator.FamiliesPrefix),
                CacheKeyGenerator.GenerateFilterPrefix(CacheKeyGenerator.FamiliesPrefix),
                CacheKeyGenerator.GenerateListPrefix(CacheKeyGenerator.ChildrenPrefix)
            };

            public static string Rationale => "Parent details affect family profiles and child records";
        }

        /// <summary>
        /// When a Parent is deleted:
        /// - Remove Parent:ById:{id}
        /// - Invalidate all Parents lists/filters
        /// - Invalidate Family lists (parent no longer associated with family)
        /// - Invalidate all Children entries (parent-child relationships changed)
        /// </summary>
        public static class ParentDelete
        {
            public static string[] PrefixesToInvalidate(Guid parentId) => new[]
            {
                CacheKeyGenerator.GenerateByIdKey(CacheKeyGenerator.ParentsPrefix, parentId),
                CacheKeyGenerator.GenerateListPrefix(CacheKeyGenerator.ParentsPrefix),
                CacheKeyGenerator.GenerateFilterPrefix(CacheKeyGenerator.ParentsPrefix),
                CacheKeyGenerator.GenerateEntityTypePrefix(CacheKeyGenerator.FamiliesPrefix),
                CacheKeyGenerator.GenerateEntityTypePrefix(CacheKeyGenerator.ChildrenPrefix)
            };

            public static string Rationale => "Deleted parent no longer appears, affects family and child records";
        }
    }
}
