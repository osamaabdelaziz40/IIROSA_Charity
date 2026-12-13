using Framework.Identity.Data.Entities;
using IIROSA.Application.DTOs.Notifications;
using IIROSA.Application.Interfaces;
using IIROSA.Api.Hubs;
using IIROSA.Localization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.SignalR;

namespace IIROSA.Api.Services;

/// <summary>Records notifications before delivering them to users through SignalR.</summary>
public sealed class NotificationDispatcher
{
    private readonly INotificationsLogService _notifications;
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly IHubContext<NotificationHub> _hub;
    private readonly INotificationLocalizer _localizer;
    private readonly ILogger<NotificationDispatcher> _logger;

    public NotificationDispatcher(
        INotificationsLogService notifications,
        UserManager<ApplicationUser> userManager,
        IHubContext<NotificationHub> hub,
        INotificationLocalizer localizer,
        ILogger<NotificationDispatcher> logger)
    {
        _notifications = notifications;
        _userManager = userManager;
        _hub = hub;
        _localizer = localizer;
        _logger = logger;
    }

    public async Task RecordAndSendByKeyToUsersAsync(
        string titleKey,
        string messageKey,
        IEnumerable<Guid> recipientUserIds,
        object[]? arArgs = null,
        object[]? enArgs = null)
    {
        var title = _localizer.GetBilingual(titleKey);
        var message = _localizer.GetBilingual(messageKey, arArgs, enArgs);
        await RecordAndSendToUsersAsync(title.Ar, title.En, message.Ar, message.En, recipientUserIds);
    }

    public async Task RecordAndSendByKeyToRolesAsync(
        string titleKey,
        string messageKey,
        string[] roleNames,
        object[]? arArgs = null,
        object[]? enArgs = null)
    {
        var title = _localizer.GetBilingual(titleKey);
        var message = _localizer.GetBilingual(messageKey, arArgs, enArgs);
        await RecordAndSendToRolesAsync(title.Ar, title.En, message.Ar, message.En, roleNames);
    }

    public async Task RecordAndSendToUsersAsync(
        string titleAr,
        string titleEn,
        string messageAr,
        string messageEn,
        IEnumerable<Guid> recipientUserIds)
    {
        var recipients = recipientUserIds.Distinct().ToList();
        if (recipients.Count == 0) return;

        try
        {
            var notification = await _notifications.CreateAsync(new CreateNotificationsLogDto
            {
                TitleAr = titleAr,
                TitleEn = titleEn,
                MessageAr = messageAr,
                MessageEn = messageEn,
                IsUser = true,
                RecipientUserIds = recipients
            });
            await SendAsync(notification);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Could not record notification '{Title}' for {RecipientCount} users", titleEn, recipients.Count);
        }
    }

    public async Task RecordAndSendToRolesAsync(
        string titleAr,
        string titleEn,
        string messageAr,
        string messageEn,
        params string[] roleNames)
    {
        try
        {
            var recipients = new HashSet<Guid>();
            foreach (var roleName in roleNames.Distinct(StringComparer.OrdinalIgnoreCase))
            {
                var users = await _userManager.GetUsersInRoleAsync(roleName);
                foreach (var user in users.Where(user => user.IsActive)) recipients.Add(user.Id);
            }

            await RecordAndSendToUsersAsync(titleAr, titleEn, messageAr, messageEn, recipients);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Could not resolve role recipients for notification '{Title}'", titleEn);
        }
    }

    public async Task<(string Ar, string En)> GetActorDisplayNamesAsync(string? userId)
    {
        var fallback = _localizer.GetBilingual(NotificationResourceKeys.AdministratorDisplayName);
        try
        {
            if (string.IsNullOrWhiteSpace(userId)) return fallback;
            var user = await _userManager.FindByIdAsync(userId);
            var name = user?.FullName ?? user?.UserName;
            return string.IsNullOrWhiteSpace(name) ? fallback : (name, name);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Could not resolve display name for password-change actor {UserId}", userId);
            return fallback;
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
                titleAr = notification.TitleAr,
                titleEn = notification.TitleEn,
                messageAr = notification.MessageAr,
                messageEn = notification.MessageEn,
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
