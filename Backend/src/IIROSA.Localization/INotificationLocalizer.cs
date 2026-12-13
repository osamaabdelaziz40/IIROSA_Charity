namespace IIROSA.Localization;

/// <summary>
/// Resolves localized notification strings for both Arabic and English from resource files.
/// </summary>
public interface INotificationLocalizer
{
    string GetString(string key, string cultureName, params object[] args);
    (string Ar, string En) GetBilingual(string key, params object[] args);
    (string Ar, string En) GetBilingual(string key, object[]? arArgs, object[]? enArgs);
}
