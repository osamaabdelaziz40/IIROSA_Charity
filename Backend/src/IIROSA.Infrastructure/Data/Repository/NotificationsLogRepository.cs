using IIROSA.Domain.Contracts.Persistence;
using IIROSA.Domain.Entities;
using IIROSA.Domain.Interfaces;
using IIROSA.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using System.Linq.Expressions;

namespace IIROSA.Infrastructure.Data.Repository;

/// <summary>
/// NotificationsLog Repository Implementation (UC-NTF notifications epic).
/// NotificationsLog has no navigation properties to include — the paged read is
/// a flat table scan with filter/order, shared by the admin register and the
/// recipient's my-notifications list.
/// </summary>
public class NotificationsLogRepository : Repository<NotificationsLog>, INotificationsLogRepository
{
    private readonly DbSet<NotificationsLog> _dbSet;
    private readonly ApplicationDbContext _context;

    public NotificationsLogRepository(ApplicationDbContext context) : base(context)
    {
        _context = context;
        _dbSet = context.Set<NotificationsLog>();
    }

    public async Task<List<Guid>> GetReadNotificationIdsAsync(Guid userId, IEnumerable<Guid> notificationIds)
    {
        var ids = notificationIds.Distinct().ToList();
        if (ids.Count == 0) return new List<Guid>();
        return await _context.Set<NotificationReadState>().AsNoTracking()
            .Where(x => x.UserId == userId && ids.Contains(x.NotificationId))
            .Select(x => x.NotificationId).ToListAsync();
    }

    public async Task<int> GetUnreadCountAsync(Guid userId, Guid? charityId)
    {
        var userToken = $",{userId},";
        var charityToken = charityId.HasValue ? $",{charityId.Value}," : string.Empty;
        var hasCharity = charityId.HasValue;
        return await _dbSet.AsNoTracking()
            .Where(n => !n.IsDeleted && ((n.IsUser && ("," + n.RecipientUserIds + ",").Contains(userToken))
                || (n.IsCharity && hasCharity && ("," + n.RecipientCharityIds + ",").Contains(charityToken))))
            .CountAsync(n => !_context.Set<NotificationReadState>().Any(r => r.UserId == userId && r.NotificationId == n.Id));
    }

    public async Task MarkNotificationsReadAsync(Guid userId, IEnumerable<Guid> notificationIds)
    {
        var ids = notificationIds.Distinct().ToList();
        if (ids.Count == 0) return;
        var existing = await _context.Set<NotificationReadState>()
            .Where(x => x.UserId == userId && ids.Contains(x.NotificationId))
            .Select(x => x.NotificationId).ToListAsync();
        var existingSet = existing.ToHashSet();
        foreach (var id in ids.Where(id => !existingSet.Contains(id)))
            _context.Set<NotificationReadState>().Add(new NotificationReadState
            {
                UserId = userId, NotificationId = id, ReadOn = DateTime.UtcNow
            });
    }

    public async Task MarkAllNotificationsReadAsync(Guid userId, Guid? charityId)
    {
        var userToken = $",{userId},";
        var charityToken = charityId.HasValue ? $",{charityId.Value}," : string.Empty;
        var hasCharity = charityId.HasValue;
        var notificationIds = await _dbSet.AsNoTracking()
            .Where(n => !n.IsDeleted && ((n.IsUser && ("," + n.RecipientUserIds + ",").Contains(userToken))
                || (n.IsCharity && hasCharity && ("," + n.RecipientCharityIds + ",").Contains(charityToken))))
            .Select(n => n.Id).ToListAsync();
        await MarkNotificationsReadAsync(userId, notificationIds);
    }

    /// <summary>Paged read with an optional filter and ordering; newest first by default.</summary>
    public async Task<(IEnumerable<NotificationsLog> Items, int TotalCount)> GetPagedAsync(
        Expression<Func<NotificationsLog, bool>>? filter = null,
        Func<IQueryable<NotificationsLog>, IOrderedQueryable<NotificationsLog>>? orderBy = null,
        int pageNumber = 1,
        int pageSize = 20)
    {
        var query = _dbSet.AsQueryable();

        if (filter != null)
        {
            query = query.Where(filter);
        }

        var totalCount = await query.CountAsync();

        query = orderBy != null
            ? orderBy(query)
            : query.OrderByDescending(n => n.CreatedOn);

        var items = await query
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync();

        return (items, totalCount);
    }
}
