using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.DependencyInjection;

namespace IIROSA.Api.Authorization;

/// <summary>
/// Authorizes an API action by role, permission claim, or ordinary claim.
/// Admin and SuperAdmin are application-wide operators and bypass these per-action
/// requirements. Tenant boundaries still need to be enforced by the action/service.
/// </summary>
[AttributeUsage(AttributeTargets.Class | AttributeTargets.Method, AllowMultiple = true, Inherited = true)]
public sealed class AccessAuthorizeAttribute : Attribute, IAsyncAuthorizationFilter
{
    public string? Roles { get; set; }
    public string? Permissions { get; set; }
    public string? ClaimType { get; set; }
    public string? ClaimValue { get; set; }
    public string? Policy { get; set; }

    public async Task OnAuthorizationAsync(AuthorizationFilterContext context)
    {
        var user = context.HttpContext.User;
        if (user.Identity?.IsAuthenticated != true)
        {
            context.Result = new UnauthorizedResult();
            return;
        }

        if (!string.IsNullOrWhiteSpace(Policy))
        {
            if (user.IsInRole("Admin") || user.IsInRole("SuperAdmin")) return;
            var authorization = context.HttpContext.RequestServices.GetRequiredService<IAuthorizationService>();
            if ((await authorization.AuthorizeAsync(user, Policy)).Succeeded) return;
            context.Result = new ForbidResult();
            return;
        }

        var access = context.HttpContext.RequestServices.GetRequiredService<IAccessAuthorizationService>();
        if (access.IsAuthorized(user, Roles, Permissions, ClaimType, ClaimValue))
            return;

        context.Result = new ForbidResult();
    }
}
