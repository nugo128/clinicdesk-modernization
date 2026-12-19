using Microsoft.Extensions.FileProviders;

namespace ClinicDesk.Api.Hosting;

/// <summary>
/// Serves the SAMPLE legacy AngularJS UI unchanged, straight from legacy/ClinicDesk.Web.
/// Only the files the browser needs are exposed (index.html, Content/, Scripts/); Web.config, App_Data
/// and C# sources stay private, as they were under IIS.
/// </summary>
public static partial class LegacyUiHosting
{
    public static WebApplication UseLegacyUi(this WebApplication app, string requestPath)
    {
        var configured = app.Configuration["LegacyUi:Path"] ?? "../../legacy/ClinicDesk.Web";
        var root = Path.GetFullPath(Path.Combine(app.Environment.ContentRootPath, configured));
        if (!File.Exists(Path.Combine(root, "index.html")))
        {
            LegacyUiMissing(app.Logger, root);
            return app;
        }

        var files = new PhysicalFileProvider(root);
        var prefix = new PathString(requestPath.TrimEnd('/'));
        app.UseWhen(ctx => IsPublic(ctx.Request.Path, prefix), branch =>
        {
            branch.UseDefaultFiles(new DefaultFilesOptions { FileProvider = files, RequestPath = prefix });
            branch.UseStaticFiles(new StaticFileOptions { FileProvider = files, RequestPath = prefix });
        });
        return app;
    }

    [LoggerMessage(Level = LogLevel.Warning, Message = "Legacy UI not found at {Path}; it will not be served")]
    private static partial void LegacyUiMissing(ILogger logger, string path);

    private static bool IsPublic(PathString path, PathString prefix)
    {
        if (!path.StartsWithSegments(prefix, out var rest) && prefix.HasValue) return false;
        var p = prefix.HasValue ? rest : path;
        return !p.HasValue || p == "/" || p.Equals("/index.html", StringComparison.OrdinalIgnoreCase)
            || p.StartsWithSegments("/Content", StringComparison.OrdinalIgnoreCase)
            || p.StartsWithSegments("/Scripts", StringComparison.OrdinalIgnoreCase);
    }
}
