using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EnfCalc.Servidor;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

public class RevenueCatTests
{
    static JsonElement J(string s) => JsonDocument.Parse(s).RootElement;
    static string? Email(string id) => id == "u1" ? "ana@x.com" : null;
    const long Exp = 1798761600000; // 2027-01-01

    [Fact]
    public void Webhook_compra_renovacao_cancelamento_e_reembolso()
    {
        var compra = RevenueCat.Evento(J($"{{\"event\":{{\"type\":\"INITIAL_PURCHASE\",\"app_user_id\":\"u1\",\"store\":\"PLAY_STORE\",\"environment\":\"PRODUCTION\",\"expiration_at_ms\":{Exp},\"entitlement_ids\":[\"premium\"]}}}}"), Email, "premium", false)!;
        Assert.Equal(("googleplay", "rc:u1:googleplay", "ana@x.com", "ativa"), (compra.Provedor, compra.Referencia, compra.Email, compra.Status));
        Assert.Equal(new DateTime(2027, 1, 1, 0, 0, 0, DateTimeKind.Utc), compra.ValidoAte);

        var apple = RevenueCat.Evento(J($"{{\"event\":{{\"type\":\"RENEWAL\",\"app_user_id\":\"u1\",\"store\":\"APP_STORE\",\"expiration_at_ms\":{Exp}}}}}"), Email, "premium", false)!;
        Assert.Equal("appstore", apple.Provedor);

        var cancel = RevenueCat.Evento(J($"{{\"event\":{{\"type\":\"CANCELLATION\",\"cancel_reason\":\"UNSUBSCRIBE\",\"app_user_id\":\"u1\",\"store\":\"APP_STORE\",\"expiration_at_ms\":{Exp}}}}}"), Email, "premium", false)!;
        Assert.Equal("encerrando", cancel.Status); Assert.True(cancel.ManterValidade);

        var reembolso = RevenueCat.Evento(J("{\"event\":{\"type\":\"CANCELLATION\",\"cancel_reason\":\"CUSTOMER_SUPPORT\",\"app_user_id\":\"u1\",\"store\":\"APP_STORE\"}}"), Email, "premium", false)!;
        Assert.Equal("cancelada", reembolso.Status);
    }

    [Fact]
    public void Webhook_ignora_sandbox_anonimo_outro_entitlement_e_usuario_desconhecido()
    {
        Assert.Null(RevenueCat.Evento(J("{\"event\":{\"type\":\"INITIAL_PURCHASE\",\"app_user_id\":\"u1\",\"environment\":\"SANDBOX\"}}"), Email, "premium", false));
        Assert.NotNull(RevenueCat.Evento(J("{\"event\":{\"type\":\"INITIAL_PURCHASE\",\"app_user_id\":\"u1\",\"environment\":\"SANDBOX\"}}"), Email, "premium", true));
        Assert.Null(RevenueCat.Evento(J("{\"event\":{\"type\":\"INITIAL_PURCHASE\",\"app_user_id\":\"$RCAnonymousID:abc\"}}"), Email, "premium", false));
        Assert.Null(RevenueCat.Evento(J("{\"event\":{\"type\":\"INITIAL_PURCHASE\",\"app_user_id\":\"u1\",\"entitlement_ids\":[\"outro\"]}}"), Email, "premium", false));
        Assert.Null(RevenueCat.Evento(J("{\"event\":{\"type\":\"INITIAL_PURCHASE\",\"app_user_id\":\"u9\"}}"), Email, "premium", false));
        Assert.Null(RevenueCat.Evento(J("{\"event\":{\"type\":\"TEST\",\"app_user_id\":\"u1\"}}"), Email, "premium", false));
    }

