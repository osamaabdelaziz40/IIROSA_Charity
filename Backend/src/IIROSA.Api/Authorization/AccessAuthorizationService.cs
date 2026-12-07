using System.Security.Claims;

namespace IIROSA.Api.Authorization;

public sealed class AccessAuthorizationService : IAccessAuthorizationService
{
    public bool IsAuthorized(
        ClaimsPrincipal user,
        string? roles = null,
        string? permissions = null,
        string? claimType = null,
        string? claimValue = null)
    {
        if (user.Identity?.IsAuthenticated != true) return false;
        if (user.IsInRole("Admin") || user.IsInRole("SuperAdmin")) return true;

        var roleMatch = Split(roles).Any(user.IsInRole);
        var permissionMatch = Split(permissions).Any(permission => user.Claims.Any(claim =>
            claim.Type == "permission" && string.Equals(claim.Value, permission, StringComparison.OrdinalIgnoreCase)));
        var claimMatch = !string.IsNullOrWhiteSpace(claimType) && user.Claims.Any(claim =>
            string.Equals(claim.Type, claimType, StringComparison.OrdinalIgnoreCase) &&
            (string.IsNullOrWhiteSpace(claimValue) ||
             string.Equals(claim.Value, claimValue, StringComparison.OrdinalIgnoreCase)));

        return roleMatch || permissionMatch || claimMatch;
    }

    private static string[] Split(string? value) => string.IsNullOrWhiteSpace(value)
        ? Array.Empty<string>()
        : value.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
}
