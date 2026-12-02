using System.Security.Cryptography;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;

namespace EnfCalc.Servidor;

/// <summary>Regras puras do programa de indicação (testáveis sem banco).</summary>
public static class RegrasIndicacao
{
    static readonly Regex FormatoParceiro = new("^[A-Z0-9][A-Z0-9-]{2,19}$");
    static readonly Regex FormatoVoucher = new("^ENF-[A-Z2-9]{4}-[A-Z2-9]{4}$");
    const string Alfabeto = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sem 0/O, 1/I

    public static string Normalizar(string? codigo) => (codigo ?? "").Trim().ToUpperInvariant();
    /// <summary>Código de parceiro: 3 a 20 letras, números ou hífen. "ENF-" é reservado para códigos de acesso.</summary>
    public static bool CodigoParceiroValido(string? codigo) { var c = Normalizar(codigo); return FormatoParceiro.IsMatch(c) && !c.StartsWith("ENF-"); }
    public static bool PareceVoucher(string? codigo) => FormatoVoucher.IsMatch(Normalizar(codigo));

    public static decimal Percentual(decimal valor, decimal pct) => Math.Round(valor * pct / 100m, 2, MidpointRounding.AwayFromZero);
    public static decimal PrecoComDesconto(decimal preco, decimal descontoPct) => Math.Round(preco - Percentual(preco, descontoPct), 2, MidpointRounding.AwayFromZero);

    /// <summary>Gera a comissão desta mensalidade? (0 meses = enquanto o indicado pagar)</summary>
    public static bool DentroDoLimite(int mensalidadesJaComissionadas, int meses) => meses <= 0 || mensalidadesJaComissionadas < meses;

    /// <summary>"maria.souza@gmail.com" → "ma***@gmail.com"</summary>
    public static string Mascarar(string? email)
    {
        var e = RegrasAcesso.NormalizarEmail(email);
        var i = e.IndexOf('@');
        if (i <= 0) return "***";
        return e[..Math.Min(2, i)] + "***" + e[i..];
    }

    public static string GerarVoucher()
    {
        Span<char> c = stackalloc char[8];
        for (int i = 0; i < 8; i++) c[i] = Alfabeto[RandomNumberGenerator.GetInt32(Alfabeto.Length)];
        return "ENF-" + new string(c[..4]) + "-" + new string(c[4..]);
    }

    /// <summary>Status considerando a data de liberação (pendente vira liberada depois do prazo).</summary>
    public static string StatusAtual(Comissao c, DateTime agoraUtc) => c.Status == "pendente" && c.LiberaEm <= agoraUtc ? "liberada" : c.Status;

    public record Saldo(decimal ALiberar, decimal Disponivel, decimal Pago, decimal ViaSplit);
    public static Saldo SaldoDe(IEnumerable<Comissao> lista, DateTime agoraUtc)
    {
        decimal aLiberar = 0, disp = 0, pago = 0, split = 0;
        foreach (var c in lista)
        {
            switch (StatusAtual(c, agoraUtc))
            {
                case "pendente": aLiberar += c.Valor; break;
                case "liberada": disp += c.Valor; break;
                case "paga": pago += c.Valor; break;
                case "split": split += c.Valor; break;
            }
        }
        return new Saldo(aLiberar, disp, pago, split);
    }
}

/// <summary>Operações do programa de indicação e dos códigos de acesso.</summary>
public class ServicoIndicacao
{
    private readonly BancoEnfCalc _db; private readonly IConfiguration _cfg;
    public ServicoIndicacao(BancoEnfCalc db, IConfiguration cfg) { _db = db; _cfg = cfg; }

    public int DiasLiberacao => _cfg.GetValue("Indicacao:DiasLiberacao", 30);
    public bool SplitHabilitado => _cfg.GetValue("Indicacao:SplitAsaas", false);
    public decimal PrecoMensal => _cfg.GetValue<decimal>("Assinatura:PrecoMensal");

    public async Task<Parceiro?> ParceiroAtivoAsync(string? codigo)
    {
        var c = RegrasIndicacao.Normalizar(codigo);
        if (!RegrasIndicacao.CodigoParceiroValido(c)) return null;
        return await _db.Parceiros.FirstOrDefaultAsync(p => p.Codigo == c && p.Ativo);
    }
    public Task<Parceiro?> ParceiroDoUsuarioAsync(string usuarioId) => _db.Parceiros.FirstOrDefaultAsync(p => p.UsuarioId == usuarioId);

