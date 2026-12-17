using IIROSA.Application.DTOs.AuditLog;
using IIROSA.Application.Interfaces;
using Framework.Identity.Data.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using System;
using System.Security.Claims;
using System.Threading.Tasks;

namespace IIROSA.Api.Controllers
{
    /// <summary>
    /// Controller for audit log management
    /// Provides endpoints for viewing, searching, and exporting audit logs
    /// All endpoints require Admin or Super Admin roles
    /// </summary>
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class AuditLogsController : ControllerBase
    {
        private readonly IAuditService _auditService;
        private readonly IHttpContextAccessor _httpContextAccessor;
        private readonly IUserAppServiceExtended _userAppService;

        public AuditLogsController(
            IAuditService auditService,
            IHttpContextAccessor httpContextAccessor,
            IUserAppServiceExtended userAppService)
        {
            _auditService = auditService;
            _httpContextAccessor = httpContextAccessor;
            _userAppService = userAppService;
        }

        private string CurrentUserName => User?.Identity?.Name ?? "Unknown";
        private string CurrentIpAddress => _httpContextAccessor?.HttpContext?.Connection?.RemoteIpAddress?.ToString();
        private string CurrentUserAgent => _httpContextAccessor?.HttpContext?.Request?.Headers["User-Agent"].ToString();

        #region UC-17.7: View Audit Logs

        /// <summary>
        /// Get filtered audit logs with pagination
        /// UC-17.7: View Audit Logs
        /// </summary>
        /// <param name="filter">Filter criteria</param>
        /// <returns>Paged list of audit logs</returns>
        [HttpGet]
        [IIROSA.Api.Authorization.AccessAuthorize(Roles = "SuperAdmin,Admin")]
        [ProducesResponseType(typeof(PagedAuditLogResponseDto<AuditLogListDto>), StatusCodes.Status200OK)]
        public async Task<ActionResult<PagedAuditLogResponseDto<AuditLogListDto>>> GetFilteredAuditLogs([FromQuery] AuditLogFilterDto filter)
        {
            var result = await _auditService.GetFilteredAsync(filter);
            return Ok(result);
        }

        /// <summary>
        /// Get audit log details by ID
        /// </summary>
        /// <param name="id">Audit log ID</param>
        /// <returns>Audit log details</returns>
        [HttpGet("{id:guid}")]
        [IIROSA.Api.Authorization.AccessAuthorize(Roles = "SuperAdmin,Admin")]
        [ProducesResponseType(typeof(AuditLogDetailDto), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<ActionResult<AuditLogDetailDto>> GetById(Guid id)
        {
            var result = await _auditService.GetByIdAsync(id);
            if (result == null)
                return NotFound();

            return Ok(result);
        }

        #endregion

        #region UC-17.8: View Entity Change History

        /// <summary>
        /// Get complete change history for a specific entity
        /// UC-17.8: View Entity Change History
        /// </summary>
        /// <param name="entityId">Entity ID</param>
        /// <param name="entityType">Entity type (e.g., "Family", "Orphan")</param>
        /// <returns>Entity change history</returns>
        [HttpGet("history/{entityId}/{entityType}")]
        [IIROSA.Api.Authorization.AccessAuthorize(Roles = "SuperAdmin,Admin")]
        [ProducesResponseType(typeof(EntityHistoryDto), StatusCodes.Status200OK)]
        public async Task<ActionResult<EntityHistoryDto>> GetEntityHistory(Guid entityId, string entityType)
        {
            var result = await _auditService.GetEntityHistoryAsync(entityId, entityType);
            return Ok(result);
        }

        #endregion

        #region UC-17.9: View User Activity Log

        /// <summary>
        /// Get the signed-in user's own audit trail, newest first, paged, with full change details.
        /// Scoped strictly to the caller's own identity claim so any authenticated user can inspect
        /// their own activity from their profile page without admin roles.
        /// </summary>
        [HttpGet("me")]
        [ProducesResponseType(typeof(PagedAuditLogResponseDto<AuditLogDetailDto>), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<ActionResult<PagedAuditLogResponseDto<AuditLogDetailDto>>> GetMyAuditLogs(
            [FromQuery] int pageNumber = 1,
            [FromQuery] int pageSize = 10)
        {
            var idValue = User.FindFirstValue(ClaimTypes.NameIdentifier)
                ?? User.FindFirstValue("sub")
                ?? User.FindFirstValue("userId");
            if (!Guid.TryParse(idValue, out var userId))
                return Unauthorized();

            var user = await _userAppService.GetUserDetailAsync(userId);
            if (user == null)
                return NotFound(new { message = "User not found" });

            var filter = new AuditLogFilterDto
            {
                UserId = userId,
                UserName = user.UserName,
                PageNumber = Math.Max(1, pageNumber),
                PageSize = Math.Clamp(pageSize, 1, 100),
                SortBy = "Timestamp",
                SortDirection = "desc"
            };

            var result = await _auditService.GetFilteredDetailedAsync(filter);
            return Ok(result);
        }

        /// <summary>
        /// Get the audit trail of one user, newest first, paged, with full change
        /// details per entry (parsed field changes, additional context, user agent).
        /// Matches rows by user id OR user name so entries logged before the
        /// interceptor stamped UserId are still returned.
        /// </summary>
        /// <param name="userId">User ID</param>
        /// <param name="pageNumber">Page number (1-based)</param>
        /// <param name="pageSize">Page size (1-100)</param>
        /// <returns>Paged list of the user's audit log entries with change details</returns>
        [HttpGet("user/{userId}")]
        [IIROSA.Api.Authorization.AccessAuthorize(Roles = "SuperAdmin,Admin")]
        [ProducesResponseType(typeof(PagedAuditLogResponseDto<AuditLogDetailDto>), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<ActionResult<PagedAuditLogResponseDto<AuditLogDetailDto>>> GetUserAuditLogs(
            Guid userId,
            [FromQuery] int pageNumber = 1,
            [FromQuery] int pageSize = 20)
        {
            var user = await _userAppService.GetUserDetailAsync(userId);
            if (user == null)
                return NotFound(new { message = "User not found" });

            var filter = new AuditLogFilterDto
            {
                UserId = userId,
                UserName = user.UserName,
                PageNumber = Math.Max(1, pageNumber),
                PageSize = Math.Clamp(pageSize, 1, 100),
                SortBy = "Timestamp",
                SortDirection = "desc"
            };

            var result = await _auditService.GetFilteredDetailedAsync(filter);
            return Ok(result);
        }

        /// <summary>
        /// Get activity log for a specific user with summary statistics
        /// UC-17.9: View User Activity Log
        /// </summary>
        /// <param name="filter">User activity filter criteria</param>
        /// <returns>User activity log with summary</returns>
        [HttpGet("activity/user")]
        [IIROSA.Api.Authorization.AccessAuthorize(Roles = "SuperAdmin")]
        [ProducesResponseType(typeof(UserActivityLogDto), StatusCodes.Status200OK)]
        public async Task<ActionResult<UserActivityLogDto>> GetUserActivity([FromQuery] UserActivityFilterDto filter)
        {
            if (string.IsNullOrEmpty(filter.UserName) && filter.UserId != Guid.Empty)
            {
                // Resolve the user name so the repository's OR-match finds name-only rows too.
                var user = await _userAppService.GetUserDetailAsync(filter.UserId);
                filter.UserName = user?.UserName;
            }

            var result = await _auditService.GetUserActivityAsync(filter);
            return Ok(result);
        }

        /// <summary>
        /// Get activity summary for a specific user
        /// </summary>
        /// <param name="userId">User ID</param>
        /// <param name="dateFrom">Optional start date</param>
        /// <param name="dateTo">Optional end date</param>
        /// <returns>User activity summary</returns>
        [HttpGet("activity/summary/{userId}")]
        [IIROSA.Api.Authorization.AccessAuthorize(Roles = "SuperAdmin")]
        [ProducesResponseType(typeof(UserActivitySummaryDto), StatusCodes.Status200OK)]
        public async Task<ActionResult<UserActivitySummaryDto>> GetUserActivitySummary(
            Guid userId,
            [FromQuery] DateTime? dateFrom = null,
            [FromQuery] DateTime? dateTo = null)
        {
            var filter = new UserActivityFilterDto
            {
                UserId = userId,
                UserName = (await _userAppService.GetUserDetailAsync(userId))?.UserName,
                DateFrom = dateFrom,
                DateTo = dateTo
            };

            var result = await _auditService.GetUserActivityAsync(filter);
            return Ok(result.Summary);
        }

        #endregion

        #region UC-17.10: Export Audit Logs

        /// <summary>
        /// Export audit logs to Excel, CSV, or JSON
        /// UC-17.10: Export Audit Logs
        /// </summary>
        /// <param name="request">Export request parameters</param>
        /// <returns>Exported file</returns>
        [HttpPost("export")]
        [IIROSA.Api.Authorization.AccessAuthorize(Roles = "SuperAdmin")]
        [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
        public async Task<IActionResult> ExportAuditLogs([FromBody] AuditLogExportRequestDto request)
        {
            var result = await _auditService.ExportAsync(
                request,
                CurrentUserName,
                CurrentIpAddress,
                CurrentUserAgent);

            return File(
                result.FileContents,
                result.ContentType,
                result.FileName);
        }

        #endregion

        #region UC-17.11: Search Audit Logs

        /// <summary>
        /// Search audit logs by keyword across field values, usernames, and entity types
        /// UC-17.11: Search Audit Logs
        /// </summary>
        /// <param name="search">Search criteria</param>
        /// <returns>Matching audit logs</returns>
        [HttpPost("search")]
        [IIROSA.Api.Authorization.AccessAuthorize(Roles = "SuperAdmin,Admin")]
        [ProducesResponseType(typeof(PagedAuditLogResponseDto<AuditLogListDto>), StatusCodes.Status200OK)]
        public async Task<ActionResult<PagedAuditLogResponseDto<AuditLogListDto>>> SearchAuditLogs([FromBody] AuditLogSearchDto search)
        {
            var result = await _auditService.SearchAsync(search);
            return Ok(result);
        }

        #endregion

        #region UC-17.12: Compare Record Versions

        /// <summary>
        /// Compare two versions of a record to see differences
        /// UC-17.12: Compare Record Versions
        /// </summary>
        /// <param name="request">Comparison request with before and after audit log IDs</param>
        /// <returns>Side-by-side comparison</returns>
        [HttpPost("compare")]
        [IIROSA.Api.Authorization.AccessAuthorize(Roles = "SuperAdmin,Admin")]
        [ProducesResponseType(typeof(RecordVersionComparisonDto), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        public async Task<ActionResult<RecordVersionComparisonDto>> CompareVersions([FromBody] CompareVersionsRequestDto request)
        {
            var result = await _auditService.CompareVersionsAsync(request.BeforeAuditLogId, request.AfterAuditLogId);
            return Ok(result);
        }

        /// <summary>
        /// Preview what a restore operation would change
        /// </summary>
        /// <param name="auditLogId">Audit log ID to preview restore from</param>
        /// <returns>Restore preview</returns>
        [HttpGet("restore/preview/{auditLogId}")]
        [IIROSA.Api.Authorization.AccessAuthorize(Roles = "SuperAdmin")]
        [ProducesResponseType(typeof(RestorePreviewDto), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<ActionResult<RestorePreviewDto>> PreviewRestore(Guid auditLogId)
        {
            var result = await _auditService.PreviewRestoreAsync(auditLogId);
            return Ok(result);
        }

        #endregion

        #region UC-17.13: Restore Record Version

        /// <summary>
        /// Restore an entity to a previous version from audit log
        /// UC-17.13: Restore Record Version
        /// </summary>
        /// <param name="request">Restore request with audit log ID and optional reason</param>
        /// <returns>Restore result</returns>
        [HttpPost("restore")]
        [IIROSA.Api.Authorization.AccessAuthorize(Roles = "SuperAdmin")]
        [ProducesResponseType(typeof(RestoreResultDto), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        public async Task<ActionResult<RestoreResultDto>> RestoreVersion([FromBody] RestoreVersionRequestDto request)
        {
            var result = await _auditService.RestoreVersionAsync(
                request.AuditLogId,
                CurrentUserName,
                CurrentIpAddress,
                CurrentUserAgent,
                request.Reason);

            if (!result.Success)
                return BadRequest(result);

            return Ok(result);
        }

        #endregion

        #region Helper DTOs for Controller

        /// <summary>
        /// Request DTO for comparing two versions
        /// </summary>
        public class CompareVersionsRequestDto
        {
            public Guid BeforeAuditLogId { get; set; }
            public Guid AfterAuditLogId { get; set; }
        }

        #endregion
    }
}
