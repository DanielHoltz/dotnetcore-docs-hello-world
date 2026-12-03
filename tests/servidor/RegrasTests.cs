using System.Text.Json;
using EnfCalc.Servidor;
using Xunit;

public class RegrasTests
{
    static readonly DateTime Agora = new(2026, 12, 2, 12, 0, 0, DateTimeKind.Utc);
    static JsonElement J(string s) => JsonDocument.Parse(s).RootElement;

    [Fact]
    public void Plano_premium_so_dentro_da_validade_mais_carencia()
    {
        var a = new Assinatura { Status = "ativa", ValidoAte = Agora.AddDays(-2) };
        Assert.True(RegrasAcesso.DaAcesso(a, Agora));                 // dentro da carência de 3 dias
        a.ValidoAte = Agora.AddDays(-4);
        Assert.False(RegrasAcesso.DaAcesso(a, Agora));
        Assert.True(RegrasAcesso.DaAcesso(new Assinatura { Status = "ativa", ValidoAte = null }, Agora));       // vitalícia
        Assert.False(RegrasAcesso.DaAcesso(new Assinatura { Status = "cancelada", ValidoAte = null }, Agora));
        Assert.True(RegrasAcesso.DaAcesso(new Assinatura { Status = "encerrando", ValidoAte = Agora.AddDays(10) }, Agora));
        Assert.False(RegrasAcesso.DaAcesso(new Assinatura { Status = "atrasada", ValidoAte = null }, Agora));
        Assert.Equal("gratuito", RegrasAcesso.PlanoDe(new List<Assinatura>(), Agora).Nivel);
    }

    [Fact]
    public void Hotmart_aprovada_cancelamento_e_reembolso()
    {
        var aprovada = Webhooks.Hotmart(J("""{"event":"PURCHASE_APPROVED","data":{"buyer":{"email":"Ana@Ex.com "},"purchase":{"transaction":"HP1","date_next_charge":1798891200000},"subscription":{"subscriber":{"code":"SUB9"}}}}"""), Agora, 31)!;
        Assert.Equal(("hotmart", "SUB9", "ativa"), (aprovada.Provedor, aprovada.Referencia, aprovada.Status));
        Assert.Equal(DateTimeOffset.FromUnixTimeMilliseconds(1798891200000).UtcDateTime, aprovada.ValidoAte);
        var a = RegrasAcesso.Aplicar(null, aprovada, Agora);
        Assert.Equal("ana@ex.com", a.Email);

        var canc = Webhooks.Hotmart(J("""{"event":"SUBSCRIPTION_CANCELLATION","data":{"buyer":{"email":"ana@ex.com"},"subscription":{"subscriber":{"code":"SUB9"}}}}"""), Agora, 31)!;
        a = RegrasAcesso.Aplicar(a, canc, Agora);
        Assert.Equal("encerrando", a.Status);
        Assert.True(RegrasAcesso.DaAcesso(a, Agora));                 // mantém até o fim do período pago

        var reemb = Webhooks.Hotmart(J("""{"event":"PURCHASE_REFUNDED","data":{"buyer":{"email":"ana@ex.com"},"subscription":{"subscriber":{"code":"SUB9"}}}}"""), Agora, 31)!;
        a = RegrasAcesso.Aplicar(a, reemb, Agora.AddSeconds(1));
        Assert.False(RegrasAcesso.DaAcesso(a, Agora.AddMinutes(1)));

        Assert.Null(Webhooks.Hotmart(J("""{"event":"CLUB_FIRST_ACCESS","data":{"buyer":{"email":"x@y.com"},"purchase":{"transaction":"1"}}}"""), Agora, 31));
        var unica = Webhooks.Hotmart(J("""{"event":"PURCHASE_COMPLETE","data":{"buyer":{"email":"b@c.com"},"purchase":{"transaction":"T1"}}}"""), Agora, 31)!;
        Assert.Null(unica.ValidoAte);                                  // compra única = sem prazo
    }

