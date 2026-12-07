namespace IIROSA.Api.Hubs;

/// <summary>Tracks active SignalR connections by authenticated user.</summary>
public sealed class UserPresenceTracker
{
    private readonly object _sync = new();
    private readonly Dictionary<string, HashSet<string>> _connections = new();

    public bool Connect(string userId, string connectionId)
    {
        lock (_sync)
        {
            if (!_connections.TryGetValue(userId, out var connections))
            {
                connections = new HashSet<string>();
                _connections[userId] = connections;
            }
            var wasOffline = connections.Count == 0;
            connections.Add(connectionId);
            return wasOffline;
        }
    }

    public bool Disconnect(string userId, string connectionId)
    {
        lock (_sync)
        {
            if (!_connections.TryGetValue(userId, out var connections)) return false;
            connections.Remove(connectionId);
            if (connections.Count > 0) return false;
            return _connections.Remove(userId);
        }
    }

    public IReadOnlyCollection<string> GetOnlineUserIds()
    {
        lock (_sync) return _connections.Keys.ToArray();
    }
}
