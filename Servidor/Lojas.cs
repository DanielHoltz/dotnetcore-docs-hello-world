using System.Net.Http.Headers;
using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace EnfCalc.Servidor;

/// <summary>
/// Assinaturas feitas dentro dos apps da Google Play e da App Store, via RevenueCat
/// (valida os recibos das duas lojas e avisa o servidor por webhook).
/// O app configura o RevenueCat com o id da conta do Plantonista (app_user_id = Usuario.Id).
/// </summary>
public static class RevenueCat
{
    static string? Str(JsonElement e, string p) => e.ValueKind == JsonValueKind.Object && e.TryGetProperty(p, out var v) ? v.ValueKind switch { JsonValueKind.String => v.GetString(), JsonValueKind.Number => v.GetRawText(), _ => null } : null;
    static DateTime? Ms(string? s) => long.TryParse(s, out var v) && v > 0 ? DateTimeOffset.FromUnixTimeMilliseconds(v).UtcDateTime : null;
    static DateTime? Iso(string? s) => DateTime.TryParse(s, System.Globalization.CultureInfo.InvariantCulture, System.Globalization.DateTimeStyles.AdjustToUniversal | System.Globalization.DateTimeStyles.AssumeUniversal, out var d) ? d : null;

    public static string Provedor(string? loja) => loja switch { "APP_STORE" or "app_store" or "MAC_APP_STORE" or "mac_app_store" => "appstore", "PLAY_STORE" or "play_store" => "googleplay", _ => "loja" };
    public static string Referencia(string usuarioId, string provedor) => "rc:" + usuarioId + ":" + provedor;

    /// <summary>Evento do webhook do RevenueCat → evento de acesso (ou nulo se não muda nada).</summary>
    public static EventoAcesso? Evento(JsonElement raiz, Func<string, string?> emailDoUsuario, string entitlement, bool aceitarSandbox)
    {
        var ev = raiz.TryGetProperty("event", out var e) ? e : raiz;
        var tipo = Str(ev, "type") ?? "";
        if (!aceitarSandbox && Str(ev, "environment") == "SANDBOX") return null;
        if (ev.TryGetProperty("entitlement_ids", out var ents) && ents.ValueKind == JsonValueKind.Array && ents.GetArrayLength() > 0
            && !ents.EnumerateArray().Any(x => x.GetString() == entitlement)) return null;
        var usuario = Str(ev, "app_user_id") ?? Str(ev, "original_app_user_id") ?? "";
        if (usuario.Length == 0 || usuario.StartsWith("$RCAnonymousID")) return null;
        var email = emailDoUsuario(usuario);
        if (email is null) return null;
        var prov = Provedor(Str(ev, "store"));
        var refe = Referencia(usuario, prov);
        var expira = Ms(Str(ev, "expiration_at_ms"));
        return tipo switch
        {
            "INITIAL_PURCHASE" or "RENEWAL" or "UNCANCELLATION" or "PRODUCT_CHANGE" or "NON_RENEWING_PURCHASE" or "SUBSCRIPTION_EXTENDED" or "TEMPORARY_ENTITLEMENT_GRANT"
                => new EventoAcesso(prov, refe, email, "ativa", expira, tipo),
            "BILLING_ISSUE" => new EventoAcesso(prov, refe, email, "atrasada", expira, tipo, ManterValidade: true),
            "CANCELLATION" when Str(ev, "cancel_reason") == "CUSTOMER_SUPPORT" => new EventoAcesso(prov, refe, email, "cancelada", null, "REFUND"),
            "CANCELLATION" or "SUBSCRIPTION_PAUSED" => new EventoAcesso(prov, refe, email, "encerrando", expira, tipo, ManterValidade: true),
            "EXPIRATION" => new EventoAcesso(prov, refe, email, "encerrando", expira, tipo),
            _ => null
        };
    }

    /// <summary>Resposta de GET /v1/subscribers/{id} → evento de acesso do entitlement (ou nulo se não houver).</summary>
    public static EventoAcesso? DoAssinante(JsonElement resp, string usuarioId, string email, string entitlement, bool aceitarSandbox)
    {
        if (!resp.TryGetProperty("subscriber", out var s)) return null;
        if (!s.TryGetProperty("entitlements", out var ents) || !ents.TryGetProperty(entitlement, out var ent)) return null;
        var produto = Str(ent, "product_identifier") ?? "";
        JsonElement sub = default;
        var temSub = s.TryGetProperty("subscriptions", out var subs) && subs.TryGetProperty(produto, out sub);
        if (!temSub && s.TryGetProperty("non_subscriptions", out var ns) && ns.TryGetProperty(produto, out var lista) && lista.GetArrayLength() > 0) { sub = lista[lista.GetArrayLength() - 1]; temSub = true; }
        if (temSub && !aceitarSandbox && sub.TryGetProperty("is_sandbox", out var sb) && sb.ValueKind == JsonValueKind.True) return null;
        var prov = Provedor(temSub ? Str(sub, "store") : null);
        var refe = Referencia(usuarioId, prov);
        var expira = Iso(Str(ent, "expires_date"));
        if (temSub && Iso(Str(sub, "refunded_at")) is not null) return new EventoAcesso(prov, refe, email, "cancelada", null, "sincronizacao");
        var carencia = temSub ? Iso(Str(sub, "grace_period_expires_date")) : null;
        if (temSub && Iso(Str(sub, "billing_issues_detected_at")) is not null)
            return new EventoAcesso(prov, refe, email, "atrasada", carencia is not null && carencia > expira ? carencia : expira, "sincronizacao");
        if (temSub && Iso(Str(sub, "unsubscribe_detected_at")) is not null) return new EventoAcesso(prov, refe, email, "encerrando", expira, "sincronizacao");
        return new EventoAcesso(prov, refe, email, "ativa", expira, "sincronizacao");
    }

