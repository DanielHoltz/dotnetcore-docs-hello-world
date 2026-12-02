using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EnfCalc.Servidor;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

public class RegrasIndicacaoTests
{
    static readonly DateTime Agora = new(2026, 12, 2, 12, 0, 0, DateTimeKind.Utc);

    [Fact]
    public void Codigos_formato_e_reserva_ENF()
    {
        Assert.True(RegrasIndicacao.CodigoParceiroValido(" julia10 "));
        Assert.True(RegrasIndicacao.CodigoParceiroValido("ENF-UTI"[4..] + "-SP"));
        Assert.False(RegrasIndicacao.CodigoParceiroValido("AB"));
        Assert.False(RegrasIndicacao.CodigoParceiroValido("ENF-ABCD-EFGH"));   // reservado aos códigos de acesso
        Assert.False(RegrasIndicacao.CodigoParceiroValido("JULIA 10"));
        var v = RegrasIndicacao.GerarVoucher();
        Assert.True(RegrasIndicacao.PareceVoucher(v));
        Assert.DoesNotContain('O', v[4..]); Assert.DoesNotContain('1', v);
        Assert.NotEqual(v, RegrasIndicacao.GerarVoucher());
    }

    [Fact]
    public void Valores_comissao_desconto_e_limite_de_meses()
    {
        Assert.Equal(8.97m, RegrasIndicacao.Percentual(29.90m, 30));
        Assert.Equal(26.91m, RegrasIndicacao.PrecoComDesconto(29.90m, 10));
        Assert.Equal(29.90m, RegrasIndicacao.PrecoComDesconto(29.90m, 0));
        Assert.True(RegrasIndicacao.DentroDoLimite(50, 0));     // 0 = enquanto pagar
        Assert.True(RegrasIndicacao.DentroDoLimite(11, 12));
        Assert.False(RegrasIndicacao.DentroDoLimite(12, 12));
        Assert.Equal("ma***@gmail.com", RegrasIndicacao.Mascarar("Maria.Souza@Gmail.com"));
        Assert.Equal("a***@x.com", RegrasIndicacao.Mascarar("a@x.com"));
    }

    [Fact]
    public void Saldo_separa_a_liberar_disponivel_pago_e_estorno()
    {
        var l = new[]
        {
            new Comissao { Valor = 9, Status = "pendente", LiberaEm = Agora.AddDays(5) },
            new Comissao { Valor = 9, Status = "pendente", LiberaEm = Agora.AddDays(-1) },   // passou do prazo → disponível
            new Comissao { Valor = -9, Status = "liberada", LiberaEm = Agora },                // estorno de comissão já paga
            new Comissao { Valor = 9, Status = "paga", LiberaEm = Agora.AddDays(-40) },
            new Comissao { Valor = 9, Status = "estornada", LiberaEm = Agora },
            new Comissao { Valor = 7, Status = "split", LiberaEm = Agora },
        };
        var s = RegrasIndicacao.SaldoDe(l, Agora);
        Assert.Equal(9, s.ALiberar); Assert.Equal(0, s.Disponivel); Assert.Equal(9, s.Pago); Assert.Equal(7, s.ViaSplit);
    }

    [Fact]
    public void Pagamento_do_Asaas_usa_valor_liquido_quando_configurado()
    {
        var j = JsonDocument.Parse("{\"event\":\"PAYMENT_RECEIVED\",\"payment\":{\"id\":\"pay_1\",\"value\":29.9,\"netValue\":28.41}}").RootElement;
        Assert.Equal(("pago", "pay_1", 28.41m), Webhooks.AsaasPagamento(j, true));
        Assert.Equal(("pago", "pay_1", 29.9m), Webhooks.AsaasPagamento(j, false));
        var e = JsonDocument.Parse("{\"event\":\"PAYMENT_REFUNDED\",\"payment\":{\"id\":\"pay_1\",\"value\":29.9}}").RootElement;
        Assert.Equal("estorno", Webhooks.AsaasPagamento(e, true).tipo);
    }
}

