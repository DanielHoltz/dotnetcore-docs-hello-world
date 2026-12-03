using System.Text;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace EnfCalc.Servidor;

public record ParceiroReq(string? Codigo, string? Email, decimal? Comissao, decimal? Desconto, int? Meses, string? ChavePix, string? WalletId, bool? Ativo, string? Observacao);
public record IdReq(int Id);
public record LiberarReq(string? Email, int Dias, string? Motivo);
public record VouchersReq(int Quantidade, int Dias, int MaxUsos, DateTime? ExpiraEm, string? Descricao);
public record CodigoReq(string? Codigo);

/// <summary>Painel do administrador: parceiros e comissões, liberação de acesso e códigos de acesso.</summary>
public static class AdminApi
{
    /// <summary>Administrador = e-mail listado em Admin:Emails, com e-mail confirmado (redefinição de senha pelo link enviado ao e-mail).</summary>
    public static bool EhAdmin(Usuario? u, IConfiguration cfg)
    {
        if (u?.Email is null) return false;
        var lista = (cfg["Admin:Emails"] ?? "").Split(new[] { ',', ';', ' ' }, StringSplitOptions.RemoveEmptyEntries).Select(RegrasAcesso.NormalizarEmail);
        return lista.Contains(RegrasAcesso.NormalizarEmail(u.Email)) && (u.EmailConfirmed || !cfg.GetValue("Admin:ExigirEmailConfirmado", true));
    }

    public static async Task<bool> AutorizadoAsync(HttpContext ctx)
    {
        var cfg = ctx.RequestServices.GetRequiredService<IConfiguration>();
        if (Webhooks.IgualSeguro(ctx.Request.Headers["X-Admin-Chave"].FirstOrDefault(), cfg["Admin:Chave"])) return true;
        var um = ctx.RequestServices.GetRequiredService<UserManager<Usuario>>();
        return EhAdmin(await um.GetUserAsync(ctx.User), cfg);
    }

    static IResult Erro(string msg) => Results.BadRequest(new { erros = new[] { msg } });
    static string Csv(string? s) { s ??= ""; return s.IndexOfAny(new[] { ',', ';', '"', '\n' }) >= 0 ? "\"" + s.Replace("\"", "\"\"") + "\"" : s; }

