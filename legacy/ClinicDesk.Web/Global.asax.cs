// SAMPLE LEGACY APP built for the ClinicDesk modernisation case study. Not client code.
using System.Web;
using System.Web.Http;
using ClinicDesk.Web.Data;

namespace ClinicDesk.Web
{
    public class WebApiApplication : HttpApplication
    {
        protected void Application_Start()
        {
            GlobalConfiguration.Configure(WebApiConfig.Register);
            // Creates tables and seed rows on first start (schema.sql in App_Data).
            Db.EnsureSchema(Server.MapPath("~/App_Data/schema.sql"));
        }
    }
}
