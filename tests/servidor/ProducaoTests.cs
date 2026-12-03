using System.Net;
using EnfCalc.Servidor;
using Xunit;

public class ProducaoTests : IClassFixture<Fabrica>
{
    private readonly Fabrica _f;
    public ProducaoTests(Fabrica f) { _f = f; }

    [Fact]
    public void Banco_padrao_e_sqlite()
    {
        Assert.Equal(("Data Source=enfcalc.db", false), ConfigBanco.Resolver(null, null));
        Assert.Equal(("Data Source=x.db", false), ConfigBanco.Resolver("Data Source=x.db", null));
    }

    [Fact]
    public void Url_da_hospedagem_vira_conexao_postgres()
    {
        var (c, pg) = ConfigBanco.Resolver("postgres://plant:s%40nha@dpg-abc.oregon-postgres.render.com:5433/plantonista", null);
        Assert.True(pg);
        Assert.Equal("Host=dpg-abc.oregon-postgres.render.com;Port=5433;Database=plantonista;Username=plant;Password=s@nha;SSL Mode=Require", c);
        // conexão interna (host sem ponto), sem porta: sem TLS obrigatório
        Assert.Equal("Host=dpg-abc;Port=5432;Database=db;Username=u;Password=p", ConfigBanco.Resolver("postgresql://u:p@dpg-abc/db", null).Conexao);
        Assert.EndsWith("SSL Mode=disable", ConfigBanco.Resolver("postgres://u:p@h.x/db?sslmode=disable", null).Conexao);
    }

    [Fact]
    public void Conexao_no_formato_npgsql_e_detectada()
    {
        Assert.True(ConfigBanco.Resolver("Host=localhost;Database=d;Username=u;Password=p", null).Postgres);
        Assert.True(ConfigBanco.Resolver("Server=x", "postgres").Postgres);
    }

    [Fact]
    public async Task Saude_responde()
    {
        var r = await _f.CreateClient(new() { BaseAddress = new Uri("https://localhost") }).GetAsync("/saude");
        Assert.Equal(HttpStatusCode.OK, r.StatusCode);
    }
}

public class NeonTests
{
    [Fact]
    public void Url_do_neon_funciona()
    {
        var (c, pg) = ConfigBanco.Resolver("postgresql://neondb_owner:abc123@ep-cool-name-a1b2c3-pooler.sa-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require", null);
        Assert.True(pg);
        Assert.Equal("Host=ep-cool-name-a1b2c3-pooler.sa-east-1.aws.neon.tech;Port=5432;Database=neondb;Username=neondb_owner;Password=abc123;SSL Mode=require", c);
    }
}