    public static void Mapear(WebApplication app)
    {
        var g = app.MapGroup("/api/admin").RequireRateLimiting("conta").AddEndpointFilter(async (ctx, next) =>
            await AutorizadoAsync(ctx.HttpContext) ? await next(ctx) : Results.Json(new { erros = new[] { "Acesso restrito ao administrador." } }, statusCode: 403));

        // ---------- visão geral ----------
        g.MapGet("/resumo", async (BancoEnfCalc db) =>
        {
            var agora = DateTime.UtcNow;
            var assin = await db.Assinaturas.ToListAsync();
            var com = await db.Comissoes.ToListAsync();
            var s = RegrasIndicacao.SaldoDe(com, agora);
            return Results.Ok(new
            {
                contas = await db.Users.CountAsync(),
                premium = assin.Where(a => RegrasAcesso.DaAcesso(a, agora)).Select(a => a.Email).Distinct().Count(),
                porProvedor = assin.Where(a => RegrasAcesso.DaAcesso(a, agora)).GroupBy(a => a.Provedor).ToDictionary(x => x.Key, x => x.Select(a => a.Email).Distinct().Count()),
                indicados = await db.Users.CountAsync(u => u.CodigoIndicacao != null),
                parceiros = await db.Parceiros.CountAsync(p => p.Ativo),
                comissoes = new { aLiberar = s.ALiberar, disponivel = s.Disponivel, pago = s.Pago, viaSplit = s.ViaSplit },
                vouchersAtivos = await db.Vouchers.CountAsync(v => v.Ativo)
            });
        });

        // ---------- parceiros ----------
        g.MapGet("/parceiros", async (BancoEnfCalc db) =>
        {
            var agora = DateTime.UtcNow;
            var ps = await db.Parceiros.OrderBy(p => p.Codigo).ToListAsync();
            var com = await db.Comissoes.ToListAsync();
            var usuarios = await db.Users.Select(u => new { u.Id, u.Email, u.CodigoIndicacao }).ToListAsync();
            var assin = await db.Assinaturas.ToListAsync();
            var ativos = assin.Where(a => RegrasAcesso.DaAcesso(a, agora)).Select(a => a.Email).ToHashSet();
            return Results.Ok(ps.Select(p =>
            {
                var s = RegrasIndicacao.SaldoDe(com.Where(c => c.ParceiroId == p.Id), agora);
                var ind = usuarios.Where(u => u.CodigoIndicacao == p.Codigo).ToList();
                return new
                {
                    p.Id, p.Codigo, p.Nome, email = usuarios.FirstOrDefault(u => u.Id == p.UsuarioId)?.Email, comissao = p.ComissaoPercentual, desconto = p.DescontoPercentual,
                    meses = p.MesesComissao, chavePix = p.ChavePix, walletId = p.AsaasWalletId, p.Ativo, p.Observacao, p.CriadoEm,
                    indicados = ind.Count, assinantes = ind.Count(u => ativos.Contains(u.Email!)),
                    saldo = new { aLiberar = s.ALiberar, disponivel = s.Disponivel, pago = s.Pago, viaSplit = s.ViaSplit }
                };
            }));
        });

        // cria ou atualiza pelo código
        g.MapPost("/parceiros", async (ParceiroReq r, BancoEnfCalc db, UserManager<Usuario> um, IConfiguration cfg) =>
        {
            var codigo = RegrasIndicacao.Normalizar(r.Codigo);
            if (!RegrasIndicacao.CodigoParceiroValido(codigo)) return Erro("Código inválido: use de 3 a 20 letras, números ou hífen (sem começar com ENF-).");
            var com = r.Comissao ?? cfg.GetValue<decimal>("Indicacao:ComissaoPadrao", 30);
            var desc = r.Desconto ?? cfg.GetValue<decimal>("Indicacao:DescontoPadrao", 10);
            var meses = r.Meses ?? 0;
            if (com is < 0 or > 90 || desc is < 0 or > 90 || meses is < 0 or > 120) return Erro("Comissão e desconto entre 0 e 90%; meses entre 0 e 120.");
            if (await db.Vouchers.AnyAsync(v => v.Codigo == codigo)) return Erro("Este código já é usado por um código de acesso.");
            var p = await db.Parceiros.FirstOrDefaultAsync(x => x.Codigo == codigo);
            if (p is null)
            {
                var u = await um.FindByEmailAsync(RegrasAcesso.NormalizarEmail(r.Email));
                if (u is null) return Erro("Não há conta com este e-mail. Peça ao parceiro para criar a conta no Plantonista primeiro.");
                if (await db.Parceiros.AnyAsync(x => x.UsuarioId == u.Id)) return Erro("Esta conta já tem um código de parceiro.");
                p = new Parceiro { Codigo = codigo, UsuarioId = u.Id, Nome = u.Nome };
                db.Parceiros.Add(p);
            }
            p.ComissaoPercentual = com; p.DescontoPercentual = desc; p.MesesComissao = meses;
            p.ChavePix = string.IsNullOrWhiteSpace(r.ChavePix) ? null : r.ChavePix.Trim();
            p.AsaasWalletId = string.IsNullOrWhiteSpace(r.WalletId) ? null : r.WalletId.Trim();
            p.Ativo = r.Ativo ?? true;
            p.Observacao = string.IsNullOrWhiteSpace(r.Observacao) ? null : r.Observacao.Trim();
            await db.SaveChangesAsync();
            return Results.Ok(new { ok = true, p.Id, p.Codigo });
        });

        // ---------- comissões ----------
        g.MapGet("/comissoes", async (int? parceiro, string? status, BancoEnfCalc db) =>
        {
            var agora = DateTime.UtcNow;
            var ps = await db.Parceiros.ToDictionaryAsync(p => p.Id, p => p.Codigo);
            var q = db.Comissoes.AsQueryable();
            if (parceiro is not null) q = q.Where(c => c.ParceiroId == parceiro);
            var lista = (await q.ToListAsync()).Select(c => new
            {
                c.Id, parceiro = ps.GetValueOrDefault(c.ParceiroId), c.ParceiroId, em = c.CriadoEm, cliente = c.ClienteMascarado, c.PagamentoId,
                valorPagamento = c.ValorPagamento, c.Percentual, valor = c.Valor, status = RegrasIndicacao.StatusAtual(c, agora), liberaEm = c.LiberaEm, pagaEm = c.PagaEm, c.Descricao
            });
            if (!string.IsNullOrEmpty(status)) lista = lista.Where(c => c.status == status);
            return Results.Ok(lista.OrderByDescending(c => c.em).Take(500));
        });

        g.MapGet("/comissoes.csv", async (BancoEnfCalc db) =>
        {
            var agora = DateTime.UtcNow;
            var ps = await db.Parceiros.ToDictionaryAsync(p => p.Id);
            var sb = new StringBuilder("data;parceiro;nome;chave_pix;cliente;pagamento;valor_pagamento;percentual;comissao;status;libera_em;paga_em;descricao\n");
            foreach (var c in (await db.Comissoes.ToListAsync()).OrderBy(c => c.CriadoEm))
            {
                var p = ps.GetValueOrDefault(c.ParceiroId);
                var br = System.Globalization.CultureInfo.GetCultureInfo("pt-BR");
                sb.AppendJoin(';', c.CriadoEm.ToString("yyyy-MM-dd"), Csv(p?.Codigo), Csv(p?.Nome), Csv(p?.ChavePix), Csv(c.ClienteMascarado), Csv(c.PagamentoId),
                    c.ValorPagamento.ToString("0.00", br), c.Percentual.ToString("0.##", br), c.Valor.ToString("0.00", br), RegrasIndicacao.StatusAtual(c, agora),
                    c.LiberaEm.ToString("yyyy-MM-dd"), c.PagaEm?.ToString("yyyy-MM-dd") ?? "", Csv(c.Descricao)).Append('\n');
            }
            return Results.File(Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray(), "text/csv; charset=utf-8", "comissoes-enfcalc.csv");
        });

        // marca como pagas as comissões disponíveis do parceiro (depois de fazer o Pix)
        g.MapPost("/comissoes/pagar", async (IdReq r, ServicoIndicacao ind) =>
        {
            var (total, qtd) = await ind.PagarAsync(r.Id);
            return qtd == 0 ? Erro("Não há saldo disponível para pagar a este parceiro.") : Results.Ok(new { total, quantidade = qtd });
        });

        // ---------- liberar acesso (cortesia) ----------
        g.MapGet("/acessos", async (BancoEnfCalc db) =>
        {
            var agora = DateTime.UtcNow;
            var l = await db.Assinaturas.Where(a => a.Provedor == "cortesia" || a.Provedor == "manual" || a.Provedor == "voucher").ToListAsync();
            return Results.Ok(l.OrderByDescending(a => a.AtualizadoEm).Take(300).Select(a => new { a.Email, a.Provedor, a.Status, a.ValidoAte, ativo = RegrasAcesso.DaAcesso(a, agora), motivo = a.UltimoEvento, a.AtualizadoEm }));
        });

        g.MapPost("/acessos/liberar", async (LiberarReq r, ServicoAcesso acesso) =>
        {
            var e = RegrasAcesso.NormalizarEmail(r.Email);
            if (!e.Contains('@') || e.Length > 256) return Erro("E-mail inválido.");
            if (r.Dias is < 0 or > 3650) return Erro("Dias entre 0 (sem prazo) e 3650.");
            var motivo = (r.Motivo ?? "").Trim();
            var a = await acesso.RegistrarAsync(new EventoAcesso("cortesia", "cortesia:" + e, e, "ativa", r.Dias == 0 ? null : DateTime.UtcNow.AddDays(r.Dias), motivo.Length > 0 ? motivo : "cortesia"));
            return Results.Ok(new { ok = true, a.Email, a.ValidoAte });
        });

        g.MapPost("/acessos/revogar", async (LiberarReq r, BancoEnfCalc db, ServicoAcesso acesso) =>
        {
            var e = RegrasAcesso.NormalizarEmail(r.Email);
            var lista = await db.Assinaturas.Where(a => a.Email == e && (a.Provedor == "cortesia" || a.Provedor == "voucher" || a.Provedor == "manual")).ToListAsync();
            if (lista.Count == 0) return Erro("Nenhum acesso liberado manualmente para este e-mail.");
            foreach (var a in lista) await acesso.RegistrarAsync(new EventoAcesso(a.Provedor, a.Referencia, e, "cancelada", null, "revogado"));
            return Results.Ok(new { ok = true, revogados = lista.Count });
        });

        // ---------- códigos de acesso (vouchers) ----------
        g.MapGet("/vouchers", async (BancoEnfCalc db) =>
            Results.Ok((await db.Vouchers.ToListAsync()).OrderByDescending(v => v.CriadoEm).Take(500)
                .Select(v => new { v.Codigo, v.Dias, v.MaxUsos, v.Usos, v.ExpiraEm, v.Descricao, v.Ativo, v.CriadoEm })));

        g.MapPost("/vouchers", async (VouchersReq r, BancoEnfCalc db) =>
        {
            if (r.Quantidade is < 1 or > 200) return Erro("Gere de 1 a 200 códigos por vez.");
            if (r.Dias is < 1 or > 3650) return Erro("Dias de acesso entre 1 e 3650.");
            if (r.MaxUsos is < 1 or > 10000) return Erro("Usos por código entre 1 e 10.000.");
            var desc = (r.Descricao ?? "").Trim(); if (desc.Length > 120) desc = desc[..120];
            var existentes = (await db.Vouchers.Select(v => v.Codigo).ToListAsync()).ToHashSet();
            var novos = new List<string>();
            while (novos.Count < r.Quantidade)
            {
                var c = RegrasIndicacao.GerarVoucher();
                if (existentes.Add(c)) novos.Add(c);
            }
            DateTime? expira = r.ExpiraEm is null ? null : DateTime.SpecifyKind(r.ExpiraEm.Value.Date.AddDays(1).AddSeconds(-1), DateTimeKind.Utc);
            foreach (var c in novos) db.Vouchers.Add(new Voucher { Codigo = c, Dias = r.Dias, MaxUsos = r.MaxUsos, ExpiraEm = expira, Descricao = desc });
            await db.SaveChangesAsync();
            return Results.Ok(new { codigos = novos });
        });

        g.MapPost("/vouchers/desativar", async (CodigoReq r, BancoEnfCalc db) =>
        {
            var v = await db.Vouchers.FirstOrDefaultAsync(x => x.Codigo == RegrasIndicacao.Normalizar(r.Codigo));
            if (v is null) return Erro("Código não encontrado.");
            v.Ativo = false; await db.SaveChangesAsync();
            return Results.Ok(new { ok = true });
        });

        // ---------- importação de clientes que já compraram fora (planilha da Hotmart/Kiwify/Eduzz) ----------
        g.MapPost("/importar", async (HttpRequest req, ServicoAcesso acesso) =>
        {
            using var leitor = new StreamReader(req.Body);
            var (eventos, erros) = Webhooks.ImportarCsv(await leitor.ReadToEndAsync());
            foreach (var ev in eventos) await acesso.RegistrarAsync(ev);
            return Results.Ok(new { importados = eventos.Count, erros });
        });
    }
}
