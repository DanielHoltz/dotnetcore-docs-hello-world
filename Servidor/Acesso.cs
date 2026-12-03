using Microsoft.EntityFrameworkCore;

namespace EnfCalc.Servidor;

/// <summary>Evento normalizado de qualquer provedor de pagamento.</summary>
public record EventoAcesso(string Provedor, string Referencia, string Email, string Status, DateTime? ValidoAte, string Evento, bool ManterValidade = false);

public record Plano(string Nivel, DateTime? ValidoAte, string? Provedor, string? Status);

public static class RegrasAcesso
{
    /// <summary>Dias de tolerância depois do vencimento (atraso de cobrança, fuso, processamento).</summary>
    public static readonly TimeSpan Carencia = TimeSpan.FromDays(3);

    public static string NormalizarEmail(string? email) => (email ?? "").Trim().ToLowerInvariant();

    /// <summary>A assinatura dá acesso agora?</summary>
    public static bool DaAcesso(Assinatura a, DateTime agoraUtc)
    {
        if (a.Status == "cancelada") return false;
        if (a.ValidoAte is null) return a.Status == "ativa"; // vitalícia
        return a.ValidoAte.Value + Carencia >= agoraUtc && (a.Status is "ativa" or "atrasada" or "encerrando");
    }

    /// <summary>Plano do e-mail: premium se alguma assinatura dá acesso; senão gratuito.</summary>
    public static Plano PlanoDe(IEnumerable<Assinatura> doEmail, DateTime agoraUtc)
    {
        var validas = doEmail.Where(a => DaAcesso(a, agoraUtc)).ToList();
        if (validas.Count == 0)
        {
            var ultima = doEmail.OrderByDescending(a => a.AtualizadoEm).FirstOrDefault();
            return new Plano("gratuito", null, ultima?.Provedor, ultima?.Status);
        }
        // a de maior validade (nula = sem prazo vence todas)
        var melhor = validas.OrderByDescending(a => a.ValidoAte ?? DateTime.MaxValue).First();
        return new Plano("premium", melhor.ValidoAte, melhor.Provedor, melhor.Status);
    }

    /// <summary>Aplica o evento à assinatura existente (ou cria). Retorna a assinatura atualizada.</summary>
    public static Assinatura Aplicar(Assinatura? atual, EventoAcesso ev, DateTime agoraUtc)
    {
        var a = atual ?? new Assinatura { Provedor = ev.Provedor, Referencia = ev.Referencia };
        a.Email = RegrasAcesso.NormalizarEmail(ev.Email.Length > 0 ? ev.Email : a.Email);
        a.Status = ev.Status;
        if (ev.Status == "cancelada") a.ValidoAte = agoraUtc;
        else if (!ev.ManterValidade) a.ValidoAte = ev.ValidoAte;
        else if (ev.ValidoAte is not null && (a.ValidoAte is null || ev.ValidoAte > a.ValidoAte)) a.ValidoAte = ev.ValidoAte;
        a.UltimoEvento = ev.Evento.Length > 60 ? ev.Evento[..60] : ev.Evento;
        a.AtualizadoEm = agoraUtc;
        return a;
    }
}

public class ServicoAcesso
{
    private readonly BancoEnfCalc _db;
    public ServicoAcesso(BancoEnfCalc db) { _db = db; }

    public async Task<Plano> PlanoAsync(string email)
    {
        var e = RegrasAcesso.NormalizarEmail(email);
        var lista = await _db.Assinaturas.Where(a => a.Email == e).ToListAsync();
        return RegrasAcesso.PlanoDe(lista, DateTime.UtcNow);
    }

    public async Task<Assinatura> RegistrarAsync(EventoAcesso ev)
    {
        var atual = await _db.Assinaturas.FirstOrDefaultAsync(a => a.Provedor == ev.Provedor && a.Referencia == ev.Referencia);
        var a = RegrasAcesso.Aplicar(atual, ev, DateTime.UtcNow);
        if (atual is null) _db.Assinaturas.Add(a);
        await _db.SaveChangesAsync();
        return a;
    }
}
