// SAMPLE LEGACY APP built for the ClinicDesk modernisation case study. Not client code.
using System;

namespace ClinicDesk.Web.Models
{
    public class Client
    {
        public int Id { get; set; }
        public string FullName { get; set; }
        public string Phone { get; set; }
        public string Email { get; set; }
        public DateTime? DateOfBirth { get; set; }
        public DateTime CreatedAt { get; set; }
    }
}
