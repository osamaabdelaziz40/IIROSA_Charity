using System.Security.Claims;

namespace IIROSA.Api.Authorization;

/// <summary>Shared role, permission, and claim checks for API filters and API services.</summary>
public interface IAccessAuthorizationService
{
    bool IsAuthorized(
        ClaimsPrincipal user,
        string? roles = null,
        string? permissions = null,
        string? claimType = null,
        string? claimValue = null);
}
