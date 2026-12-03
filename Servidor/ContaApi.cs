using System.Security.Claims;
using Microsoft.AspNetCore.Identity;

namespace EnfCalc.Servidor;

public record CadastroReq(string? Nome, string? Email, string? Senha, bool Aceite, string? Ref = null);
public record EntrarReq(string? Email, string? Senha, bool Lembrar = true);
public record EmailReq(string? Email);
public record RedefinirReq(string? Email, string? Token, string? Senha);
public record SenhaReq(string? Senha);
public record AssinarReq(string? Cpf, string? Forma, string? Codigo = null);

public static class ContaApi
{
    static object Erros(IdentityResult r) => new { erros = r.Errors.Select(e => Traduzir(e.Code, e.Description)).ToArray() };
    static string Traduzir(string codigo, string padrao) => codigo switch
    {
        "DuplicateUserName" or "DuplicateEmail" => "Já existe uma conta com este e-mail. Use “Entrar” ou “Esqueci a senha”.",
        "PasswordTooShort" => "A senha precisa ter pelo menos 8 caracteres.",
        "InvalidEmail" => "E-mail inválido.",
        "InvalidToken" => "Link de redefinição inválido ou expirado. Peça um novo.",
        _ => padrao
    };

    static async Task<object> Resumo(Usuario u, ServicoAcesso acesso, ServicoIndicacao ind, IConfiguration cfg)
    {
        var p = await acesso.PlanoAsync(u.Email!);
        var parceiro = await ind.ParceiroDoUsuarioAsync(u.Id);
        var indicador = u.CodigoIndicacao is null ? null : await ind.ParceiroAtivoAsync(u.CodigoIndicacao);
        return new
        {
            id = u.Id, nome = u.Nome, email = u.Email, plano = p.Nivel, validoAte = p.ValidoAte, provedor = p.Provedor, status = p.Status, verificadoEm = DateTime.UtcNow,
            admin = AdminApi.EhAdmin(u, cfg), parceiro = parceiro?.Ativo == true ? parceiro.Codigo : null,
            indicacao = u.CodigoIndicacao, desconto = indicador?.DescontoPercentual ?? 0
        };
    }