    [Fact]
    public void Kiwify_assinatura_hmac_e_eventos()
    {
        const string corpo = """{"webhook_event_type":"order_approved","order_status":"paid","order_id":"K1","Customer":{"email":"c@d.com"},"Subscription":{"id":"KS1","next_payment":"2027-01-02T00:00:00Z"}}""";
        using var h = new System.Security.Cryptography.HMACSHA1(System.Text.Encoding.UTF8.GetBytes("segredo"));
        var sig = Convert.ToHexString(h.ComputeHash(System.Text.Encoding.UTF8.GetBytes(corpo))).ToLowerInvariant();
        Assert.True(Webhooks.KiwifyAssinaturaValida(corpo, sig, "segredo"));
        Assert.False(Webhooks.KiwifyAssinaturaValida(corpo, sig, "outro"));
        Assert.False(Webhooks.KiwifyAssinaturaValida(corpo + " ", sig, "segredo"));
        var ev = Webhooks.Kiwify(J(corpo), Agora, 31)!;
        Assert.Equal(("kiwify", "KS1", "ativa"), (ev.Provedor, ev.Referencia, ev.Status));
        Assert.Equal(new DateTime(2027, 1, 2, 0, 0, 0, DateTimeKind.Utc), ev.ValidoAte);
        Assert.Equal("cancelada", Webhooks.Kiwify(J("""{"webhook_event_type":"order_refunded","order_id":"K1","Customer":{"email":"c@d.com"}}"""), Agora, 31)!.Status);
    }

    [Fact]
    public void Asaas_pagamento_atraso_e_cliente_desconhecido()
    {
        string? Mapa(string id) => id == "cus_1" ? "e@f.com" : null;
        var (_, ok) = Webhooks.Asaas(J("""{"event":"PAYMENT_RECEIVED","payment":{"id":"pay_1","customer":"cus_1","subscription":"sub_1","dueDate":"2026-12-02"}}"""), Agora, 31, Mapa);
        Assert.Equal(("asaas", "sub_1", "ativa"), (ok!.Provedor, ok.Referencia, ok.Status));
        Assert.Equal(new DateTime(2027, 1, 2, 0, 0, 0, DateTimeKind.Utc), ok.ValidoAte);
        var (_, atraso) = Webhooks.Asaas(J("""{"event":"PAYMENT_OVERDUE","payment":{"id":"pay_2","customer":"cus_1","subscription":"sub_1"}}"""), Agora, 31, Mapa);
        Assert.Equal("atrasada", atraso!.Status);
        var (cli, nada) = Webhooks.Asaas(J("""{"event":"PAYMENT_RECEIVED","payment":{"id":"p","customer":"cus_9","subscription":"s"}}"""), Agora, 31, Mapa);
        Assert.Equal("cus_9", cli); Assert.Null(nada);
    }

    [Fact]
    public void Importacao_csv_de_clientes_existentes()
    {
        var (evs, erros) = Webhooks.ImportarCsv("email,nome,provedor,referencia,validoAte\nana@ex.com,Ana,hotmart,HP-1,2027-03-31\nsem-arroba,X\nbia@ex.com,Bia,eduzz,,\nzz@ex.com,Z,paypal\nca@ex.com,C,kiwify,K-1,31/03/2027");
        Assert.Equal(2, evs.Count);
        Assert.Equal(3, erros.Count);
        Assert.Equal(new DateTime(2027, 3, 31, 23, 59, 59, DateTimeKind.Utc), evs[0].ValidoAte);
        Assert.Null(evs[1].ValidoAte);
        Assert.Equal("import:bia@ex.com", evs[1].Referencia);
    }

    [Fact]
    public void Cpf_validacao()
    {
        Assert.True(Cpf.Valido("529.982.247-25"));
        Assert.False(Cpf.Valido("111.111.111-11"));
        Assert.False(Cpf.Valido("529.982.247-24"));
        Assert.False(Cpf.Valido(null));
    }
}
