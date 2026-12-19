// SAMPLE LEGACY APP built for the ClinicDesk modernisation case study. Not client code.
// Known problems on purpose: #1 SQL built by joining strings, #6 no server-side validation
// (a missing or empty name ends as a 500 from NullReferenceException or the CHECK constraint).
using System;
using System.Collections.Generic;
using System.Data;
using System.Net;
using System.Net.Http;
using System.Web.Http;
using ClinicDesk.Web.Data;
using ClinicDesk.Web.Models;

namespace ClinicDesk.Web.Controllers.Api
{
    [RoutePrefix("api/clients")]
    public class ClientsController : ApiController
    {
        private const string Columns = "Id, FullName, Phone, Email, DateOfBirth, CreatedAt";

        // GET api/clients  and  GET api/clients?search=ada
        [HttpGet, Route("")]
        public IEnumerable<Client> Get(string search = null)
        {
            var sql = "SELECT " + Columns + " FROM Clients";
            if (!string.IsNullOrEmpty(search))
            {
                sql += " WHERE FullName LIKE '%" + search + "%' OR Phone LIKE '%" + search + "%'";
            }
            sql += " ORDER BY FullName";
            return Map(Db.Query(sql));
        }

        // GET api/clients/5
        [HttpGet, Route("{id:int}")]
        public IHttpActionResult GetById(int id)
        {
            var rows = Map(Db.Query("SELECT " + Columns + " FROM Clients WHERE Id = " + id));
            if (rows.Count == 0) return NotFound();
            return Ok(rows[0]);
        }

        // POST api/clients
        [HttpPost, Route("")]
        public HttpResponseMessage Post(Client client)
        {
            var name = client.FullName.Trim();           // NullReferenceException when FullName is missing
            var id = Convert.ToInt32(Db.Scalar(
                "INSERT INTO Clients (FullName, Phone, Email, DateOfBirth, CreatedAt) VALUES (N'" + name + "', N'" +
                client.Phone + "', " + Str(client.Email) + ", " + Date(client.DateOfBirth) + ", GETDATE()); " +
                "SELECT CAST(SCOPE_IDENTITY() AS int);"));
            var saved = Map(Db.Query("SELECT " + Columns + " FROM Clients WHERE Id = " + id))[0];
            return Request.CreateResponse(HttpStatusCode.Created, saved);
        }

        // PUT api/clients/5
        [HttpPut, Route("{id:int}")]
        public IHttpActionResult Put(int id, Client client)
        {
            var affected = Db.Execute(
                "UPDATE Clients SET FullName = N'" + client.FullName.Trim() + "', Phone = N'" + client.Phone +
                "', Email = " + Str(client.Email) + ", DateOfBirth = " + Date(client.DateOfBirth) +
                " WHERE Id = " + id);
            if (affected == 0) return NotFound();
            return Ok(Map(Db.Query("SELECT " + Columns + " FROM Clients WHERE Id = " + id))[0]);
        }

        private static string Str(string value)
        {
            return string.IsNullOrEmpty(value) ? "NULL" : "N'" + value + "'";
        }

        private static string Date(DateTime? value)
        {
            return value.HasValue ? "'" + value.Value.ToString("yyyy-MM-dd") + "'" : "NULL";
        }

        private static List<Client> Map(DataTable table)
        {
            var list = new List<Client>();
            foreach (DataRow r in table.Rows)
            {
                list.Add(new Client
                {
                    Id = (int)r["Id"],
                    FullName = (string)r["FullName"],
                    Phone = r["Phone"] as string,
                    Email = r["Email"] as string,
                    DateOfBirth = r["DateOfBirth"] == DBNull.Value ? (DateTime?)null : (DateTime)r["DateOfBirth"],
                    CreatedAt = (DateTime)r["CreatedAt"]
                });
            }
            return list;
        }
    }
}
