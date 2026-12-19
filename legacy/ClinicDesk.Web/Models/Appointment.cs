// SAMPLE LEGACY APP built for the ClinicDesk modernisation case study. Not client code.
using System;

namespace ClinicDesk.Web.Models
{
    public class Appointment
    {
        public int Id { get; set; }
        public int ClientId { get; set; }
        public string ClientName { get; set; }
        public string Doctor { get; set; }
        public DateTime Start { get; set; }
        public DateTime End { get; set; }
        public string Reason { get; set; }
        public string Status { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    // Request body for POST /api/appointments
    public class BookingRequest
    {
        public int ClientId { get; set; }
        public string Doctor { get; set; }
        public DateTime Start { get; set; }
        public int DurationMinutes { get; set; }
        public string Reason { get; set; }
    }
}