    public static void Mapear(WebApplication app)
    {
        // webhook: no painel do RevenueCat, defina o cabeçalho Authorization igual a RevenueCat:WebhookAuth
        app.MapPost("/api/webhooks/revenuecat", async (HttpRequest req, IConfiguration cfg, ServicoAcesso acesso, BancoEnfCalc db, ILoggerFactory lf) =>
        {
            var log = lf.CreateLogger("Webhook.RevenueCat");
            if (!Webhooks.IgualSeguro(req.Headers.Authorization.FirstOrDefault(), cfg["RevenueCat:WebhookAuth"])) { log.LogWarning("RevenueCat: autorização inválida"); return Results.Unauthorized(); }
            using var doc = await JsonDocument.ParseAsync(req.Body);
            var ids = new Dictionary<string, string?>();
            string? EmailDe(string id) => ids.TryGetValue(id, out var e) ? e : null;
            var raiz = doc.RootElement.TryGetProperty("event", out var evEl) ? evEl : doc.RootElement;
            var uid = raiz.TryGetProperty("app_user_id", out var u) ? u.GetString() : null;
            if (uid is not null) ids[uid] = await db.Users.Where(x => x.Id == uid).Select(x => x.Email).FirstOrDefaultAsync();
            var ev = Evento(doc.RootElement, EmailDe, cfg["RevenueCat:Entitlement"] ?? "premium", cfg.GetValue("RevenueCat:AceitarSandbox", false));
            if (ev is null) return Results.Ok(new { ignorado = true });
            await acesso.RegistrarAsync(ev);
            log.LogInformation("RevenueCat {Evento} → {Status} ({Provedor})", ev.Evento, ev.Status, ev.Provedor);
            return Results.Ok(new { ok = true });
        });

        // depois de comprar ou restaurar no app: consulta o RevenueCat na hora (não espera o webhook)
        app.MapPost("/api/conta/loja/sincronizar", async (ClaimsPrincipal p, UserManager<Usuario> um, RevenueCatCliente rc, ServicoAcesso acesso, IConfiguration cfg) =>
        {
            var u = await um.GetUserAsync(p);
            if (u is null) return Results.Unauthorized();
            if (!rc.Configurado) return Results.Json(new { erros = new[] { "Sincronização com as lojas não configurada." } }, statusCode: 503);
            var resp = await rc.AssinanteAsync(u.Id);
            if (resp is null) return Results.Json(new { erros = new[] { "Não foi possível consultar a loja agora." } }, statusCode: 502);
            var ev = DoAssinante(resp.Value, u.Id, u.Email!, cfg["RevenueCat:Entitlement"] ?? "premium", cfg.GetValue("RevenueCat:AceitarSandbox", false));
            if (ev is not null) await acesso.RegistrarAsync(ev);
            var plano = await acesso.PlanoAsync(u.Email!);
            return Results.Ok(new { plano = plano.Nivel, validoAte = plano.ValidoAte, provedor = plano.Provedor });
        }).RequireRateLimiting("conta");
    }
}

/// <summary>API REST do RevenueCat (chave secreta só no servidor: RevenueCat:ApiKeySecreta).</summary>
public class RevenueCatCliente
{
    private readonly HttpClient _http; private readonly IConfiguration _cfg; private readonly ILogger<RevenueCatCliente> _log;
    public RevenueCatCliente(HttpClient http, IConfiguration cfg, ILogger<RevenueCatCliente> log)
    {
        _http = http; _cfg = cfg; _log = log;
        _http.BaseAddress = new Uri(cfg["RevenueCat:Url"] ?? "https://api.revenuecat.com/v1/");
        if (!string.IsNullOrEmpty(cfg["RevenueCat:ApiKeySecreta"])) _http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", cfg["RevenueCat:ApiKeySecreta"]);
    }
    public bool Configurado => !string.IsNullOrEmpty(_cfg["RevenueCat:ApiKeySecreta"]);
    public async Task<JsonElement?> AssinanteAsync(string usuarioId)
    {
        try
        {
            var r = await _http.GetAsync("subscribers/" + Uri.EscapeDataString(usuarioId));
            if (!r.IsSuccessStatusCode) { _log.LogWarning("RevenueCat respondeu {Status}", (int)r.StatusCode); return null; }
            using var doc = JsonDocument.Parse(await r.Content.ReadAsStringAsync());
            return doc.RootElement.Clone();
        }
        catch (Exception e) { _log.LogError(e, "Falha ao consultar o RevenueCat"); return null; }
    }
}
