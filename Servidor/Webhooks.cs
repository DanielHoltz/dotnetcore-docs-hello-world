using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;

namespace EnfCalc.Servidor;

/// <summary>
/// Tradução dos avisos de venda (webhooks) em <see cref="EventoAcesso"/>. Funções puras, testáveis.
/// Confirme os nomes dos eventos e campos no painel de cada provedor ao configurar.
/// </summary>
public static class Webhooks
{
    static string? Str(JsonElement e, params string[] caminho)
    {
        foreach (var p in caminho)
        {
            if (e.ValueKind != JsonValueKind.Object || !e.TryGetProperty(p, out e)) return null;
        }
        return e.ValueKind switch { JsonValueKind.String => e.GetString(), JsonValueKind.Number => e.GetRawText(), _ => null };
    }
    static DateTime? DataMs(string? ms) => long.TryParse(ms, out var v) && v > 0 ? DateTimeOffset.FromUnixTimeMilliseconds(v).UtcDateTime : null;
    static DateTime? DataIso(string? s) => DateTime.TryParse(s, System.Globalization.CultureInfo.InvariantCulture, System.Globalization.DateTimeStyles.AdjustToUniversal | System.Globalization.DateTimeStyles.AssumeUniversal, out var d) ? d : null;

    public static bool IgualSeguro(string? a, string? b)
    {
        if (string.IsNullOrEmpty(a) || string.IsNullOrEmpty(b)) return false;
        return CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(a), Encoding.UTF8.GetBytes(b));
    }

    // ---------------- Hotmart (webhook 2.0) ----------------
    // Autenticação: cabeçalho X-HOTMART-HOTTOK (ou campo "hottok") igual ao Hottok da conta.
    public static EventoAcesso? Hotmart(JsonElement raiz, DateTime agoraUtc, int diasPadrao)
    {
        var evento = Str(raiz, "event") ?? "";
        var d = raiz.TryGetProperty("data", out var dd) ? dd : raiz;
        var email = Str(d, "buyer", "email") ?? "";
        var assinatura = Str(d, "subscription", "subscriber", "code");
        var referencia = assinatura ?? Str(d, "purchase", "transaction") ?? "";
        if (email.Length == 0 || referencia.Length == 0) return null;
        var proxima = DataMs(Str(d, "purchase", "date_next_charge"));
        DateTime? validade = assinatura is null ? null : (proxima ?? agoraUtc.AddDays(diasPadrao));
        return evento switch
        {
            "PURCHASE_APPROVED" or "PURCHASE_COMPLETE" => new EventoAcesso("hotmart", referencia, email, "ativa", validade, evento),
            "PURCHASE_DELAYED" => new EventoAcesso("hotmart", referencia, email, "atrasada", null, evento, ManterValidade: true),
            "SUBSCRIPTION_CANCELLATION" => new EventoAcesso("hotmart", referencia, email, "encerrando", null, evento, ManterValidade: true),
            "PURCHASE_CANCELED" or "PURCHASE_REFUNDED" or "PURCHASE_CHARGEBACK" or "PURCHASE_PROTEST" => new EventoAcesso("hotmart", referencia, email, "cancelada", null, evento),
            _ => null
        };
    }

    // ---------------- Kiwify ----------------
    // Autenticação: parâmetro ?signature= com HMAC-SHA1 (hex) do corpo, usando o token do webhook.
    public static bool KiwifyAssinaturaValida(string corpo, string? assinatura, string? token)
    {
        if (string.IsNullOrEmpty(assinatura) || string.IsNullOrEmpty(token)) return false;
        using var h = new HMACSHA1(Encoding.UTF8.GetBytes(token));
        var calc = Convert.ToHexString(h.ComputeHash(Encoding.UTF8.GetBytes(corpo))).ToLowerInvariant();
        return IgualSeguro(calc, assinatura.ToLowerInvariant());
    }
    public static EventoAcesso? Kiwify(JsonElement raiz, DateTime agoraUtc, int diasPadrao)
    {
        var tipo = Str(raiz, "webhook_event_type") ?? "";
        var status = Str(raiz, "order_status") ?? "";
        var email = Str(raiz, "Customer", "email") ?? "";
        var assinatura = Str(raiz, "Subscription", "id");
        var referencia = assinatura ?? Str(raiz, "order_id") ?? "";
        if (email.Length == 0 || referencia.Length == 0) return null;
        var proxima = DataIso(Str(raiz, "Subscription", "next_payment"));
        DateTime? validade = assinatura is null ? null : (proxima ?? agoraUtc.AddDays(diasPadrao));
        if (tipo is "order_approved" or "subscription_renewed" || (tipo.Length == 0 && status == "paid"))
            return new EventoAcesso("kiwify", referencia, email, "ativa", validade, tipo.Length > 0 ? tipo : status);
        if (tipo == "subscription_late") return new EventoAcesso("kiwify", referencia, email, "atrasada", null, tipo, ManterValidade: true);
        if (tipo == "subscription_canceled") return new EventoAcesso("kiwify", referencia, email, "encerrando", null, tipo, ManterValidade: true);
        if (tipo is "order_refunded" or "chargeback" || status is "refunded" or "chargedback")
            return new EventoAcesso("kiwify", referencia, email, "cancelada", null, tipo.Length > 0 ? tipo : status);
        return null;
    }

    // ---------------- Asaas ----------------
    // Autenticação: cabeçalho asaas-access-token igual ao token cadastrado no webhook do Asaas.
    // O pagamento traz o id do cliente (não o e-mail): o e-mail vem do usuário ligado a esse cliente.
    public static (string? cliente, EventoAcesso? evento) Asaas(JsonElement raiz, DateTime agoraUtc, int diasCiclo, Func<string, string?> emailDoCliente)
    {
        var tipo = Str(raiz, "event") ?? "";
        string? cliente = Str(raiz, "payment", "customer") ?? Str(raiz, "subscription", "customer");
        if (cliente is null) return (null, null);
        var email = emailDoCliente(cliente);
        if (email is null) return (cliente, null);
        var referencia = Str(raiz, "payment", "subscription") ?? Str(raiz, "subscription", "id") ?? Str(raiz, "payment", "id") ?? "";
        if (referencia.Length == 0) return (cliente, null);
        var venc = DataIso(Str(raiz, "payment", "dueDate"));
        var basePeriodo = venc is not null && venc > agoraUtc.AddDays(-diasCiclo) ? venc.Value : agoraUtc;
        EventoAcesso? ev = tipo switch
        {
            "PAYMENT_CONFIRMED" or "PAYMENT_RECEIVED" => new EventoAcesso("asaas", referencia, email, "ativa", basePeriodo.AddDays(diasCiclo), tipo, ManterValidade: true),
            "PAYMENT_OVERDUE" => new EventoAcesso("asaas", referencia, email, "atrasada", null, tipo, ManterValidade: true),
            "PAYMENT_REFUNDED" or "PAYMENT_CHARGEBACK_REQUESTED" => new EventoAcesso("asaas", referencia, email, "cancelada", null, tipo),
            "SUBSCRIPTION_DELETED" or "SUBSCRIPTION_INACTIVATED" => new EventoAcesso("asaas", referencia, email, "encerrando", null, tipo, ManterValidade: true),
            _ => null
        };
        return (cliente, ev);
    }

    /// <summary>Dados do pagamento para a comissão: id, valor base (líquido, se disponível e configurado) e se é confirmação ou estorno.</summary>
    public static (string tipo, string pagamentoId, decimal valorBase) AsaasPagamento(JsonElement raiz, bool usarLiquido)
    {
        var tipo = Str(raiz, "event") ?? "";
        var id = Str(raiz, "payment", "id") ?? "";
        static decimal? Dec(string? s) => decimal.TryParse(s, System.Globalization.NumberStyles.Number, System.Globalization.CultureInfo.InvariantCulture, out var v) ? v : null;
        var bruto = Dec(Str(raiz, "payment", "value")) ?? 0m;
        var liquido = Dec(Str(raiz, "payment", "netValue"));
        var categoria = tipo switch
        {
            "PAYMENT_CONFIRMED" or "PAYMENT_RECEIVED" => "pago",
            "PAYMENT_REFUNDED" or "PAYMENT_CHARGEBACK_REQUESTED" => "estorno",
            _ => ""
        };
        return (categoria, id, usarLiquido && liquido is > 0 ? liquido.Value : bruto);
    }

    // ---------------- Importação de clientes existentes (CSV) ----------------
    // Cabeçalho: email,nome,provedor,referencia,validoAte (AAAA-MM-DD; vazio = sem prazo)
    public static (List<EventoAcesso> eventos, List<string> erros) ImportarCsv(string csv)
    {
        var eventos = new List<EventoAcesso>(); var erros = new List<string>();
        var linhas = csv.Replace("\r", "").Split('\n', StringSplitOptions.RemoveEmptyEntries);
        for (int i = 0; i < linhas.Length; i++)
        {
            var c = linhas[i].Split(new[] { ',', ';' }).Select(x => x.Trim().Trim('"')).ToArray();
            if (i == 0 && c.Length > 0 && c[0].Equals("email", StringComparison.OrdinalIgnoreCase)) continue;
            if (c.Length < 1 || !c[0].Contains('@')) { erros.Add($"linha {i + 1}: e-mail inválido"); continue; }
            var provedor = c.Length > 2 && c[2].Length > 0 ? c[2].ToLowerInvariant() : "manual";
            if (provedor is not ("hotmart" or "kiwify" or "eduzz" or "asaas" or "manual")) { erros.Add($"linha {i + 1}: provedor desconhecido"); continue; }
            var referencia = c.Length > 3 && c[3].Length > 0 ? c[3] : "import:" + RegrasAcesso.NormalizarEmail(c[0]);
            DateTime? validade = null;
            if (c.Length > 4 && c[4].Length > 0)
            {
                if (!DateTime.TryParseExact(c[4], "yyyy-MM-dd", null, System.Globalization.DateTimeStyles.AssumeUniversal | System.Globalization.DateTimeStyles.AdjustToUniversal, out var d)) { erros.Add($"linha {i + 1}: data inválida (use AAAA-MM-DD)"); continue; }
                validade = d.AddDays(1).AddSeconds(-1);
            }
            eventos.Add(new EventoAcesso(provedor, referencia, c[0], "ativa", validade, "importacao"));
        }
        return (eventos, erros);
    }

    // ---------------- Endpoints ----------------
    public static void Mapear(WebApplication app)
    {
        var g = app.MapGroup("/api/webhooks");

        g.MapPost("/hotmart", async (HttpRequest req, IConfiguration cfg, ServicoAcesso acesso, ILoggerFactory lf) =>
        {
            var log = lf.CreateLogger("Webhook.Hotmart");
            var hottok = cfg["Hotmart:Hottok"];
            using var doc = await JsonDocument.ParseAsync(req.Body);
            var recebido = req.Headers["X-HOTMART-HOTTOK"].FirstOrDefault() ?? (doc.RootElement.TryGetProperty("hottok", out var h) ? h.GetString() : null);
            if (!IgualSeguro(recebido, hottok)) { log.LogWarning("Hotmart: hottok inválido"); return Results.Unauthorized(); }
            var ev = Hotmart(doc.RootElement, DateTime.UtcNow, cfg.GetValue("Assinatura:DiasPadrao", 31));
            if (ev is null) return Results.Ok(new { ignorado = true });
            await acesso.RegistrarAsync(ev);
            log.LogInformation("Hotmart {Evento} → {Status}", ev.Evento, ev.Status);
            return Results.Ok(new { ok = true });
        });

        g.MapPost("/kiwify", async (HttpRequest req, IConfiguration cfg, ServicoAcesso acesso, ILoggerFactory lf) =>
        {
            var log = lf.CreateLogger("Webhook.Kiwify");
            using var leitor = new StreamReader(req.Body);
            var corpo = await leitor.ReadToEndAsync();
            if (!KiwifyAssinaturaValida(corpo, req.Query["signature"].FirstOrDefault(), cfg["Kiwify:Token"])) { log.LogWarning("Kiwify: assinatura inválida"); return Results.Unauthorized(); }
            using var doc = JsonDocument.Parse(corpo);
            var ev = Kiwify(doc.RootElement, DateTime.UtcNow, cfg.GetValue("Assinatura:DiasPadrao", 31));
            if (ev is null) return Results.Ok(new { ignorado = true });
            await acesso.RegistrarAsync(ev);
            return Results.Ok(new { ok = true });
        });

        g.MapPost("/asaas", async (HttpRequest req, IConfiguration cfg, ServicoAcesso acesso, ServicoIndicacao ind, BancoEnfCalc db, ILoggerFactory lf) =>
        {
            var log = lf.CreateLogger("Webhook.Asaas");
            if (!IgualSeguro(req.Headers["asaas-access-token"].FirstOrDefault(), cfg["Asaas:WebhookToken"])) { log.LogWarning("Asaas: token inválido"); return Results.Unauthorized(); }
            using var doc = await JsonDocument.ParseAsync(req.Body);
            var clientes = await db.Users.Where(u => u.AsaasClienteId != null).Select(u => new { u.AsaasClienteId, u.Email }).ToListAsync();
            var (cliente, ev) = Asaas(doc.RootElement, DateTime.UtcNow, cfg.GetValue("Assinatura:DiasPadrao", 31),
                id => clientes.FirstOrDefault(c => c.AsaasClienteId == id)?.Email);
            if (ev is null) { if (cliente is not null) log.LogInformation("Asaas: evento sem efeito (cliente {Cliente})", cliente); return Results.Ok(new { ignorado = true }); }
            await acesso.RegistrarAsync(ev);
            // programa de indicação: comissão no pagamento confirmado; estorno no reembolso/chargeback
            var (cat, pagId, valor) = AsaasPagamento(doc.RootElement, !string.Equals(cfg["Indicacao:BaseComissao"], "bruto", StringComparison.OrdinalIgnoreCase));
            if (cat == "pago")
            {
                var u = await db.Users.FirstOrDefaultAsync(x => x.AsaasClienteId == cliente);
                if (u is not null) await ind.RegistrarPagamentoAsync(u, pagId, valor);
            }
            else if (cat == "estorno" && pagId.Length > 0) await ind.EstornarAsync(pagId);
            return Results.Ok(new { ok = true });
        });
    }
}
