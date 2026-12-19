// SAMPLE LEGACY APP built for the ClinicDesk modernisation case study. Not client code.
// Known problem #5: sync over async (.Result) on HttpClient inside a request thread.
using System;
using System.Configuration;
using System.Net.Http;
using System.Text;

namespace ClinicDesk.Web.Services
{
    public static class SmsReminderService
    {
        private static readonly HttpClient Http = new HttpClient();

        public static void SendBookingReminder(string phone, string doctor, DateTime start)
        {
            if (ConfigurationManager.AppSettings["SmsEnabled"] != "true")
                return;

            var url = ConfigurationManager.AppSettings["SmsGatewayUrl"];
            var key = ConfigurationManager.AppSettings["SmsApiKey"];
            var body = "{\"to\":\"" + phone + "\",\"text\":\"Reminder: " + doctor + " on " +
                       start.ToString("ddd d MMM HH:mm") + "\"}";

            var request = new HttpRequestMessage(HttpMethod.Post, url);
            request.Headers.Add("X-Api-Key", key);
            request.Content = new StringContent(body, Encoding.UTF8, "application/json");

            // Blocks the ASP.NET request thread until the gateway answers.
            var response = Http.SendAsync(request).Result;
            response.EnsureSuccessStatusCode();
        }
    }
}
