using Microsoft.Extensions.FileProviders;

namespace ClinicDesk.Api.Hosting;

/// <summary>
/// Serves the Angular build at "/" with a client-side-routing fallback to index.html.
/// /api, /legacy and /health are never answered with the SPA page.
/// </summary>
public static partial class ModernUiHosting
{
    public static WebApplication UseModernUi(this WebApplication app)
    {
        var configured = app.Configuration["ModernUi:Path"] ?? "../clinicdesk-web/dist/clinicdesk-web/browser";
        var root = Path.GetFullPath(Path.Combine(app.Environment.ContentRootPath, configured));
        if (!File.Exists(Path.Combine(root, "index.html")))
        {
            ModernUiMissing(app.Logger, root);
            return app;
        }

        var files = new PhysicalFileProvider(root);
        app.UseDefaultFiles(new DefaultFilesOptions { FileProvider = files });
        app.UseStaticFiles(new StaticFileOptions { FileProvider = files });
        return app;
    }

    /// <summary>Client-side routes (/clients/5, /appointments?date=...) get index.html. Call after the API endpoints.</summary>
    public static WebApplication MapModernUiFallback(this WebApplication app)
    {
        var configured = app.Configuration["ModernUi:Path"] ?? "../clinicdesk-web/dist/clinicdesk-web/browser";
        var root = Path.GetFullPath(Path.Combine(app.Environment.ContentRootPath, configured));
        if (!File.Exists(Path.Combine(root, "index.html"))) return app;
        var files = new PhysicalFileProvider(root);
        app.MapFallback(async ctx =>
        {
            var path = ctx.Request.Path;
            if (path.StartsWithSegments("/api") || path.StartsWithSegments("/legacy") || path.StartsWithSegments("/health")
                || Path.HasExtension(path.Value) || !HttpMethods.IsGet(ctx.Request.Method))
            {
                ctx.Response.StatusCode = StatusCodes.Status404NotFound;
                return;
            }
            ctx.Response.ContentType = "text/html; charset=utf-8";
            await ctx.Response.SendFileAsync(files.GetFileInfo("index.html")).ConfigureAwait(false);
        });
        return app;
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "Angular build not found at {Path}; run `npm run build` in modern/clinicdesk-web")]
    private static partial void ModernUiMissing(ILogger logger, string path);
}
