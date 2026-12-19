// SAMPLE LEGACY APP built for the ClinicDesk modernisation case study. Not client code.
using System.Web.Http;
using Newtonsoft.Json;

namespace ClinicDesk.Web
{
    public static class WebApiConfig
    {
        public static void Register(HttpConfiguration config)
        {
            config.MapHttpAttributeRoutes();
            config.Routes.MapHttpRoute(
                name: "DefaultApi",
                routeTemplate: "api/{controller}/{id}",
                defaults: new { id = RouteParameter.Optional });

            // JSON only. Property names stay PascalCase (Web API 2 default).
            config.Formatters.Remove(config.Formatters.XmlFormatter);
            var json = config.Formatters.JsonFormatter.SerializerSettings;
            json.DateFormatString = "yyyy-MM-ddTHH:mm:ss";   // no offset: clients treat it as clinic time
            json.DateTimeZoneHandling = DateTimeZoneHandling.Unspecified;

            config.IncludeErrorDetailPolicy = IncludeErrorDetailPolicy.Never;
        }
    }
}