public class FabricaIndicacao : Fabrica
{
    protected override void ConfigureWebHost(Microsoft.AspNetCore.Hosting.IWebHostBuilder b)
    {
        base.ConfigureWebHost(b);
        b.UseSetting("Admin:Emails", "dono@enfcalc.com");
        b.UseSetting("Assinatura:PrecoMensal", "29.90");
        b.UseSetting("Indicacao:DiasLiberacao", "30");
    }
}

public class IndicacaoApiTests : IClassFixture<FabricaIndicacao>
{
    private readonly FabricaIndicacao _f;
    public IndicacaoApiTests(FabricaIndicacao f) { _f = f; }

    HttpClient Cliente()
    {
        var c = _f.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = true, BaseAddress = new Uri("https://localhost") });
        c.DefaultRequestHeaders.Add("X-EnfCalc", "1");
        return c;
    }
    HttpClient Admin() { var c = Cliente(); c.DefaultRequestHeaders.Add("X-Admin-Chave", "admin-teste"); return c; }
    static async Task<JsonElement> Json(HttpResponseMessage r) => await r.Content.ReadFromJsonAsync<JsonElement>();
    async Task<HttpClient> Conta(string email, string? refCodigo = null)
    {
        var c = Cliente();
        var r = await c.PostAsJsonAsync("/api/conta/cadastrar", new { nome = "Pessoa " + email, email, senha = "senhaforte1", aceite = true, @ref = refCodigo });
        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        return c;
    }
    async Task<HttpStatusCode> Asaas(object corpo)
    {
        var req = new HttpRequestMessage(HttpMethod.Post, "/api/webhooks/asaas") { Content = JsonContent.Create(corpo) };
        req.Headers.Add("asaas-access-token", "asaas-teste");
        return (await _f.CreateClient(new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost") }).SendAsync(req)).StatusCode;
    }
    void DefinirClienteAsaas(string email, string id)
    {
        using var esc = _f.Services.CreateScope();
        var db = esc.ServiceProvider.GetRequiredService<BancoEnfCalc>();
        db.Users.First(u => u.Email == email).AsaasClienteId = id;
        db.SaveChanges();
    }

    [Fact]
    public async Task Admin_so_com_chave_ou_email_listado_e_confirmado()
    {
        var comum = await Conta("comum@x.com");
        Assert.Equal(HttpStatusCode.Forbidden, (await comum.GetAsync("/api/admin/resumo")).StatusCode);
        var dono = await Conta("dono@enfcalc.com");
        Assert.Equal(HttpStatusCode.Forbidden, (await dono.GetAsync("/api/admin/resumo")).StatusCode);   // e-mail ainda não confirmado
        Assert.False((await Json(await dono.GetAsync("/api/conta/eu"))).GetProperty("admin").GetBoolean());
        using (var esc = _f.Services.CreateScope())
        {
            var db = esc.ServiceProvider.GetRequiredService<BancoEnfCalc>();
            db.Users.First(u => u.Email == "dono@enfcalc.com").EmailConfirmed = true; db.SaveChanges();
        }
        Assert.Equal(HttpStatusCode.OK, (await dono.GetAsync("/api/admin/resumo")).StatusCode);
        Assert.True((await Json(await dono.GetAsync("/api/conta/eu"))).GetProperty("admin").GetBoolean());
        Assert.Equal(HttpStatusCode.OK, (await Admin().GetAsync("/api/admin/parceiros")).StatusCode);
    }

    [Fact]
    public async Task Indicacao_comissao_estorno_e_pagamento()
    {
        var parceira = await Conta("julia@parceira.com");
        var adm = Admin();
        Assert.Equal(HttpStatusCode.BadRequest, (await adm.PostAsJsonAsync("/api/admin/parceiros", new { codigo = "SEMCONTA", email = "ninguem@x.com" })).StatusCode);
        var cria = await adm.PostAsJsonAsync("/api/admin/parceiros", new { codigo = "julia10", email = "julia@parceira.com", comissao = 30, desconto = 10, meses = 2, chavePix = "julia@parceira.com" });
        Assert.Equal(HttpStatusCode.OK, cria.StatusCode);
        Assert.Equal("JULIA10", (await Json(cria)).GetProperty("codigo").GetString());

        // consulta pública do código mostra o desconto
        var info = await Json(await Cliente().GetAsync("/api/conta/indicacao/julia10"));
        Assert.Equal(26.91m, info.GetProperty("precoComDesconto").GetDecimal());
        Assert.Equal(HttpStatusCode.NotFound, (await Cliente().GetAsync("/api/conta/indicacao/NAOEXISTE")).StatusCode);

        // a própria parceira não pode usar o código
        var propria = await parceira.PostAsJsonAsync("/api/conta/codigo", new { codigo = "JULIA10" });
        Assert.Equal(HttpStatusCode.BadRequest, propria.StatusCode);

        // indicada cria a conta pelo link (?ref=JULIA10)
        var indicada = await Conta("ana@cliente.com", "julia10");
        var eu = await Json(await indicada.GetAsync("/api/conta/eu"));
        Assert.Equal("JULIA10", eu.GetProperty("indicacao").GetString());
        Assert.Equal(10m, eu.GetProperty("desconto").GetDecimal());
        Assert.Equal(HttpStatusCode.BadRequest, (await indicada.PostAsJsonAsync("/api/conta/codigo", new { codigo = "OUTRO1" })).StatusCode);

        // pagamentos confirmados no Asaas geram comissão (CONFIRMED + RECEIVED do mesmo pagamento = uma só)
        DefinirClienteAsaas("ana@cliente.com", "cus_ana");
        object Pg(string ev, string id) => new { @event = ev, payment = new { id, customer = "cus_ana", subscription = "sub_ana", value = 26.91, netValue = 25.92, dueDate = DateTime.UtcNow.ToString("yyyy-MM-dd") } };
        Assert.Equal(HttpStatusCode.OK, await Asaas(Pg("PAYMENT_CONFIRMED", "pay_1")));
        Assert.Equal(HttpStatusCode.OK, await Asaas(Pg("PAYMENT_RECEIVED", "pay_1")));
        Assert.Equal("premium", (await Json(await indicada.GetAsync("/api/conta/eu"))).GetProperty("plano").GetString());
        await Asaas(Pg("PAYMENT_RECEIVED", "pay_2"));
        await Asaas(Pg("PAYMENT_RECEIVED", "pay_3"));   // além do limite de 2 meses: sem comissão

        var painel = await Json(await parceira.GetAsync("/api/conta/parceiro"));
        Assert.Equal(1, painel.GetProperty("indicados").GetInt32());
        Assert.Equal(1, painel.GetProperty("assinantes").GetInt32());
        Assert.Equal(2, painel.GetProperty("comissoes").GetArrayLength());
        Assert.Equal(15.56m, painel.GetProperty("saldo").GetProperty("aLiberar").GetDecimal());     // 2 × 30% de 25,92
        Assert.Equal("an***@cliente.com", painel.GetProperty("comissoes")[0].GetProperty("cliente").GetString());
        Assert.Equal(HttpStatusCode.NotFound, (await indicada.GetAsync("/api/conta/parceiro")).StatusCode);

        // reembolso antes de pagar: a comissão é cancelada
        await Asaas(new { @event = "PAYMENT_REFUNDED", payment = new { id = "pay_2", customer = "cus_ana", subscription = "sub_ana", value = 26.91 } });
        painel = await Json(await parceira.GetAsync("/api/conta/parceiro"));
        Assert.Equal(7.78m, painel.GetProperty("saldo").GetProperty("aLiberar").GetDecimal());

        // antes do prazo não há saldo para pagar; depois do prazo, paga e marca
        var pid = (await Json(await adm.GetAsync("/api/admin/parceiros"))).EnumerateArray().First(p => p.GetProperty("codigo").GetString() == "JULIA10").GetProperty("id").GetInt32();
        Assert.Equal(HttpStatusCode.BadRequest, (await adm.PostAsJsonAsync("/api/admin/comissoes/pagar", new { id = pid })).StatusCode);
        using (var esc = _f.Services.CreateScope())
        {
            var db = esc.ServiceProvider.GetRequiredService<BancoEnfCalc>();
            foreach (var c in db.Comissoes.Where(c => c.ParceiroId == pid)) c.LiberaEm = DateTime.UtcNow.AddDays(-1);
            db.SaveChanges();
        }
        var pago = await Json(await adm.PostAsJsonAsync("/api/admin/comissoes/pagar", new { id = pid }));
        Assert.Equal(7.78m, pago.GetProperty("total").GetDecimal());

        // reembolso depois de pago: lança desconto para o próximo pagamento
        await Asaas(new { @event = "PAYMENT_CHARGEBACK_REQUESTED", payment = new { id = "pay_1", customer = "cus_ana", subscription = "sub_ana", value = 26.91 } });
        painel = await Json(await parceira.GetAsync("/api/conta/parceiro"));
        Assert.Equal(-7.78m, painel.GetProperty("saldo").GetProperty("disponivel").GetDecimal());
        Assert.Equal(7.78m, painel.GetProperty("saldo").GetProperty("pago").GetDecimal());

        var csv = await adm.GetStringAsync("/api/admin/comissoes.csv");
        Assert.Contains("JULIA10", csv); Assert.Contains("7,78", csv);
    }

    [Fact]
    public async Task Codigos_de_acesso_e_cortesia()
    {
        var adm = Admin();
        var gerados = await Json(await adm.PostAsJsonAsync("/api/admin/vouchers", new { quantidade = 3, dias = 30, maxUsos = 1, descricao = "Congresso" }));
        var codigos = gerados.GetProperty("codigos").EnumerateArray().Select(x => x.GetString()!).ToList();
        Assert.Equal(3, codigos.Distinct().Count());

        var a = await Conta("voucher1@x.com");
        var r = await a.PostAsJsonAsync("/api/conta/codigo", new { codigo = codigos[0].ToLowerInvariant() });
        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
        Assert.Equal("premium", (await Json(r)).GetProperty("conta").GetProperty("plano").GetString());
        Assert.Equal(HttpStatusCode.BadRequest, (await a.PostAsJsonAsync("/api/conta/codigo", new { codigo = codigos[0] })).StatusCode);   // de novo
        var b = await Conta("voucher2@x.com");
        Assert.Equal(HttpStatusCode.BadRequest, (await b.PostAsJsonAsync("/api/conta/codigo", new { codigo = codigos[0] })).StatusCode);   // limite de 1 uso
        Assert.Equal(HttpStatusCode.BadRequest, (await b.PostAsJsonAsync("/api/conta/codigo", new { codigo = "ENF-AAAA-BBBB" })).StatusCode);
        await adm.PostAsJsonAsync("/api/admin/vouchers/desativar", new { codigo = codigos[1] });
        Assert.Equal(HttpStatusCode.BadRequest, (await b.PostAsJsonAsync("/api/conta/codigo", new { codigo = codigos[1] })).StatusCode);

        // cortesia sem prazo e revogação
        Assert.Equal(HttpStatusCode.OK, (await adm.PostAsJsonAsync("/api/admin/acessos/liberar", new { email = "Convidada@X.com", dias = 0, motivo = "influenciadora" })).StatusCode);
        var conv = await Conta("convidada@x.com");
        Assert.Equal("premium", (await Json(await conv.GetAsync("/api/conta/eu"))).GetProperty("plano").GetString());
        Assert.Contains("convidada@x.com", await adm.GetStringAsync("/api/admin/acessos"));
        Assert.Equal(HttpStatusCode.OK, (await adm.PostAsJsonAsync("/api/admin/acessos/revogar", new { email = "convidada@x.com" })).StatusCode);
        Assert.Equal("gratuito", (await Json(await conv.GetAsync("/api/conta/eu"))).GetProperty("plano").GetString());
    }
}
