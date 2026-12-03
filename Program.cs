using System.Threading.RateLimiting;
using EnfCalc.Servidor;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

// Hospedagens como Render, Railway e Fly informam a porta na variável PORT.
var porta = Environment.GetEnvironmentVariable("PORT");
if (!string.IsNullOrWhiteSpace(porta) && string.IsNullOrEmpty(builder.Configuration["ASPNETCORE_URLS"]) && string.IsNullOrEmpty(builder.Configuration["urls"]))
    builder.WebHost.UseUrls("http://0.0.0.0:" + porta.Trim());

builder.Services.AddRazorPages();

// ---------- banco de dados: SQLite por padrão; PostgreSQL em produção (Banco:Provedor = postgres) ----------
// Aceita também o formato de URL das hospedagens (postgres://usuario:senha@host:porta/banco).
var (conexao, usarPostgres) = ConfigBanco.Resolver(builder.Configuration.GetConnectionString("EnfCalc"), builder.Configuration["Banco:Provedor"]);
builder.Services.AddDbContext<BancoEnfCalc>(o =>
{
    if (usarPostgres) o.UseNpgsql(conexao);
    else o.UseSqlite(conexao);
});
// Chaves dos cookies guardadas no banco (sem isso, cada deploy desconectaria todos e invalidaria links de "Esqueci a senha").
builder.Services.AddDataProtection().SetApplicationName("Plantonista").PersistKeysToDbContext<BancoEnfCalc>();

// Atrás do proxy da hospedagem: usa o IP real do cliente (limite de tentativas) e o https original (sem laço de redirecionamento).
var atrasDeProxy = builder.Configuration.GetValue("Proxy:Ativo", !builder.Environment.IsDevelopment());
builder.Services.Configure<ForwardedHeadersOptions>(o =>
{
    o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    o.ForwardLimit = builder.Configuration.GetValue("Proxy:Saltos", 1);
    o.KnownNetworks.Clear(); o.KnownProxies.Clear();
});

// ---------- contas (senha guardada só como hash) ----------
builder.Services.AddIdentityCore<Usuario>(o =>
{
    o.User.RequireUniqueEmail = true;
    o.Password.RequiredLength = 8;
    o.Password.RequireDigit = false; o.Password.RequireUppercase = false; o.Password.RequireLowercase = false; o.Password.RequireNonAlphanumeric = false;
    o.Lockout.MaxFailedAccessAttempts = 5;
    o.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
})
.AddSignInManager()
.AddEntityFrameworkStores<BancoEnfCalc>()
.AddDefaultTokenProviders();

builder.Services.AddAuthentication(IdentityConstants.ApplicationScheme).AddIdentityCookies(c => c.ApplicationCookie!.Configure(o =>
{
    o.Cookie.Name = "enfcalc.sessao";
    o.Cookie.HttpOnly = true;
    o.Cookie.SameSite = SameSiteMode.Strict;
    o.Cookie.SecurePolicy = builder.Environment.IsDevelopment() ? CookieSecurePolicy.SameAsRequest : CookieSecurePolicy.Always;
    o.ExpireTimeSpan = TimeSpan.FromDays(30);
    o.SlidingExpiration = true;
    // API: responder 401/403 em vez de redirecionar para página de login
    o.Events.OnRedirectToLogin = ctx => { ctx.Response.StatusCode = StatusCodes.Status401Unauthorized; return Task.CompletedTask; };
    o.Events.OnRedirectToAccessDenied = ctx => { ctx.Response.StatusCode = StatusCodes.Status403Forbidden; return Task.CompletedTask; };
}));
builder.Services.AddAuthorization();

builder.Services.AddScoped<ServicoAcesso>();
builder.Services.AddScoped<ServicoIndicacao>();
builder.Services.AddSingleton<IEnvioEmail, EnvioEmail>();
builder.Services.AddHttpClient<AsaasCliente>();
builder.Services.AddHttpClient<RevenueCatCliente>();

// ---------- limite de tentativas (força bruta) ----------
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.AddPolicy("conta", ctx => RateLimitPartition.GetFixedWindowLimiter(ctx.Connection.RemoteIpAddress?.ToString() ?? "?",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = builder.Configuration.GetValue("Seguranca:LimitePorMinuto", 20), Window = TimeSpan.FromMinutes(1) }));
});

var app = builder.Build();
if (atrasDeProxy) app.UseForwardedHeaders();

using (var escopo = app.Services.CreateScope()) escopo.ServiceProvider.GetRequiredService<BancoEnfCalc>().Database.EnsureCreated();

if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Error");
    app.UseHsts();
}

// Verificação de saúde para a hospedagem (testa também o banco).
app.MapGet("/saude", async (BancoEnfCalc db) => await db.Database.CanConnectAsync() ? Results.Ok(new { ok = true }) : Results.StatusCode(503));

app.UseHttpsRedirection();
// Serve /enfermagem/index.html para /enfermagem/ e o manifesto do PWA com o MIME correto
app.UseDefaultFiles();
var contentTypes = new Microsoft.AspNetCore.StaticFiles.FileExtensionContentTypeProvider();
contentTypes.Mappings[".webmanifest"] = "application/manifest+json";
app.UseStaticFiles(new StaticFileOptions { ContentTypeProvider = contentTypes });

app.UseRouting();
app.UseRateLimiter();

// CSRF: chamadas que alteram dados na conta/admin exigem o cabeçalho X-EnfCalc (sites de terceiros não conseguem enviá-lo sem CORS).
// Os webhooks não precisam: são autenticados pelo token de cada provedor.
app.Use(async (ctx, next) =>
{
    var p = ctx.Request.Path;
    if ((p.StartsWithSegments("/api/conta") || p.StartsWithSegments("/api/admin")) && !HttpMethods.IsGet(ctx.Request.Method) && ctx.Request.Headers["X-EnfCalc"] != "1")
    {
        ctx.Response.StatusCode = StatusCodes.Status400BadRequest;
        await ctx.Response.WriteAsJsonAsync(new { erros = new[] { "Requisição inválida." } });
        return;
    }
    await next();
});

app.UseAuthentication();
app.UseAuthorization();

ContaApi.Mapear(app);
Webhooks.Mapear(app);
AdminApi.Mapear(app);
RevenueCat.Mapear(app);
app.MapRazorPages();

app.Run();

public partial class Program { }
