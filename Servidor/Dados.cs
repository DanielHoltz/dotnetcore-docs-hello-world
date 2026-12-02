using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace EnfCalc.Servidor;

/// <summary>Conta de acesso ao EnfCalc. Senha guardada apenas como hash (ASP.NET Core Identity).</summary>
public class Usuario : IdentityUser
{
    public string Nome { get; set; } = "";
    public DateTime CriadoEm { get; set; } = DateTime.UtcNow;
    public DateTime? AceiteTermosEm { get; set; }
    /// <summary>Id do cliente no Asaas (preenchido na primeira assinatura direta).</summary>
    public string? AsaasClienteId { get; set; }
}

/// <summary>
/// Direito de acesso vindo de uma venda (Hotmart, Kiwify, Asaas, importação manual).
/// Fica ligado ao e-mail da compra: quem se cadastra com o mesmo e-mail recebe o acesso — é assim que
/// os clientes já existentes “migram” sem precisar de senha antiga.
/// </summary>
public class Assinatura
{
    public int Id { get; set; }
    /// <summary>E-mail normalizado (minúsculas, sem espaços).</summary>
    public string Email { get; set; } = "";
    /// <summary>hotmart | kiwify | asaas | manual</summary>
    public string Provedor { get; set; } = "";
    /// <summary>Código da assinatura ou da transação no provedor.</summary>
    public string Referencia { get; set; } = "";
    /// <summary>ativa | atrasada | encerrando | cancelada</summary>
    public string Status { get; set; } = "";
    /// <summary>Fim do período pago (UTC). Nulo = acesso sem prazo (compra vitalícia).</summary>
    public DateTime? ValidoAte { get; set; }
    public string UltimoEvento { get; set; } = "";
    public DateTime AtualizadoEm { get; set; } = DateTime.UtcNow;
}

public class BancoEnfCalc : IdentityDbContext<Usuario>
{
    public BancoEnfCalc(DbContextOptions<BancoEnfCalc> opcoes) : base(opcoes) { }
    public DbSet<Assinatura> Assinaturas => Set<Assinatura>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        base.OnModelCreating(b);
        b.Entity<Assinatura>(e =>
        {
            e.HasIndex(x => new { x.Provedor, x.Referencia }).IsUnique();
            e.HasIndex(x => x.Email);
            e.Property(x => x.Email).HasMaxLength(256);
            e.Property(x => x.Provedor).HasMaxLength(20);
            e.Property(x => x.Referencia).HasMaxLength(120);
            e.Property(x => x.Status).HasMaxLength(20);
            e.Property(x => x.UltimoEvento).HasMaxLength(60);
        });
        b.Entity<Usuario>(e => { e.Property(x => x.Nome).HasMaxLength(120); e.Property(x => x.AsaasClienteId).HasMaxLength(60); });
    }
}
