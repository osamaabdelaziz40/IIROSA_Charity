using Microsoft.Extensions.DependencyInjection;

namespace IIROSA.Localization;

public static class LocalizationServiceCollectionExtensions
{
    public static IServiceCollection AddIIROSALocalization(this IServiceCollection services)
    {
        services.AddSingleton<INotificationLocalizer, NotificationLocalizer>();
        return services;
    }
}
