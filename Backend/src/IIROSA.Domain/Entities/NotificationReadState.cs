using IIROSA.Domain.Entities.Base;

namespace IIROSA.Domain.Entities;

/// <summary>Read state for one notification and one recipient.</summary>
public class NotificationReadState : FullAuditedEntity
{
    public Guid NotificationId { get; set; }
    public Guid UserId { get; set; }
    public DateTime ReadOn { get; set; }
}
