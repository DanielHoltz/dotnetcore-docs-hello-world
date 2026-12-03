namespace EnfCalc.Servidor;

/// <summary>Escolhe o banco a partir da configuração. SQLite por padrão; PostgreSQL quando pedido ou quando a conexão é do Postgres.</summary>
public static class ConfigBanco
{
    public static (string Conexao, bool Postgres) Resolver(string? conexao, string? provedor)
    {
        conexao = (conexao ?? "").Trim();
        if (conexao.Length == 0) return ("Data Source=enfcalc.db", false);
        if (conexao.StartsWith("postgres://", StringComparison.OrdinalIgnoreCase) || conexao.StartsWith("postgresql://", StringComparison.OrdinalIgnoreCase))
            return (DeUrl(conexao), true);
        var pg = string.Equals(provedor, "postgres", StringComparison.OrdinalIgnoreCase)
            || conexao.Contains("Host=", StringComparison.OrdinalIgnoreCase);
        return (conexao, pg);
    }

    /// <summary>postgres://usuario:senha@host:porta/banco?sslmode=require → formato do Npgsql.</summary>
    public static string DeUrl(string url)
    {
        var u = new Uri(url);
        var info = u.UserInfo.Split(':', 2);
        var partes = new List<string>
        {
            "Host=" + u.Host,
            "Port=" + (u.Port > 0 ? u.Port : 5432),
            "Database=" + Uri.UnescapeDataString(u.AbsolutePath.TrimStart('/')),
            "Username=" + Uri.UnescapeDataString(info[0]),
        };
        if (info.Length > 1) partes.Add("Password=" + Uri.UnescapeDataString(info[1]));
        var ssl = false;
        foreach (var kv in u.Query.TrimStart('?').Split('&', StringSplitOptions.RemoveEmptyEntries))
        {
            var p = kv.Split('=', 2);
            if (p.Length == 2 && p[0].Equals("sslmode", StringComparison.OrdinalIgnoreCase)) { partes.Add("SSL Mode=" + Uri.UnescapeDataString(p[1])); ssl = true; }
        }
        // Conexões externas das hospedagens exigem TLS; a interna (host sem ponto) normalmente não.
        if (!ssl && u.Host.Contains('.')) partes.Add("SSL Mode=Require");
        return string.Join(";", partes);
    }
}