    [Fact]
    public void Sincronizacao_le_o_assinante()
    {
        var ativo = J("{\"subscriber\":{\"entitlements\":{\"premium\":{\"expires_date\":\"2027-01-01T00:00:00Z\",\"product_identifier\":\"enfcalc_mensal\"}},\"subscriptions\":{\"enfcalc_mensal\":{\"store\":\"play_store\",\"is_sandbox\":false,\"unsubscribe_detected_at\":null,\"billing_issues_detected_at\":null,\"refunded_at\":null}}}}");
        var ev = RevenueCat.DoAssinante(ativo, "u1", "ana@x.com", "premium", false)!;
        Assert.Equal(("googleplay", "rc:u1:googleplay", "ativa"), (ev.Provedor, ev.Referencia, ev.Status));
        Assert.Equal(new DateTime(2027, 1, 1, 0, 0, 0, DateTimeKind.Utc), ev.ValidoAte);

        var cancelada = J("{\"subscriber\":{\"entitlements\":{\"premium\":{\"expires_date\":\"2027-01-01T00:00:00Z\",\"product_identifier\":\"m\"}},\"subscriptions\":{\"m\":{\"store\":\"app_store\",\"unsubscribe_detected_at\":\"2026-12-10T00:00:00Z\"}}}}");
        Assert.Equal("encerrando", RevenueCat.DoAssinante(cancelada, "u1", "ana@x.com", "premium", false)!.Status);
        var sandbox = J("{\"subscriber\":{\"entitlements\":{\"premium\":{\"expires_date\":\"2027-01-01T00:00:00Z\",\"product_identifier\":\"m\"}},\"subscriptions\":{\"m\":{\"store\":\"app_store\",\"is_sandbox\":true}}}}");
        Assert.Null(RevenueCat.DoAssinante(sandbox, "u1", "ana@x.com", "premium", false));
        Assert.Null(RevenueCat.DoAssinante(J("{\"subscriber\":{\"entitlements\":{}}}"), "u1", "ana@x.com", "premium", false));
    }
}

public class FabricaLojas : Fabrica
{
    protected override void ConfigureWebHost(Microsoft.AspNetCore.Hosting.IWebHostBuilder b)
    {
        base.ConfigureWebHost(b);
        b.UseSetting("RevenueCat:WebhookAuth", "Bearer rc-teste");
    }
}

public class LojasApiTests : IClassFixture<FabricaLojas>
{
    private readonly FabricaLojas _f;
    public LojasApiTests(FabricaLojas f) { _f = f; }

    [Fact]
    public async Task Compra_na_loja_libera_premium_pelo_webhook()
    {
        var c = _f.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = true, BaseAddress = new Uri("https://localhost") });
        c.DefaultRequestHeaders.Add("X-EnfCalc", "1");
        var cad = await (await c.PostAsJsonAsync("/api/conta/cadastrar", new { nome = "Bia", email = "bia@loja.com", senha = "senhaforte1", aceite = true })).Content.ReadFromJsonAsync<JsonElement>();
        var id = cad.GetProperty("id").GetString()!;
        Assert.False((await (await c.GetAsync("/api/conta/status")).Content.ReadFromJsonAsync<JsonElement>()).GetProperty("lojas").GetBoolean());
        Assert.Equal(HttpStatusCode.ServiceUnavailable, (await c.PostAsJsonAsync("/api/conta/loja/sincronizar", new { })).StatusCode);

        var w = _f.CreateClient(new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost") });
        var corpo = new { @event = new { type = "INITIAL_PURCHASE", app_user_id = id, store = "APP_STORE", environment = "PRODUCTION", expiration_at_ms = DateTimeOffset.UtcNow.AddDays(30).ToUnixTimeMilliseconds(), entitlement_ids = new[] { "premium" } } };
        Assert.Equal(HttpStatusCode.Unauthorized, (await w.PostAsJsonAsync("/api/webhooks/revenuecat", corpo)).StatusCode);
        var req = new HttpRequestMessage(HttpMethod.Post, "/api/webhooks/revenuecat") { Content = JsonContent.Create(corpo) };
        req.Headers.TryAddWithoutValidation("Authorization", "Bearer rc-teste");
        Assert.Equal(HttpStatusCode.OK, (await w.SendAsync(req)).StatusCode);

        var eu = await (await c.GetAsync("/api/conta/eu")).Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("premium", eu.GetProperty("plano").GetString());
        Assert.Equal("appstore", eu.GetProperty("provedor").GetString());
    }
}