    /// <summary>Liga a conta ao código do parceiro (primeiro código usado vale; só para quem ainda não assinou pelo Asaas).</summary>
    public async Task<(bool ok, string msg)> VincularAsync(Usuario u, string? codigo)
    {
        var c = RegrasIndicacao.Normalizar(codigo);
        if (u.CodigoIndicacao is not null)
            return u.CodigoIndicacao == c ? (true, $"Código {c} já aplicado.") : (false, $"Sua conta já está ligada ao código {u.CodigoIndicacao}.");
        var p = await ParceiroAtivoAsync(c);
        if (p is null) return (false, "Código não encontrado ou inativo.");
        if (p.UsuarioId == u.Id) return (false, "Você não pode usar o seu próprio código.");
        var email = RegrasAcesso.NormalizarEmail(u.Email);
        if (await _db.Assinaturas.AnyAsync(a => a.Email == email && a.Provedor == "asaas"))
            return (false, "O código de indicação vale para novas assinaturas.");
        u.CodigoIndicacao = p.Codigo; u.IndicadoEm = DateTime.UtcNow;
        await _db.SaveChangesAsync();
        return (true, p.DescontoPercentual > 0 ? $"Código {p.Codigo} aplicado: {p.DescontoPercentual:0.##}% de desconto na assinatura." : $"Código {p.Codigo} aplicado.");
    }

    /// <summary>Pagamento confirmado no Asaas: gera a comissão do parceiro que indicou (uma por pagamento).</summary>
    public async Task<Comissao?> RegistrarPagamentoAsync(Usuario u, string pagamentoId, decimal valorBase)
    {
        if (u.CodigoIndicacao is null || pagamentoId.Length == 0 || valorBase <= 0) return null;
        if (await _db.Comissoes.AnyAsync(c => c.PagamentoId == pagamentoId)) return null; // CONFIRMED e RECEIVED do mesmo pagamento
        var p = await _db.Parceiros.FirstOrDefaultAsync(x => x.Codigo == u.CodigoIndicacao);
        if (p is null || p.ComissaoPercentual <= 0) return null;
        var anteriores = await _db.Comissoes.CountAsync(c => c.ParceiroId == p.Id && c.ClienteUsuarioId == u.Id && !c.PagamentoId.StartsWith("estorno:"));
        if (!RegrasIndicacao.DentroDoLimite(anteriores, p.MesesComissao)) return null;
        var agora = DateTime.UtcNow;
        var com = new Comissao
        {
            ParceiroId = p.Id, ClienteUsuarioId = u.Id, ClienteMascarado = RegrasIndicacao.Mascarar(u.Email), PagamentoId = pagamentoId,
            ValorPagamento = valorBase, Percentual = p.ComissaoPercentual, Valor = RegrasIndicacao.Percentual(valorBase, p.ComissaoPercentual),
            Status = u.ComissaoViaSplit ? "split" : "pendente", CriadoEm = agora, LiberaEm = agora.AddDays(DiasLiberacao),
            Descricao = $"Mensalidade {anteriores + 1}"
        };
        _db.Comissoes.Add(com);
        await _db.SaveChangesAsync();
        return com;
    }

    /// <summary>Reembolso ou chargeback: cancela a comissão; se já foi paga, lança um desconto para o próximo pagamento.</summary>
    public async Task EstornarAsync(string pagamentoId)
    {
        var c = await _db.Comissoes.FirstOrDefaultAsync(x => x.PagamentoId == pagamentoId);
        if (c is null || c.Status == "estornada") return;
        if (c.Status == "paga")
        {
            if (!await _db.Comissoes.AnyAsync(x => x.PagamentoId == "estorno:" + pagamentoId))
                _db.Comissoes.Add(new Comissao
                {
                    ParceiroId = c.ParceiroId, ClienteUsuarioId = c.ClienteUsuarioId, ClienteMascarado = c.ClienteMascarado, PagamentoId = "estorno:" + pagamentoId,
                    ValorPagamento = -c.ValorPagamento, Percentual = c.Percentual, Valor = -c.Valor, Status = "liberada", LiberaEm = DateTime.UtcNow, Descricao = "Estorno (reembolso/chargeback)"
                });
        }
        else c.Status = "estornada";
        await _db.SaveChangesAsync();
    }

