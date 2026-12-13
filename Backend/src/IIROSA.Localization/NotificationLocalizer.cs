using System.Globalization;
using System.Resources;

namespace IIROSA.Localization;

/// <summary>
/// ResourceManager-backed implementation of <see cref="INotificationLocalizer"/> reading from
/// <c>Resources/NotificationResources.*.resx</c>.
/// </summary>
public sealed class NotificationLocalizer : INotificationLocalizer
{
    private static readonly CultureInfo ArabicCulture = CultureInfo.GetCultureInfo("ar");
    private static readonly CultureInfo EnglishCulture = CultureInfo.GetCultureInfo("en");
    private static readonly ResourceManager ResourceManager = new(
        "IIROSA.Localization.Resources.NotificationResources",
        typeof(NotificationLocalizer).Assembly);

    public string GetString(string key, string cultureName, params object[] args)
    {
        var culture = string.IsNullOrWhiteSpace(cultureName)
            ? EnglishCulture
            : CultureInfo.GetCultureInfo(cultureName);

        var template = ResourceManager.GetString(key, culture) ?? key;
        if (args == null || args.Length == 0)
        {
            return template;
        }

        return string.Format(culture, template, args);
    }

    public (string Ar, string En) GetBilingual(string key, params object[] args)
        => GetBilingual(key, args, args);

    public (string Ar, string En) GetBilingual(string key, object[]? arArgs, object[]? enArgs)
    {
        var ar = GetString(key, ArabicCulture.Name, arArgs ?? Array.Empty<object>());
        var en = GetString(key, EnglishCulture.Name, enArgs ?? Array.Empty<object>());
        return (ar, en);
    }
}
