using System.Net.Http.Json;
using System.Text.Json;

namespace EnfCalc.Servidor;

public interface IEnvioEmail { Task EnviarAsync(string para, string assunto, string texto); }

/// <summary>SMTP configurado em Email:Host/Porta/Usuario/Senha/Remetente. Sem configuração, só registra no log (desenvolvimento).</summary>
public class EnvioEmail : IEnvioEmail
{
    private readonly IConfiguration _cfg; private readonly ILogger<EnvioEmail> _log;
    public EnvioEmail(IConfiguration cfg, ILogger<EnvioEmail> log) { _cfg = cfg; _log = log; }
    public bool Configurado => !string.IsNullOrEmpty(_cfg["Email:Host"]);
    public async Task EnviarAsync(string para, string assunto, string texto)
    {
        if (!Configurado) { _log.LogWarning("E-mail não configurado — mensagem para {Para}: {Assunto}\n{Texto}", para, assunto, texto); return; }
        using var smtp = new System.Net.Mail.SmtpClient(_cfg["Email:Host"], _cfg.GetValue("Email:Porta", 587))
        { EnableSsl = true, Credentials = new System.Net.NetworkCredential(_cfg["Email:Usuario"], _cfg["Email:Senha"]) };
        using var msg = new System.Net.Mail.MailMessage(_cfg["Email:Remetente"] ?? _cfg["Email:Usuario"]!, para, assunto, texto);
        await smtp.SendMailAsync(msg);
    }
}

/// <summary>Cliente mínimo da API do Asaas (v3) para criar cliente e assinatura recorrente.</summary>
public class AsaasCliente
{
    private readonly HttpClient _http; private readonly IConfiguration _cfg;
    public AsaasCliente(HttpClient http, IConfiguration cfg)
    {
        _http = http; _cfg = cfg;
        _http.BaseAddress = new Uri(cfg["Asaas:Url"] ?? "https://sandbox.asaas.com/api/v3/");
        if (!string.IsNullOrEmpty(cfg["Asaas:ApiKey"])) _http.DefaultRequestHeaders.Add("access_token", cfg["Asaas:ApiKey"]);
        _http.DefaultRequestHeaders.UserAgent.ParseAdd("EnfCalc/1.0");
    }
    public bool Configurado => !string.IsNullOrEmpty(_cfg["Asaas:ApiKey"]) && _cfg.GetValue<decimal>("Assinatura:PrecoMensal") > 0;

    public async Task<string> CriarClienteAsync(string nome, string email, string cpf)
    {
        var r = await _http.PostAsJsonAsync("customers", new { name = nome, email, cpfCnpj = cpf, notificationDisabled = false });
        var json = await r.Content.ReadFromJsonAsync<JsonElement>();
        if (!r.IsSuccessStatusCode) throw new InvalidOperationException(Erro(json));
        return json.GetProperty("id").GetString()!;
    }

    /// <summary>Cria a assinatura mensal e devolve o link da primeira cobrança.</summary>
    /// <param name="valor">Mensalidade já com o desconto do código de indicação, se houver.</param>
    /// <param name="walletParceiro">Carteira Asaas do parceiro para split automático da comissão (opcional).</param>
    public async Task<string> CriarAssinaturaAsync(string clienteId, string forma, decimal valor, string? walletParceiro = null, decimal percentualParceiro = 0)
    {
        var corpo = new Dictionary<string, object>
        {
            ["customer"] = clienteId, ["billingType"] = forma, ["cycle"] = "MONTHLY", ["value"] = valor,
            ["nextDueDate"] = DateTime.UtcNow.ToString("yyyy-MM-dd"),
            ["description"] = _cfg["Assinatura:Descricao"] ?? "Plantonista Premium — assinatura mensal"
        };
        if (!string.IsNullOrEmpty(walletParceiro) && percentualParceiro > 0)
            corpo["split"] = new[] { new { walletId = walletParceiro, percentualValue = percentualParceiro } };
        var r = await _http.PostAsJsonAsync("subscriptions", corpo);
        var json = await r.Content.ReadFromJsonAsync<JsonElement>();
        if (!r.IsSuccessStatusCode) throw new InvalidOperationException(Erro(json));
        var id = json.GetProperty("id").GetString()!;
        var pg = await _http.GetFromJsonAsync<JsonElement>($"subscriptions/{id}/payments");
        var primeiro = pg.GetProperty("data").EnumerateArray().FirstOrDefault();
        return primeiro.ValueKind == JsonValueKind.Object && primeiro.TryGetProperty("invoiceUrl", out var u) ? u.GetString()! : throw new InvalidOperationException("Cobrança criada sem link de pagamento.");
    }
    static string Erro(JsonElement j) => j.TryGetProperty("errors", out var e) && e.GetArrayLength() > 0 ? e[0].GetProperty("description").GetString() ?? "Erro no Asaas" : "Erro no Asaas";
}

public static class Cpf
{
    /// <summary>Valida CPF pelos dígitos verificadores.</summary>
    public static bool Valido(string? cpf)
    {
        var d = new string((cpf ?? "").Where(char.IsDigit).ToArray());
        if (d.Length != 11 || d.Distinct().Count() == 1) return false;
        int Dv(int n) { int s = 0; for (int i = 0; i < n; i++) s += (d[i] - '0') * (n + 1 - i); int r = s % 11; return r < 2 ? 0 : 11 - r; }
        return Dv(9) == d[9] - '0' && Dv(10) == d[10] - '0';
    }
}
