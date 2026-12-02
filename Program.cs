using System.Threading.RateLimiting;
using EnfCalc.Servidor;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddRazorPages();

// ---------- banco de dados: SQLite por padrão; PostgreSQL em produção (Banco:Provedor = postgres) ----------
var conexao = builder.Configuration.GetConnectionString("EnfCalc") ?? "Data Source=enfcalc.db";
builder.Services.AddDbContext<BancoEnfCalc>(o =>
{
    if (string.Equals(builder.Configuration["Banco:Provedor"], "postgres", StringComparison.OrdinalIgnoreCase)) o.UseNpgsql(conexao);
    else o.UseSqlite(conexao);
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

using (var escopo = app.Services.CreateScope()) escopo.ServiceProvider.GetRequiredService<BancoEnfCalc>().Database.EnsureCreated();

if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Error");
    app.UseHsts();
}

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
