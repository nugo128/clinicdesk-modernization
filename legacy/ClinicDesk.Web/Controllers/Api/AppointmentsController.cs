// SAMPLE LEGACY APP built for the ClinicDesk modernisation case study. Not client code.
// Known problems on purpose: #2 the double-booking rule lives in the controller, #3 the overlap check
// uses <= / >= so back-to-back slots clash, #4 DateTime.Now (server local time, no clinic time zone),
// #5 the SMS call blocks on .Result, #1 SQL built by joining strings.
using System;
using System.Collections.Generic;
using System.Data;
using System.Net;
using System.Net.Http;
using System.Web.Http;
using ClinicDesk.Web.Data;
using ClinicDesk.Web.Models;
using ClinicDesk.Web.Services;

namespace ClinicDesk.Web.Controllers.Api
{
    [RoutePrefix("api/appointments")]
    public class AppointmentsController : ApiController
    {
        private const string Select =
            "SELECT a.Id, a.ClientId, c.FullName AS ClientName, a.Doctor, a.Start, a.[End], a.Reason, a.Status, a.CreatedAt " +
            "FROM Appointments a JOIN Clients c ON c.Id = a.ClientId ";

        // GET api/appointments?date=2026-12-21   (no date = "today" on the web server's clock)
        [HttpGet, Route("")]
        public IEnumerable<Appointment> Get(string date = null)
        {
            var day = string.IsNullOrEmpty(date) ? DateTime.Now.Date : DateTime.Parse(date).Date;  // FormatException -> 500
            return Map(Db.Query(Select +
                "WHERE a.Start >= '" + day.ToString("yyyy-MM-dd") + "' AND a.Start < '" + day.AddDays(1).ToString("yyyy-MM-dd") + "' " +
                "ORDER BY a.Start, a.Id"));
        }

        // POST api/appointments
        [HttpPost, Route("")]
        public HttpResponseMessage Post(BookingRequest req)
        {
            if (req.DurationMinutes <= 0)
                return Request.CreateErrorResponse(HttpStatusCode.BadRequest, "Duration must be positive.");
            if (req.Start < DateTime.Now)
                return Request.CreateErrorResponse(HttpStatusCode.BadRequest, "Cannot book in the past.");

            var end = req.Start.AddMinutes(req.DurationMinutes);

            // Double-booking rule, inline in the controller.
            var sameDay = Db.Query(
                "SELECT Start, [End] FROM Appointments WHERE Doctor = N'" + req.Doctor + "' AND Status = 'Booked' " +
                "AND Start >= '" + req.Start.Date.ToString("yyyy-MM-dd") + "' AND Start < '" + req.Start.Date.AddDays(1).ToString("yyyy-MM-dd") + "'");
            foreach (DataRow row in sameDay.Rows)
            {
                var s = (DateTime)row["Start"];
                var e = (DateTime)row["End"];
                if (req.Start <= e && end >= s)
                    return Request.CreateErrorResponse(HttpStatusCode.Conflict, "This time slot is already booked.");
            }

            var id = Convert.ToInt32(Db.Scalar(
                "INSERT INTO Appointments (ClientId, Doctor, Start, [End], Reason, Status, CreatedAt) VALUES (" +
                req.ClientId + ", N'" + req.Doctor + "', '" + req.Start.ToString("yyyy-MM-ddTHH:mm:ss") + "', '" +
                end.ToString("yyyy-MM-ddTHH:mm:ss") + "', N'" + req.Reason + "', 'Booked', GETDATE()); " +
                "SELECT CAST(SCOPE_IDENTITY() AS int);"));

            var saved = Map(Db.Query(Select + "WHERE a.Id = " + id))[0];

            var phone = Db.Scalar("SELECT Phone FROM Clients WHERE Id = " + req.ClientId) as string;
            SmsReminderService.SendBookingReminder(phone, req.Doctor, req.Start);

            return Request.CreateResponse(HttpStatusCode.Created, saved);
        }

        // POST api/appointments/5/cancel
        [HttpPost, Route("{id:int}/cancel")]
        public IHttpActionResult Cancel(int id)
        {
            var affected = Db.Execute("UPDATE Appointments SET Status = 'Cancelled' WHERE Id = " + id);
            if (affected == 0) return NotFound();
            return Ok(Map(Db.Query(Select + "WHERE a.Id = " + id))[0]);
        }

        private static List<Appointment> Map(DataTable table)
        {
            var list = new List<Appointment>();
            foreach (DataRow r in table.Rows)
            {
                list.Add(new Appointment
                {
                    Id = (int)r["Id"],
                    ClientId = (int)r["ClientId"],
                    ClientName = (string)r["ClientName"],
                    Doctor = (string)r["Doctor"],
                    Start = (DateTime)r["Start"],
                    End = (DateTime)r["End"],
                    Reason = r["Reason"] as string,
                    Status = (string)r["Status"],
                    CreatedAt = (DateTime)r["CreatedAt"]
                });
            }
            return list;
        }
    }
}
