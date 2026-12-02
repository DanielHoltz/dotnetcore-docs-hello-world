using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

public class Fabrica : WebApplicationFactory<Program>
{
    public readonly string Banco = Path.Combine(Path.GetTempPath(), "enfcalc-teste-" + Guid.NewGuid().ToString("N") + ".db");
    protected override void ConfigureWebHost(IWebHostBuilder b)
    {
        b.UseEnvironment("Development");
        b.UseSetting("ConnectionStrings:EnfCalc", "Data Source=" + Banco);
        b.UseSetting("Hotmart:Hottok", "hottok-teste");
        b.UseSetting("Asaas:WebhookToken", "asaas-teste");
        b.UseSetting("Admin:Chave", "admin-teste");
        b.UseSetting("Seguranca:LimitePorMinuto", "1000");
    }
    protected override void Dispose(bool disposing) { base.Dispose(disposing); try { File.Delete(Banco); } catch { } }
}

public class ApiTests : IClassFixture<Fabrica>
{
    private readonly Fabrica _f;
    public ApiTests(Fabrica f) { _f = f; }

    HttpClient Cliente()
    {
        var c = _f.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = true, BaseAddress = new Uri("https://localhost") });
        c.DefaultRequestHeaders.Add("X-EnfCalc", "1");
        return c;
    }
    static async Task<JsonElement> Json(HttpResponseMessage r) => await r.Content.ReadFromJsonAsync<JsonElement>();

    [Fact]
    public async Task Cadastro_login_sessao_e_sair()
    {
        var c = Cliente();
        var r = await c.PostAsJsonAsync("/api/conta/cadastrar", new { nome = "Maria", email = "Maria@Teste.com", senha = "senhaforte1", aceite = true });
        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        Assert.Equal("gratuito", (await Json(r)).GetProperty("plano").GetString());
        Assert.Contains(r.Headers.GetValues("Set-Cookie"), v => v.StartsWith("enfcalc.sessao=") && v.Contains("httponly", StringComparison.OrdinalIgnoreCase) && v.Contains("samesite=strict", StringComparison.OrdinalIgnoreCase));

        var eu = await c.GetAsync("/api/conta/eu");
        Assert.Equal("maria@teste.com", (await Json(eu)).GetProperty("email").GetString());

        var dup = await c.PostAsJsonAsync("/api/conta/cadastrar", new { nome = "Maria", email = "maria@teste.com", senha = "outrasenha1", aceite = true });
        Assert.Equal(HttpStatusCode.BadRequest, dup.StatusCode);

        await c.PostAsJsonAsync("/api/conta/sair", new { });
        Assert.Equal(HttpStatusCode.Unauthorized, (await c.GetAsync("/api/conta/eu")).StatusCode);

        var errada = await c.PostAsJsonAsync("/api/conta/entrar", new { email = "maria@teste.com", senha = "errada123" });
        Assert.Equal(HttpStatusCode.BadRequest, errada.StatusCode);
        var certa = await c.PostAsJsonAsync("/api/conta/entrar", new { email = "maria@teste.com", senha = "senhaforte1" });
        Assert.Equal(HttpStatusCode.OK, certa.StatusCode);
    }

    [Fact]
    public async Task Exige_aceite_senha_minima_e_cabecalho_csrf()
    {
        var c = Cliente();
        Assert.Equal(HttpStatusCode.BadRequest, (await c.PostAsJsonAsync("/api/conta/cadastrar", new { nome = "Jo", email = "jo@t.com", senha = "senhaforte1", aceite = false })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await c.PostAsJsonAsync("/api/conta/cadastrar", new { nome = "Jo", email = "jo@t.com", senha = "curta", aceite = true })).StatusCode);
        var sem = _f.CreateClient(new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost") });
        var r = await sem.PostAsJsonAsync("/api/conta/cadastrar", new { nome = "Jo", email = "jo2@t.com", senha = "senhaforte1", aceite = true });
        Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);   // sem X-EnfCalc
    }

    [Fact]
    public async Task Compra_na_Hotmart_antes_do_cadastro_libera_premium_ao_cadastrar()
    {
        var w = _f.CreateClient(new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost") });
        var evento = new { @event = "PURCHASE_APPROVED", data = new { buyer = new { email = "cliente@hot.com" }, purchase = new { transaction = "HP77" }, subscription = new { subscriber = new { code = "S77" } } } };
        Assert.Equal(HttpStatusCode.Unauthorized, (await w.PostAsJsonAsync("/api/webhooks/hotmart", evento)).StatusCode);   // sem hottok
        var req = new HttpRequestMessage(HttpMethod.Post, "/api/webhooks/hotmart") { Content = JsonContent.Create(evento) };
        req.Headers.Add("X-HOTMART-HOTTOK", "hottok-teste");
        Assert.Equal(HttpStatusCode.OK, (await w.SendAsync(req)).StatusCode);

        var c = Cliente();
        var r = await c.PostAsJsonAsync("/api/conta/cadastrar", new { nome = "Cliente", email = "Cliente@Hot.com", senha = "senhaforte1", aceite = true });
        var j = await Json(r);
        Assert.Equal("premium", j.GetProperty("plano").GetString());
        Assert.Equal("hotmart", j.GetProperty("provedor").GetString());

        var reemb = new HttpRequestMessage(HttpMethod.Post, "/api/webhooks/hotmart") { Content = JsonContent.Create(new { @event = "PURCHASE_REFUNDED", data = new { buyer = new { email = "cliente@hot.com" }, subscription = new { subscriber = new { code = "S77" } } } }) };
        reemb.Headers.Add("X-HOTMART-HOTTOK", "hottok-teste");
        await w.SendAsync(reemb);
        Assert.Equal("gratuito", (await Json(await c.GetAsync("/api/conta/eu"))).GetProperty("plano").GetString());
    }

    [Fact]
    public async Task Importacao_csv_protegida_pela_chave_de_admin()
    {
        var c = Cliente();
        var csv = new StringContent("email,nome,provedor,referencia,validoAte\nantiga@cliente.com,Antiga,eduzz,ED-1,2099-12-31\n");
        Assert.Equal(HttpStatusCode.Unauthorized, (await c.PostAsync("/api/admin/importar", csv)).StatusCode);
        var req = new HttpRequestMessage(HttpMethod.Post, "/api/admin/importar") { Content = new StringContent("email,nome,provedor,referencia,validoAte\nantiga@cliente.com,Antiga,eduzz,ED-1,2099-12-31\n") };
        req.Headers.Add("X-Admin-Chave", "admin-teste");
        var r = await c.SendAsync(req);
        Assert.Equal(1, (await Json(r)).GetProperty("importados").GetInt32());
        var cad = await c.PostAsJsonAsync("/api/conta/cadastrar", new { nome = "Antiga", email = "antiga@cliente.com", senha = "senhaforte1", aceite = true });
        Assert.Equal("premium", (await Json(cad)).GetProperty("plano").GetString());
    }

    [Fact]
    public async Task Esqueci_a_senha_nao_revela_conta_e_exclusao_lgpd()
    {
        var c = Cliente();
        Assert.Equal(HttpStatusCode.OK, (await c.PostAsJsonAsync("/api/conta/esqueci", new { email = "ninguem@x.com" })).StatusCode);
        await c.PostAsJsonAsync("/api/conta/cadastrar", new { nome = "Lia", email = "lia@x.com", senha = "senhaforte1", aceite = true });
        Assert.Equal(HttpStatusCode.OK, (await c.PostAsJsonAsync("/api/conta/esqueci", new { email = "lia@x.com" })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await c.PostAsJsonAsync("/api/conta/redefinir", new { email = "lia@x.com", token = "falso", senha = "novasenha1" })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await c.PostAsJsonAsync("/api/conta/excluir", new { senha = "errada" })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await c.PostAsJsonAsync("/api/conta/excluir", new { senha = "senhaforte1" })).StatusCode);
        var e = await c.PostAsJsonAsync("/api/conta/entrar", new { email = "lia@x.com", senha = "senhaforte1" });
        Assert.Equal(HttpStatusCode.BadRequest, e.StatusCode);
    }

    [Fact]
    public async Task Assinatura_direta_indisponivel_sem_configuracao_do_Asaas()
    {
        var c = Cliente();
        await c.PostAsJsonAsync("/api/conta/cadastrar", new { nome = "Rui", email = "rui@x.com", senha = "senhaforte1", aceite = true });
        var r = await c.PostAsJsonAsync("/api/conta/assinar", new { cpf = "529.982.247-25", forma = "PIX" });
        Assert.Equal(HttpStatusCode.ServiceUnavailable, r.StatusCode);
        var st = await Json(await c.GetAsync("/api/conta/status"));
        Assert.False(st.GetProperty("assinaturaDireta").GetBoolean());
    }
}
