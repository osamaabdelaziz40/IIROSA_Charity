using Framework.Identity.Data.Entities;
using IIROSA.Application.DTOs.Notifications;
using IIROSA.Application.Interfaces;
using IIROSA.Api.Hubs;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.SignalR;

namespace IIROSA.Api.Services;

/// <summary>Records notifications before delivering them to users through SignalR.</summary>
public sealed class NotificationDispatcher
{
    private readonly INotificationsLogService _notifications;
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly IHubContext<NotificationHub> _hub;
    private readonly ILogger<NotificationDispatcher> _logger;

    public NotificationDispatcher(
        INotificationsLogService notifications,
        UserManager<ApplicationUser> userManager,
        IHubContext<NotificationHub> hub,
        ILogger<NotificationDispatcher> logger)
    {
        _notifications = notifications;
        _userManager = userManager;
        _hub = hub;
        _logger = logger;
    }

    public async Task RecordAndSendToUsersAsync(string title, string message, IEnumerable<Guid> recipientUserIds)
    {
        var recipients = recipientUserIds.Distinct().ToList();
        if (recipients.Count == 0) return;

        try
        {
            var notification = await _notifications.CreateAsync(new CreateNotificationsLogDto
            {
                Title = title,
                Message = message,
                IsUser = true,
                RecipientUserIds = recipients
            });
            await SendAsync(notification);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Could not record notification '{Title}' for {RecipientCount} users", title, recipients.Count);
        }
    }

    public async Task RecordAndSendToRolesAsync(string title, string message, params string[] roleNames)
    {
        try
        {
            var recipients = new HashSet<Guid>();
            foreach (var roleName in roleNames.Distinct(StringComparer.OrdinalIgnoreCase))
            {
                var users = await _userManager.GetUsersInRoleAsync(roleName);
                foreach (var user in users.Where(user => user.IsActive)) recipients.Add(user.Id);
            }

            await RecordAndSendToUsersAsync(title, message, recipients);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Could not resolve role recipients for notification '{Title}'", title);
        }
    }

    public async Task<string> GetUserDisplayNameAsync(string? userId)
    {
        try
        {
            if (string.IsNullOrWhiteSpace(userId)) return "An administrator";
            var user = await _userManager.FindByIdAsync(userId);
            return user?.FullName ?? user?.UserName ?? "An administrator";
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Could not resolve display name for password-change actor {UserId}", userId);
            return "An administrator";
        }
    }

    public async Task SendAsync(NotificationsLogListDto notification)
    {
        if (notification.DeliveredToUserIds == null || notification.DeliveredToUserIds.Count == 0) return;

        try
        {
            await _hub.Clients.Users(notification.DeliveredToUserIds).SendAsync("ReceiveNotification", new
            {
                id = notification.Id,
                title = notification.Title,
                message = notification.Message,
                type = "info",
                timestamp = notification.LastSentOn ?? notification.CreatedOn
            });

            foreach (var recipientId in notification.DeliveredToUserIds.Distinct())
            {
                if (!Guid.TryParse(recipientId, out var userId)) continue;
                var user = await _userManager.FindByIdAsync(recipientId);
                var unreadCount = await _notifications.GetUnreadCountForUserAsync(userId, user?.CharityId);
                await _hub.Clients.User(recipientId).SendAsync("UnreadCountUpdated", unreadCount);
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Notification {NotificationId} was recorded but could not be pushed live", notification.Id);
        }
    }
}
