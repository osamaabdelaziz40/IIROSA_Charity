using Framework.Identity.Data.Entities;
using Framework.Identity.Data.Helper;
using Framework.Identity.Data.Services.Interfaces;
using IIROSA.Domain.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Security.Claims;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using IIROSA.Api.Authorization;
using DGA.Raqmi.Application.Services.Users.Dtos;
using IIROSA.Api.Services;
using IIROSA.Localization;

namespace IIROSA.Api.Controllers
{
    public class UpdateMyProfileDto
    {
        public string? FullName { get; set; }
        public string? Email { get; set; }
        public string? PhoneNumber { get; set; }
    }

    public class ChangeMyPasswordDto
    {
        public string OldPassword { get; set; } = string.Empty;
        public string NewPassword { get; set; } = string.Empty;
    }

    /// <summary>
    /// User Management API Controller
    /// Implements UC-1.2 to UC-1.6: User CRUD operations
    /// Refactored to use Framework.Identity services
    /// </summary>
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(AuthenticationSchemes = JwtBearerDefaults.AuthenticationScheme)]
    public class UserManagementController : ControllerBase
    {
        private readonly IUserAppServiceExtended _userAppService;
        private readonly IRoleAppService _roleAppService;
        private readonly ICharityRepository _charityRepository;
        private readonly NotificationDispatcher _notificationDispatcher;
        private readonly ILogger<UserManagementController> _logger;

        public UserManagementController(
            IUserAppServiceExtended userAppService,
            IRoleAppService roleAppService,
            ICharityRepository charityRepository,
            NotificationDispatcher notificationDispatcher,
            ILogger<UserManagementController> logger)
        {
            _userAppService = userAppService;
            _roleAppService = roleAppService;
            _charityRepository = charityRepository;
            _notificationDispatcher = notificationDispatcher;
            _logger = logger;
        }

        [HttpGet("me/profile")]
        public async Task<ActionResult<UserDetailDto>> GetMyProfile()
        {
            var idValue = User.FindFirstValue(ClaimTypes.NameIdentifier)
                ?? User.FindFirstValue("sub")
                ?? User.FindFirstValue("userId");
            if (!Guid.TryParse(idValue, out var userId)) return Unauthorized();
            var user = await _userAppService.GetUserDetailAsync(userId);
            if (user == null) return NotFound();
            await EnrichUserWithCharityNameAsync(user);
            return Ok(user);
        }

        /// <summary>Update the signed-in user's own contact and name details.</summary>
        [HttpPut("me/profile")]
        public async Task<ActionResult<UserDetailDto>> UpdateMyProfile([FromBody] UpdateMyProfileDto model)
        {
            var idValue = User.FindFirstValue(ClaimTypes.NameIdentifier)
                ?? User.FindFirstValue("sub")
                ?? User.FindFirstValue("userId");
            if (!Guid.TryParse(idValue, out var userId)) return Unauthorized();

            var result = await _userAppService.UpdateUserDetailAsync(userId, new UpdateUserDto
            {
                FullName = model.FullName,
                Email = model.Email,
                PhoneNumber = model.PhoneNumber
            });
            if (result == Guid.Empty) return BadRequest(new { message = "Failed to update profile" });

            var updated = await _userAppService.GetUserDetailAsync(userId);
            if (updated == null) return NotFound();
            await EnrichUserWithCharityNameAsync(updated);
            var actorName = updated.FullName ?? updated.UserName;
            var actorArgs = new object[] { actorName };
            await _notificationDispatcher.RecordAndSendByKeyToRolesAsync(
                NotificationResourceKeys.UserProfileUpdatedTitle,
                NotificationResourceKeys.UserProfileUpdatedMessage,
                new[] { "Admin", "SuperAdmin" },
                actorArgs,
                actorArgs);
            return Ok(updated);
        }

        [HttpPost("me/change-password")]
        public async Task<ActionResult> ChangeMyPassword([FromBody] ChangeMyPasswordDto model)
        {
            var idValue = User.FindFirstValue(ClaimTypes.NameIdentifier)
                ?? User.FindFirstValue("sub")
                ?? User.FindFirstValue("userId");
            if (!Guid.TryParse(idValue, out var userId)) return Unauthorized();
            if (string.IsNullOrWhiteSpace(model.OldPassword) || string.IsNullOrWhiteSpace(model.NewPassword))
                return BadRequest(new { message = "Current and new passwords are required." });

            var user = await _userAppService.GetUserDetailAsync(userId);
            if (user == null) return NotFound();

            var changed = await _userAppService.ChangePassword(user.UserName, new ChangePasswordDto
            {
                OldPassword = model.OldPassword,
                NewPassword = model.NewPassword
            });
            if (!changed) return BadRequest(new { message = "The current password is incorrect or the new password does not meet the password policy." });

            _logger.LogInformation("Password changed for current user {UserId}", userId);
            var actorName = user.FullName ?? user.UserName;
            var actorArgs = new object[] { actorName };
            await _notificationDispatcher.RecordAndSendByKeyToRolesAsync(
                NotificationResourceKeys.UserPasswordChangedTitle,
                NotificationResourceKeys.UserPasswordChangedMessage,
                new[] { "Admin", "SuperAdmin" },
                actorArgs,
                actorArgs);
            return Ok(new { message = "Password changed successfully." });
        }

        private async Task EnrichUserWithCharityNameAsync(UserDetailDto user)
        {
            if (user != null && user.CharityId.HasValue && user.CharityId != Guid.Empty)
            {
                var charity = await _charityRepository.GetByIdAsync(user.CharityId.Value);
                user.CharityName = charity?.Name;
            }
        }

        private Guid? CallerCharityId => Guid.TryParse(User.FindFirst("CharityId")?.Value, out var charityId) ? charityId : null;

        private bool CanManage(UserDetailDto? user) => user != null &&
            (!User.IsInRole("Charity") || (CallerCharityId.HasValue && user.CharityId == CallerCharityId));

        /// <summary>
        /// Get all users with filtering and pagination (UC-1.9: View All Users)
        /// </summary>
        [HttpGet]
        [AccessAuthorize(Roles = "Charity", Permissions = "users.view")]
        public async Task<ActionResult<UserListResponseDto>> GetUsers(
            [FromQuery] string? search = null,
            [FromQuery] string? role = null,
            [FromQuery] bool? isActive = null,
            [FromQuery] Guid? charityId = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20)
        {
            try
            {
                var filter = new UserFilterDto
                {
                    SearchText = search,
                    Role = role,
                    IsActive = isActive,
                    CharityId = charityId,
                    Page = page,
                    PageSize = pageSize
                };

                if (User.IsInRole("Charity"))
                {
                    if (!CallerCharityId.HasValue) return Forbid();
                    filter.CharityId = CallerCharityId.Value;
                }

                var result = await _userAppService.GetUsersFilteredAsync(filter);
                return Ok(result);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error occurred while retrieving users");
                return StatusCode(500, new { message = "An error occurred while retrieving users" });
            }
        }

        /// <summary>
        /// Get user by ID (UC-1.9: View All Users)
        /// </summary>
        [HttpGet("{id}")]
        [AccessAuthorize(Roles = "Charity", Permissions = "users.view")]
        public async Task<ActionResult<UserDetailDto>> GetUser(Guid id)
        {
            try
            {
                var user = await _userAppService.GetUserDetailAsync(id);
                if (!CanManage(user))
                {
                    return NotFound(new { message = "User not found" });
                }

                await EnrichUserWithCharityNameAsync(user);
                return Ok(user);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error occurred while retrieving user {UserId}", id);
                return StatusCode(500, new { message = "An error occurred while retrieving user" });
            }
        }

        /// <summary>
        /// Create new user (UC-1.2: Create User)
        /// </summary>
        [HttpPost]
        [AccessAuthorize(Roles = "Charity", Permissions = "users.create")]
        public async Task<ActionResult<UserDetailDto>> CreateUser([FromBody] CreateUserDto model)
        {
            try
            {
                if (User.IsInRole("Charity"))
                {
                    if (!CallerCharityId.HasValue) return Forbid();
                    model.CharityId = CallerCharityId;
                    model.CountryId = null;
                    model.Roles = new List<string> { "Charity" };
                }
                var result = await _userAppService.CreateUserAsync(model);

                if (!result.Success)
                {
                    return BadRequest(new { message = result.VerificationMSG });
                }

                var user = await _userAppService.GetUserDetailAsync(result.InsertedId);
                await EnrichUserWithCharityNameAsync(user);
                if (User.IsInRole("Admin") || User.IsInRole("SuperAdmin"))
                {
                    var recipientName = user.FullName ?? user.UserName;
                    var nameArgs = new object[] { recipientName };
                    await _notificationDispatcher.RecordAndSendByKeyToUsersAsync(
                        NotificationResourceKeys.WelcomeUserTitle,
                        NotificationResourceKeys.WelcomeUserMessage,
                        new[] { result.InsertedId },
                        nameArgs,
                        nameArgs);
                }
                return CreatedAtAction(nameof(GetUser), new { id = result.InsertedId }, user);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error occurred while creating user");
                return StatusCode(500, new { message = "An error occurred while creating user" });
            }
        }

        /// <summary>
        /// Update user (UC-1.3: Update User)
        /// </summary>
        [HttpPut("{id}")]
        [AccessAuthorize(Roles = "Charity", Permissions = "users.edit")]
        public async Task<ActionResult<UserDetailDto>> UpdateUser(Guid id, [FromBody] UpdateUserDto model)
        {
            try
            {
                var existing = await _userAppService.GetUserDetailAsync(id);
                if (!CanManage(existing)) return NotFound();
                if (User.IsInRole("Charity"))
                {
                    model.CharityId = CallerCharityId;
                    model.CountryId = null;
                    model.Roles = null;
                    model.IsActive = null;
                }
                var result = await _userAppService.UpdateUserDetailAsync(id, model);

                if (result == Guid.Empty)
                {
                    return BadRequest(new { message = "Failed to update user" });
                }

                var user = await _userAppService.GetUserDetailAsync(id);
                await EnrichUserWithCharityNameAsync(user);
                return Ok(user);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error occurred while updating user {UserId}", id);
                return StatusCode(500, new { message = "An error occurred while updating user" });
            }
        }

        /// <summary>
        /// Deactivate user (UC-1.4: Deactivate User)
        /// </summary>
        [HttpPatch("{id}/deactivate")]
        [AccessAuthorize(Roles = "Charity", Permissions = "users.activate")]
        public async Task<ActionResult> DeactivateUser(Guid id)
        {
            try
            {
                if (!CanManage(await _userAppService.GetUserDetailAsync(id))) return NotFound();
                var success = await _userAppService.SetUserActiveStatusAsync(id, false);
                if (!success)
                {
                    return BadRequest(new { message = "Failed to deactivate user" });
                }

                _logger.LogInformation("User {UserId} deactivated by {DeactivatedBy}", id, User.Identity?.Name);
                return Ok(new { message = "User deactivated successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error occurred while deactivating user {UserId}", id);
                return StatusCode(500, new { message = "An error occurred while deactivating user" });
            }
        }

        /// <summary>
        /// Activate user
        /// </summary>
        [HttpPatch("{id}/activate")]
        [AccessAuthorize(Roles = "Charity", Permissions = "users.activate")]
        public async Task<ActionResult> ActivateUser(Guid id)
        {
            try
            {
                if (!CanManage(await _userAppService.GetUserDetailAsync(id))) return NotFound();
                var success = await _userAppService.SetUserActiveStatusAsync(id, true);
                if (!success)
                {
                    return BadRequest(new { message = "Failed to activate user" });
                }

                _logger.LogInformation("User {UserId} activated by {ActivatedBy}", id, User.Identity?.Name);
                return Ok(new { message = "User activated successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error occurred while activating user {UserId}", id);
                return StatusCode(500, new { message = "An error occurred while activating user" });
            }
        }

        /// <summary>
        /// Reset user password (UC-1.5: Reset User Password)
        /// </summary>
        [HttpPost("{id}/reset-password")]
        [Authorize(Roles = "Admin,SuperAdmin")]
        public async Task<ActionResult> ResetUserPassword(Guid id, [FromBody] ResetPasswordDto model)
        {
            try
            {
                if (!CanManage(await _userAppService.GetUserDetailAsync(id))) return NotFound();
                var appliedPassword = await _userAppService.ResetUserPasswordAsync(id, model.NewPassword);
                if (appliedPassword == null)
                {
                    return BadRequest(new
                    {
                        message = "Password reset failed. The account may not exist, be locked, or the new password may not satisfy the password policy."
                    });
                }

                _logger.LogInformation("Password reset for user {UserId} by {ResetBy}", id, User.Identity?.Name);
                var changedBy = await _notificationDispatcher.GetActorDisplayNamesAsync(User.FindFirstValue(ClaimTypes.NameIdentifier));
                await _notificationDispatcher.RecordAndSendByKeyToUsersAsync(
                    NotificationResourceKeys.PasswordChangedTitle,
                    NotificationResourceKeys.PasswordChangedMessage,
                    new[] { id },
                    new object[] { changedBy.Ar },
                    new object[] { changedBy.En });

                // The applied password is returned exactly once: no e-mail delivery exists yet, so
                // the client must show it to the operator now (NotificationService.showGeneratedPassword).
                return Ok(new
                {
                    message = "Password reset successfully",
                    newPassword = appliedPassword
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error occurred while resetting password for user {UserId}", id);
                return StatusCode(500, new { message = "An error occurred while resetting password" });
            }
        }

        /// <summary>
        /// Assign user to role (UC-1.6: Assign User to Role)
        /// </summary>
        [HttpPost("{id}/roles")]
        [AccessAuthorize(Roles = "Charity", Permissions = "users.permissions")]
        public async Task<ActionResult> AssignUserToRole(Guid id, [FromBody] AssignRoleDto model)
        {
            try
            {
                if (!CanManage(await _userAppService.GetUserDetailAsync(id))) return NotFound();
                var requestedRoles = (model.RoleNames ?? new List<string>())
                    .Concat(string.IsNullOrWhiteSpace(model.RoleName) ? Array.Empty<string>() : new[] { model.RoleName })
                    .Where(name => !string.IsNullOrWhiteSpace(name))
                    .Select(name => name.Trim())
                    .Distinct(StringComparer.OrdinalIgnoreCase)
                    .ToList();

                if (User.IsInRole("Charity"))
                {
                    // A charity may manage custom roles for its own users but cannot grant
                    // head-office/finance roles or remove the Charity tenant role.
                    var protectedRoles = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
                        { "SuperAdmin", "Admin", "Accountant", "FinancialOfficer" };
                    if (protectedRoles.Any(requestedRoles.Contains)) return Forbid();
                    if (!requestedRoles.Contains("Charity", StringComparer.OrdinalIgnoreCase)) return Forbid();
                }

                var currentRoles = await _userAppService.GetUserRolesAsync(id);
                foreach (var roleName in requestedRoles.Except(currentRoles, StringComparer.OrdinalIgnoreCase))
                {
                    if (await _roleAppService.FindByRoleNameAsync(roleName) == null)
                        return BadRequest(new { message = $"Role '{roleName}' does not exist" });
                    if (!await _userAppService.AssignUserToRoleAsync(id, roleName))
                        return BadRequest(new { message = $"Failed to assign role '{roleName}'" });
                }

                foreach (var roleName in currentRoles.Except(requestedRoles, StringComparer.OrdinalIgnoreCase))
                {
                    if (User.IsInRole("Charity") && string.Equals(roleName, "Charity", StringComparison.OrdinalIgnoreCase))
                        return Forbid();
                    if (!await _userAppService.RemoveUserFromRoleAsync(id, roleName))
                        return BadRequest(new { message = $"Failed to remove role '{roleName}'" });
                }

                _logger.LogInformation("Roles assigned to user {UserId} by {AssignedBy}", id, User.Identity?.Name);

                return Ok(new { message = "User roles updated successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error occurred while assigning role to user {UserId}", id);
                return StatusCode(500, new { message = "An error occurred while assigning role" });
            }
        }

        /// <summary>
        /// Remove user from role
        /// </summary>
        [HttpDelete("{id}/roles/{roleName}")]
        [AccessAuthorize(Roles = "Charity", Permissions = "users.permissions")]
        public async Task<ActionResult> RemoveUserFromRole(Guid id, string roleName)
        {
            try
            {
                if (!CanManage(await _userAppService.GetUserDetailAsync(id))) return NotFound();
                if (User.IsInRole("Charity") &&
                    (string.Equals(roleName, "Charity", StringComparison.OrdinalIgnoreCase) ||
                     new[] { "SuperAdmin", "Admin", "Accountant", "FinancialOfficer" }.Contains(roleName, StringComparer.OrdinalIgnoreCase)))
                    return Forbid();
                var success = await _userAppService.RemoveUserFromRoleAsync(id, roleName);
                if (!success)
                {
                    return BadRequest(new { message = "Failed to remove role" });
                }

                _logger.LogInformation("User {UserId} removed from role {RoleName} by {RemovedBy}", id, roleName, User.Identity?.Name);

                return Ok(new { message = $"User successfully removed from role '{roleName}'" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error occurred while removing role from user {UserId}", id);
                return StatusCode(500, new { message = "An error occurred while removing role" });
            }
        }

        /// <summary>
        /// Delete user
        /// </summary>
        [HttpDelete("{id}")]
        [AccessAuthorize(Roles = "Charity", Permissions = "users.delete")]
        public async Task<ActionResult> DeleteUser(Guid id)
        {
            try
            {
                if (!CanManage(await _userAppService.GetUserDetailAsync(id))) return NotFound();
                var success = await _userAppService.DeleteAsync(id);
                if (!success)
                {
                    return BadRequest(new { message = "Failed to delete user" });
                }

                _logger.LogInformation("User {UserId} deleted by {DeletedBy}", id, User.Identity?.Name);

                return Ok(new { message = "User deleted successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error occurred while deleting user {UserId}", id);
                return StatusCode(500, new { message = "An error occurred while deleting user" });
            }
        }

        /// <summary>
        /// Export users to Excel (UC-1.9: View All Users - Export functionality)
        /// </summary>
        [HttpGet("export")]
        [AccessAuthorize(Roles = "Charity", Permissions = "users.view")]
        public async Task<IActionResult> ExportUsers(
            [FromQuery] string? search = null,
            [FromQuery] string? role = null,
            [FromQuery] bool? isActive = null)
        {
            try
            {
                var filter = new UserFilterDto
                {
                    SearchText = search,
                    Role = role,
                    IsActive = isActive,
                    CharityId = User.IsInRole("Charity") ? CallerCharityId : null,
                    Page = 1,
                    PageSize = 10000 // Export all matching records
                };

                var result = await _userAppService.GetUsersFilteredAsync(filter);

                // Generate CSV content
                var csv = new System.Text.StringBuilder();

                // Header row
                csv.AppendLine("Email,Full Name,Phone Number,Roles,Status,Created Date");

                // Data rows
                foreach (var user in result.Items)
                {
                    var roles = user.Roles != null ? string.Join("; ", user.Roles) : "";
                    var status = user.IsActive ? "Active" : "Inactive";
                    var createdDate = user.CreatedOn.ToString("yyyy-MM-dd HH:mm:ss");

                    csv.AppendLine($"{user.Email},{user.FullName},{user.PhoneNumber ?? ""},{roles},{status},{createdDate}");
                }

                var fileName = $"users_export_{DateTime.UtcNow:yyyyMMdd_HHmmss}.csv";
                var contentType = "text/csv";

                _logger.LogInformation("Users exported by {ExportedBy}. Total records: {Count}", User.Identity?.Name, result.Items.Count);

                return File(System.Text.Encoding.UTF8.GetBytes(csv.ToString()), contentType, fileName);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error occurred while exporting users");
                return StatusCode(500, new { message = "An error occurred while exporting users" });
            }
        }

        /// <summary>
        /// Get user activity log (UC-1.10: View User Activity)
        /// </summary>
        [HttpGet("{id}/activity")]
        [AccessAuthorize(Roles = "Charity", Permissions = "users.view")]
        public async Task<ActionResult> GetUserActivity(Guid id)
        {
            try
            {
                if (!CanManage(await _userAppService.GetUserDetailAsync(id))) return NotFound();
                // TODO: Implement actual audit log retrieval
                // For now, return a placeholder response
                var user = await _userAppService.GetUserDetailAsync(id);
                if (user == null)
                {
                    return NotFound(new { message = "User not found" });
                }

                // Placeholder activity data - replace with actual audit log implementation
                var activities = new[]
                {
                    new
                    {
                        Timestamp = DateTime.UtcNow.AddDays(-1),
                        Action = "Login",
                        Entity = "Authentication",
                        Details = "User logged in successfully",
                        IpAddress = "192.168.1.100"
                    },
                    new
                    {
                        Timestamp = DateTime.UtcNow.AddDays(-2),
                        Action = "Update",
                        Entity = "UserProfile",
                        Details = "User updated their profile",
                        IpAddress = "192.168.1.100"
                    }
                };

                return Ok(new { userId = id, activities });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error occurred while retrieving activity for user {UserId}", id);
                return StatusCode(500, new { message = "An error occurred while retrieving user activity" });
            }
        }

        /// <summary>
        /// Get user claims (UC-1.11: Manage User Claims)
        /// </summary>
        [HttpGet("{id}/claims")]
        [AccessAuthorize(Roles = "Charity", Permissions = "users.permissions")]
        public async Task<ActionResult> GetUserClaims(Guid id)
        {
            try
            {
                var user = await _userAppService.GetUserDetailAsync(id);
                if (!CanManage(user))
                {
                    return NotFound(new { message = "User not found" });
                }

                var claims = await _userAppService.GetUserClaimsAsync(id);
                return Ok(new { userId = id, claims = claims.Where(c => c.Type == "permission").Select(c => c.Value).ToList() });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error occurred while retrieving claims for user {UserId}", id);
                return StatusCode(500, new { message = "An error occurred while retrieving user claims" });
            }
        }

        /// <summary>
        /// Add claim to user (UC-1.11: Manage User Claims)
        /// </summary>
        [HttpPost("{id}/claims")]
        [AccessAuthorize(Roles = "Charity", Permissions = "users.permissions")]
        public async Task<ActionResult> AddUserClaim(Guid id, [FromBody] AddClaimDto model)
        {
            try
            {
                var user = await _userAppService.GetUserDetailAsync(id);
                if (!CanManage(user))
                {
                    return NotFound(new { message = "User not found" });
                }

                if (User.IsInRole("Charity") && string.Equals(User.FindFirstValue(ClaimTypes.NameIdentifier), id.ToString(), StringComparison.OrdinalIgnoreCase))
                    return Forbid();

                if (User.IsInRole("Charity") && !CallerCharityId.HasValue) return Forbid();
                var allowedPermissions = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
                    { "users.view", "users.create", "users.edit", "users.activate", "users.resetPassword", "users.permissions", "users.delete" };
                if (string.IsNullOrWhiteSpace(model.ClaimValue) || !allowedPermissions.Contains(model.ClaimValue.Trim()))
                    return BadRequest(new { message = "Permission is invalid" });
                var existingClaims = await _userAppService.GetUserClaimsAsync(id);
                var permissions = existingClaims.Where(c => c.Type == "permission").Select(c => c.Value).ToHashSet(StringComparer.OrdinalIgnoreCase);
                permissions.Add(model.ClaimValue.Trim());
                if (!await _userAppService.SetUserClaimsAsync(id, permissions.Select(p => new Claim("permission", p))))
                    return BadRequest(new { message = "Failed to update permissions" });
                _logger.LogInformation("Claim added to user {UserId} by {AddedBy}", id, User.Identity?.Name);

                return Ok(new { message = "Claim added successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error occurred while adding claim to user {UserId}", id);
                return StatusCode(500, new { message = "An error occurred while adding claim" });
            }
        }

        /// <summary>
        /// Remove claim from user (UC-1.11: Manage User Claims)
        /// </summary>
        [HttpDelete("{id}/claims/{claimType}")]
        [AccessAuthorize(Roles = "Charity", Permissions = "users.permissions")]
        public async Task<ActionResult> RemoveUserClaim(Guid id, string claimType)
        {
            try
            {
                var user = await _userAppService.GetUserDetailAsync(id);
                if (!CanManage(user))
                {
                    return NotFound(new { message = "User not found" });
                }

                if (User.IsInRole("Charity") && string.Equals(User.FindFirstValue(ClaimTypes.NameIdentifier), id.ToString(), StringComparison.OrdinalIgnoreCase))
                    return Forbid();

                var permissions = (await _userAppService.GetUserClaimsAsync(id))
                    .Where(c => c.Type == "permission" && !string.Equals(c.Value, claimType, StringComparison.OrdinalIgnoreCase))
                    .Select(c => new Claim("permission", c.Value));
                if (!await _userAppService.SetUserClaimsAsync(id, permissions))
                    return BadRequest(new { message = "Failed to update permissions" });
                _logger.LogInformation("Claim removed from user {UserId} by {RemovedBy}", id, User.Identity?.Name);

                return Ok(new { message = "Claim removed successfully" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error occurred while removing claim from user {UserId}", id);
                return StatusCode(500, new { message = "An error occurred while removing claim" });
            }
        }
    }

    // DTOs
    public class ResetPasswordDto
    {
        public string? NewPassword { get; set; }
        public bool SendEmail { get; set; }
    }

    public class AssignRoleDto
    {
        public string? RoleName { get; set; }
        public List<string>? RoleNames { get; set; }
    }

    public class AddClaimDto
    {
        public string ClaimType { get; set; }
        public string ClaimValue { get; set; }
    }
}
