using System.Security.Claims;
using IIROSA.Application.Interfaces;

namespace IIROSA.Api.Services;

/// <summary>
/// Resolves the current caller from the access token attached to the request.
/// </summary>
/// <remarks>
/// Lives in the API layer because it reads <see cref="IHttpContextAccessor"/>; the Application
/// layer consumes only the <see cref="ICurrentUserService"/> abstraction.
/// </remarks>
public class CurrentUserService : ICurrentUserService
{
    /// <summary>
    /// Roles that act on behalf of head office and may therefore look across charities.
    /// </summary>
    private static readonly string[] HeadOfficeRoles = { "SuperAdmin", "Admin" };

    private readonly IHttpContextAccessor _httpContextAccessor;
    private readonly IIROSA.Api.Authorization.IAccessAuthorizationService _accessAuthorization;

    public CurrentUserService(
        IHttpContextAccessor httpContextAccessor,
        IIROSA.Api.Authorization.IAccessAuthorizationService accessAuthorization)
    {
        _httpContextAccessor = httpContextAccessor;
        _accessAuthorization = accessAuthorization;
    }

    private ClaimsPrincipal? Principal => _httpContextAccessor.HttpContext?.User;

    public bool IsAuthenticated => Principal?.Identity?.IsAuthenticated ?? false;

    public Guid? UserId =>
        Guid.TryParse(Principal?.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var id)
            ? id
            : null;

    public Guid? CharityId =>
        Guid.TryParse(Principal?.FindFirst(IiroSaClaimTypes.CharityId)?.Value, out var id)
            ? id
            : null;

    public int? CountryId =>
        int.TryParse(Principal?.FindFirst(IiroSaClaimTypes.CountryId)?.Value, out var id)
            ? id
            : null;

    /// <summary>
    /// A caller carrying a charity claim is bound to that charity and is never head office, even
    /// if they also hold an HQ role. Role alone does not widen scope.
    /// </summary>
    public bool IsHeadOffice =>
        IsAuthenticated && !CharityId.HasValue && HeadOfficeRoles.Any(IsInRole);

    public bool IsInRole(string role) => Principal?.IsInRole(role) ?? false;

    public bool HasPermission(string permission) => Principal?.Claims.Any(claim =>
        claim.Type == "permission" && string.Equals(claim.Value, permission, StringComparison.OrdinalIgnoreCase)) ?? false;

    public bool HasClaim(string claimType, string? claimValue = null) => Principal?.Claims.Any(claim =>
        string.Equals(claim.Type, claimType, StringComparison.OrdinalIgnoreCase) &&
        (string.IsNullOrWhiteSpace(claimValue) || string.Equals(claim.Value, claimValue, StringComparison.OrdinalIgnoreCase))) ?? false;

    public bool IsAuthorized(string? roles = null, string? permissions = null, string? claimType = null, string? claimValue = null) =>
        Principal != null && _accessAuthorization.IsAuthorized(Principal, roles, permissions, claimType, claimValue);
}
