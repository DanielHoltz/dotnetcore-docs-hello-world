using Microsoft.AspNetCore.DataProtection.EntityFrameworkCore;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace EnfCalc.Servidor;

/// <summary>Conta de acesso ao Plantonista. Senha guardada apenas como hash (ASP.NET Core Identity).</summary>
public class Usuario : IdentityUser
{
    public string Nome { get; set; } = "";
    public DateTime CriadoEm { get; set; } = DateTime.UtcNow;
    public DateTime? AceiteTermosEm { get; set; }
    /// <summary>Id do cliente no Asaas (preenchido na primeira assinatura direta).</summary>
    public string? AsaasClienteId { get; set; }
    /// <summary>Código do parceiro que indicou esta conta (primeiro código usado; não muda depois).</summary>
    public string? CodigoIndicacao { get; set; }
    public DateTime? IndicadoEm { get; set; }
    /// <summary>A assinatura no Asaas foi criada com split automático para a carteira do parceiro.</summary>
    public bool ComissaoViaSplit { get; set; }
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

/// <summary>Parceiro do programa de indicação: tem um código próprio, ganha comissão e pode dar desconto a quem usa o código.</summary>
public class Parceiro
{
    public int Id { get; set; }
    /// <summary>Código público, em maiúsculas (ex.: JULIA10).</summary>
    public string Codigo { get; set; } = "";
    /// <summary>Conta do Plantonista do parceiro (ele vê o painel ao entrar).</summary>
    public string UsuarioId { get; set; } = "";
    public string Nome { get; set; } = "";
    /// <summary>% sobre cada pagamento do indicado.</summary>
    public decimal ComissaoPercentual { get; set; }
    /// <summary>% de desconto na mensalidade de quem assina com o código.</summary>
    public decimal DescontoPercentual { get; set; }
    /// <summary>Quantas mensalidades geram comissão (0 = enquanto o indicado pagar).</summary>
    public int MesesComissao { get; set; }
    /// <summary>Carteira Asaas do parceiro, para split automático (opcional).</summary>
    public string? AsaasWalletId { get; set; }
    /// <summary>Chave Pix para pagamento manual da comissão (opcional).</summary>
    public string? ChavePix { get; set; }
    public bool Ativo { get; set; } = true;
    public string? Observacao { get; set; }
    public DateTime CriadoEm { get; set; } = DateTime.UtcNow;
}

/// <summary>Comissão gerada por um pagamento confirmado de um indicado. Valores negativos = estorno descontado.</summary>
public class Comissao
{
    public int Id { get; set; }
    public int ParceiroId { get; set; }
    public string? ClienteUsuarioId { get; set; }
    /// <summary>E-mail mascarado do cliente (o parceiro não vê o e-mail completo).</summary>
    public string ClienteMascarado { get; set; } = "";
    /// <summary>Id do pagamento no Asaas (ou "estorno:id").</summary>
    public string PagamentoId { get; set; } = "";
    public decimal ValorPagamento { get; set; }
    public decimal Percentual { get; set; }
    public decimal Valor { get; set; }
    /// <summary>pendente | liberada | paga | estornada | split</summary>
    public string Status { get; set; } = "pendente";
    public DateTime CriadoEm { get; set; } = DateTime.UtcNow;
    /// <summary>A partir desta data a comissão pode ser paga (prazo de reembolso/chargeback).</summary>
    public DateTime LiberaEm { get; set; }
    public DateTime? PagaEm { get; set; }
    public string Descricao { get; set; } = "";
}

/// <summary>Código de acesso: libera o Premium por alguns dias (cortesia, evento, parceria).</summary>
public class Voucher
{
    public int Id { get; set; }
    public string Codigo { get; set; } = "";
    public int Dias { get; set; }
    public int MaxUsos { get; set; } = 1;
    public int Usos { get; set; }
    /// <summary>Data limite para resgatar (nula = sem limite).</summary>
    public DateTime? ExpiraEm { get; set; }
    public string Descricao { get; set; } = "";
    public bool Ativo { get; set; } = true;
    public DateTime CriadoEm { get; set; } = DateTime.UtcNow;
}

public class ResgateVoucher
{
    public int Id { get; set; }
    public int VoucherId { get; set; }
    public string Email { get; set; } = "";
    public DateTime Em { get; set; } = DateTime.UtcNow;
}

/// <summary>Também guarda as chaves que protegem os cookies de sessão: assim um novo deploy não desconecta todo mundo.</summary>
public class BancoEnfCalc : IdentityDbContext<Usuario>, IDataProtectionKeyContext
{
    public BancoEnfCalc(DbContextOptions<BancoEnfCalc> opcoes) : base(opcoes) { }
    public DbSet<Assinatura> Assinaturas => Set<Assinatura>();
    public DbSet<Parceiro> Parceiros => Set<Parceiro>();
    public DbSet<Comissao> Comissoes => Set<Comissao>();
    public DbSet<Voucher> Vouchers => Set<Voucher>();
    public DbSet<ResgateVoucher> Resgates => Set<ResgateVoucher>();
    public DbSet<DataProtectionKey> DataProtectionKeys { get; set; } = null!;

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
        b.Entity<Usuario>(e => { e.Property(x => x.Nome).HasMaxLength(120); e.Property(x => x.AsaasClienteId).HasMaxLength(60); e.Property(x => x.CodigoIndicacao).HasMaxLength(20); e.HasIndex(x => x.CodigoIndicacao); });
        b.Entity<Parceiro>(e =>
        {
            e.HasIndex(x => x.Codigo).IsUnique(); e.HasIndex(x => x.UsuarioId).IsUnique();
            e.Property(x => x.Codigo).HasMaxLength(20); e.Property(x => x.Nome).HasMaxLength(120);
            e.Property(x => x.AsaasWalletId).HasMaxLength(60); e.Property(x => x.ChavePix).HasMaxLength(140); e.Property(x => x.Observacao).HasMaxLength(300);
        });
        b.Entity<Comissao>(e =>
        {
            e.HasIndex(x => x.PagamentoId).IsUnique(); e.HasIndex(x => x.ParceiroId);
            e.Property(x => x.PagamentoId).HasMaxLength(80); e.Property(x => x.ClienteMascarado).HasMaxLength(120);
            e.Property(x => x.Status).HasMaxLength(20); e.Property(x => x.Descricao).HasMaxLength(120);
        });
        b.Entity<Voucher>(e => { e.HasIndex(x => x.Codigo).IsUnique(); e.Property(x => x.Codigo).HasMaxLength(20); e.Property(x => x.Descricao).HasMaxLength(120); });
        b.Entity<ResgateVoucher>(e => { e.HasIndex(x => new { x.VoucherId, x.Email }).IsUnique(); e.Property(x => x.Email).HasMaxLength(256); });
    }
}
