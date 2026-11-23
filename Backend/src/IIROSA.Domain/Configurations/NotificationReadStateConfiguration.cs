using IIROSA.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace IIROSA.Domain.Configurations;

public class NotificationReadStateConfiguration : IEntityTypeConfiguration<NotificationReadState>
{
    public void Configure(EntityTypeBuilder<NotificationReadState> builder)
    {
        builder.ToTable(nameof(NotificationReadState), MappingDefaults.IIROSA_SCHEMA);
        builder.HasKey(x => x.Id);
        builder.HasIndex(x => new { x.NotificationId, x.UserId }).IsUnique();
        builder.HasIndex(x => new { x.UserId, x.ReadOn });
    }
}