    /// <summary>Marca como pagas as comissões disponíveis do parceiro (pagamento manual por Pix). Devolve o total.</summary>
    public async Task<(decimal total, int qtd)> PagarAsync(int parceiroId)
    {
        var agora = DateTime.UtcNow;
        var lista = (await _db.Comissoes.Where(c => c.ParceiroId == parceiroId && (c.Status == "pendente" || c.Status == "liberada")).ToListAsync())
            .Where(c => RegrasIndicacao.StatusAtual(c, agora) == "liberada").ToList();
        var total = lista.Sum(c => c.Valor);
        if (lista.Count == 0 || total <= 0) return (0, 0);
        foreach (var c in lista) { c.Status = "paga"; c.PagaEm = agora; }
        await _db.SaveChangesAsync();
        return (total, lista.Count);
    }

    /// <summary>Resgata um código de acesso para o e-mail (uma vez por pessoa).</summary>
    public async Task<(bool ok, string msg)> ResgatarAsync(string email, string? codigo, ServicoAcesso acesso)
    {
        var c = RegrasIndicacao.Normalizar(codigo);
        var e = RegrasAcesso.NormalizarEmail(email);
        var v = await _db.Vouchers.FirstOrDefaultAsync(x => x.Codigo == c);
        var agora = DateTime.UtcNow;
        if (v is null || !v.Ativo) return (false, "Código não encontrado ou inativo.");
        if (v.ExpiraEm is not null && v.ExpiraEm < agora) return (false, "Este código expirou.");
        if (await _db.Resgates.AnyAsync(r => r.VoucherId == v.Id && r.Email == e)) return (false, "Você já usou este código.");
        if (v.Usos >= v.MaxUsos) return (false, "Este código já atingiu o limite de usos.");
        v.Usos++;
        _db.Resgates.Add(new ResgateVoucher { VoucherId = v.Id, Email = e, Em = agora });
        await _db.SaveChangesAsync();
        await acesso.RegistrarAsync(new EventoAcesso("voucher", v.Codigo + ":" + e, e, "ativa", agora.AddDays(v.Dias), "voucher"));
        return (true, $"Código aceito: Premium liberado por {v.Dias} dias.");
    }

    /// <summary>Números do parceiro: indicados, assinantes ativos, saldo e últimas comissões.</summary>
    public async Task<object> PainelAsync(Parceiro p)
    {
        var agora = DateTime.UtcNow;
        var indicados = await _db.Users.Where(u => u.CodigoIndicacao == p.Codigo).Select(u => new { u.Email, u.IndicadoEm }).ToListAsync();
        var emails = indicados.Select(i => i.Email!).ToList();
        var assin = await _db.Assinaturas.Where(a => emails.Contains(a.Email)).ToListAsync();
        var ativos = assin.Where(a => RegrasAcesso.DaAcesso(a, agora)).Select(a => a.Email).ToHashSet();
        var comissoes = await _db.Comissoes.Where(c => c.ParceiroId == p.Id).ToListAsync();
        var s = RegrasIndicacao.SaldoDe(comissoes, agora);
        return new
        {
            codigo = p.Codigo, nome = p.Nome, comissao = p.ComissaoPercentual, desconto = p.DescontoPercentual, meses = p.MesesComissao, ativo = p.Ativo,
            diasLiberacao = DiasLiberacao, split = !string.IsNullOrEmpty(p.AsaasWalletId) && SplitHabilitado,
            precoMensal = PrecoMensal, precoComDesconto = RegrasIndicacao.PrecoComDesconto(PrecoMensal, p.DescontoPercentual),
            indicados = indicados.Count, assinantes = ativos.Count,
            saldo = new { aLiberar = s.ALiberar, disponivel = s.Disponivel, pago = s.Pago, viaSplit = s.ViaSplit },
            ultimosIndicados = indicados.OrderByDescending(i => i.IndicadoEm).Take(30)
                .Select(i => new { cliente = RegrasIndicacao.Mascarar(i.Email), em = i.IndicadoEm, assinante = ativos.Contains(i.Email!) }),
            comissoes = comissoes.OrderByDescending(c => c.CriadoEm).Take(50)
                .Select(c => new { em = c.CriadoEm, cliente = c.ClienteMascarado, valorPagamento = c.ValorPagamento, valor = c.Valor, status = RegrasIndicacao.StatusAtual(c, agora), liberaEm = c.LiberaEm, pagaEm = c.PagaEm, descricao = c.Descricao })
        };
    }
}