    public static void Mapear(WebApplication app)
    {
        var g = app.MapGroup("/api/conta").RequireRateLimiting("conta");

        g.MapGet("/status", (IConfiguration cfg, AsaasCliente asaas, RevenueCatCliente rc) => Results.Ok(new
        {
            contas = true, assinaturaDireta = asaas.Configurado, lojas = rc.Configurado,
            precoMensal = cfg.GetValue<decimal>("Assinatura:PrecoMensal"),
            linkHotmart = cfg["Hotmart:LinkCompra"], linkKiwify = cfg["Kiwify:LinkCompra"]
        }));

        g.MapPost("/cadastrar", async (CadastroReq r, UserManager<Usuario> um, SignInManager<Usuario> sm, ServicoAcesso acesso, ServicoIndicacao ind, IConfiguration cfg) =>
        {
            if (!r.Aceite) return Results.BadRequest(new { erros = new[] { "É preciso aceitar os termos de uso e a política de privacidade." } });
            var email = RegrasAcesso.NormalizarEmail(r.Email);
            var nome = (r.Nome ?? "").Trim();
            if (nome.Length is < 2 or > 120) return Results.BadRequest(new { erros = new[] { "Informe seu nome." } });
            var u = new Usuario { UserName = email, Email = email, Nome = nome, AceiteTermosEm = DateTime.UtcNow };
            var res = await um.CreateAsync(u, r.Senha ?? "");
            if (!res.Succeeded) return Results.BadRequest(Erros(res));
            if (!string.IsNullOrWhiteSpace(r.Ref)) await ind.VincularAsync(u, r.Ref); // código inválido não impede o cadastro
            await sm.SignInAsync(u, isPersistent: true);
            return Results.Ok(await Resumo(u, acesso, ind, cfg));
        });

        g.MapPost("/entrar", async (EntrarReq r, UserManager<Usuario> um, SignInManager<Usuario> sm, ServicoAcesso acesso, ServicoIndicacao ind, IConfiguration cfg) =>
        {
            var u = await um.FindByEmailAsync(RegrasAcesso.NormalizarEmail(r.Email));
            if (u is null) return Results.BadRequest(new { erros = new[] { "E-mail ou senha incorretos." } });
            var res = await sm.PasswordSignInAsync(u, r.Senha ?? "", r.Lembrar, lockoutOnFailure: true);
            if (res.IsLockedOut) return Results.BadRequest(new { erros = new[] { "Muitas tentativas. Aguarde 15 minutos ou redefina a senha." } });
            if (!res.Succeeded) return Results.BadRequest(new { erros = new[] { "E-mail ou senha incorretos." } });
            return Results.Ok(await Resumo(u, acesso, ind, cfg));
        });

        g.MapPost("/sair", async (SignInManager<Usuario> sm) => { await sm.SignOutAsync(); return Results.Ok(new { ok = true }); });

        g.MapGet("/eu", async (ClaimsPrincipal p, UserManager<Usuario> um, ServicoAcesso acesso, ServicoIndicacao ind, IConfiguration cfg) =>
        {
            var u = await um.GetUserAsync(p);
            return u is null ? Results.Unauthorized() : Results.Ok(await Resumo(u, acesso, ind, cfg));
        });

        // sempre responde igual, exista ou não a conta (não revela quem é cliente)
        g.MapPost("/esqueci", async (EmailReq r, HttpRequest req, UserManager<Usuario> um, IEnvioEmail email, IConfiguration cfg) =>
        {
            var u = await um.FindByEmailAsync(RegrasAcesso.NormalizarEmail(r.Email));
            if (u is not null)
            {
                var token = await um.GeneratePasswordResetTokenAsync(u);
                var baseUrl = cfg["App:UrlBase"] ?? $"{req.Scheme}://{req.Host}";
                var link = $"{baseUrl.TrimEnd('/')}/enfermagem/#/conta/redefinir?email={Uri.EscapeDataString(u.Email!)}&token={Uri.EscapeDataString(token)}";
                await email.EnviarAsync(u.Email!, "Plantonista — redefinir senha",
                    $"Olá, {u.Nome}!\n\nPara criar uma nova senha, abra o link abaixo (válido por tempo limitado):\n{link}\n\nSe você não pediu, ignore esta mensagem.");
            }
            return Results.Ok(new { ok = true });
        });

        g.MapPost("/redefinir", async (RedefinirReq r, UserManager<Usuario> um) =>
        {
            var u = await um.FindByEmailAsync(RegrasAcesso.NormalizarEmail(r.Email));
            if (u is null) return Results.BadRequest(new { erros = new[] { "Link de redefinição inválido ou expirado. Peça um novo." } });
            var res = await um.ResetPasswordAsync(u, r.Token ?? "", r.Senha ?? "");
            if (!res.Succeeded) return Results.BadRequest(Erros(res));
            await um.SetLockoutEndDateAsync(u, null);
            if (!u.EmailConfirmed) { u.EmailConfirmed = true; await um.UpdateAsync(u); } // o link chegou ao e-mail: confirma a posse
            return Results.Ok(new { ok = true });
        });

        // LGPD: excluir a conta e os dados pessoais (exige a senha)
        g.MapPost("/excluir", async (SenhaReq r, ClaimsPrincipal p, UserManager<Usuario> um, SignInManager<Usuario> sm) =>
        {
            var u = await um.GetUserAsync(p);
            if (u is null) return Results.Unauthorized();
            if (!await um.CheckPasswordAsync(u, r.Senha ?? "")) return Results.BadRequest(new { erros = new[] { "Senha incorreta." } });
            await sm.SignOutAsync();
            await um.DeleteAsync(u);
            return Results.Ok(new { ok = true });
        });

        // ---------- programa de indicação e códigos de acesso ----------
        // consulta pública de um código de parceiro (para mostrar o desconto antes de assinar)
        g.MapGet("/indicacao/{codigo}", async (string codigo, ServicoIndicacao ind) =>
        {
            var p = await ind.ParceiroAtivoAsync(codigo);
            if (p is null) return Results.NotFound(new { erros = new[] { "Código não encontrado ou inativo." } });
            return Results.Ok(new { codigo = p.Codigo, parceiro = p.Nome.Split(' ')[0], desconto = p.DescontoPercentual, precoMensal = ind.PrecoMensal, precoComDesconto = RegrasIndicacao.PrecoComDesconto(ind.PrecoMensal, p.DescontoPercentual) });
        });

        // aplica um código: de acesso (libera dias de Premium) ou de parceiro (indicação + desconto)
        g.MapPost("/codigo", async (CodigoReq r, ClaimsPrincipal p, UserManager<Usuario> um, ServicoAcesso acesso, ServicoIndicacao ind, IConfiguration cfg) =>
        {
            var u = await um.GetUserAsync(p);
            if (u is null) return Results.Unauthorized();
            var c = RegrasIndicacao.Normalizar(r.Codigo);
            if (c.Length == 0) return Results.BadRequest(new { erros = new[] { "Informe o código." } });
            var (ok, msg) = RegrasIndicacao.PareceVoucher(c) ? await ind.ResgatarAsync(u.Email!, c, acesso) : await ind.VincularAsync(u, c);
            if (!ok) return Results.BadRequest(new { erros = new[] { msg } });
            return Results.Ok(new { mensagem = msg, conta = await Resumo(u, acesso, ind, cfg) });
        });

        // painel do parceiro (quem tem código de indicação)
        g.MapGet("/parceiro", async (ClaimsPrincipal p, UserManager<Usuario> um, ServicoIndicacao ind) =>
        {
            var u = await um.GetUserAsync(p);
            if (u is null) return Results.Unauthorized();
            var par = await ind.ParceiroDoUsuarioAsync(u.Id);
            return par is null ? Results.NotFound(new { erros = new[] { "Você ainda não participa do programa de indicação." } }) : Results.Ok(await ind.PainelAsync(par));
        });

        // assinatura direta pelo Asaas (Pix, cartão ou boleto)
        g.MapPost("/assinar", async (AssinarReq r, ClaimsPrincipal p, UserManager<Usuario> um, AsaasCliente asaas, ServicoIndicacao ind, IConfiguration cfg, ILoggerFactory lf) =>
        {
            var u = await um.GetUserAsync(p);
            if (u is null) return Results.Unauthorized();
            if (!asaas.Configurado) return Results.Problem("Assinatura direta ainda não configurada.", statusCode: 503);
            if (!string.IsNullOrWhiteSpace(r.Codigo) && u.CodigoIndicacao is null)
            {
                var (ok, msg) = await ind.VincularAsync(u, r.Codigo);
                if (!ok) return Results.BadRequest(new { erros = new[] { msg } });
            }
            var parceiro = u.CodigoIndicacao is null ? null : await ind.ParceiroAtivoAsync(u.CodigoIndicacao);
            var valor = RegrasIndicacao.PrecoComDesconto(ind.PrecoMensal, parceiro?.DescontoPercentual ?? 0);
            var split = parceiro is not null && ind.SplitHabilitado && !string.IsNullOrEmpty(parceiro.AsaasWalletId) && parceiro.ComissaoPercentual > 0;
            var forma = (r.Forma ?? "UNDEFINED").ToUpperInvariant();
            if (forma is not ("PIX" or "CREDIT_CARD" or "BOLETO" or "UNDEFINED")) forma = "UNDEFINED";
            try
            {
                if (u.AsaasClienteId is null)
                {
                    if (!Cpf.Valido(r.Cpf)) return Results.BadRequest(new { erros = new[] { "CPF inválido (obrigatório para emitir a cobrança)." } });
                    u.AsaasClienteId = await asaas.CriarClienteAsync(u.Nome, u.Email!, new string(r.Cpf!.Where(char.IsDigit).ToArray()));
                    await um.UpdateAsync(u);
                }
                var url = await asaas.CriarAssinaturaAsync(u.AsaasClienteId, forma, valor, split ? parceiro!.AsaasWalletId : null, parceiro?.ComissaoPercentual ?? 0);
                if (split != u.ComissaoViaSplit) { u.ComissaoViaSplit = split; await um.UpdateAsync(u); }
                return Results.Ok(new { url });
            }
            catch (Exception e)
            {
                lf.CreateLogger("Asaas").LogError(e, "Falha ao criar assinatura");
                return Results.BadRequest(new { erros = new[] { "Não foi possível gerar a cobrança agora. Tente novamente em instantes." } });
            }
        });
    }
}
