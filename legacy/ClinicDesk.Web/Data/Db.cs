// SAMPLE LEGACY APP built for the ClinicDesk modernisation case study. Not client code.
// Known problem #7: one static SqlConnection shared by every request, connection string read from Web.config.
// Known problem #1: callers pass SQL text that they build by joining strings.
using System.Configuration;
using System.Data;
using System.Data.SqlClient;
using System.IO;

namespace ClinicDesk.Web.Data
{
    public static class Db
    {
        private static readonly SqlConnection Connection =
            new SqlConnection(ConfigurationManager.ConnectionStrings["ClinicDb"].ConnectionString);

        private static void EnsureOpen()
        {
            if (Connection.State != ConnectionState.Open)
                Connection.Open();
        }

        public static DataTable Query(string sql)
        {
            EnsureOpen();
            var table = new DataTable();
            using (var cmd = new SqlCommand(sql, Connection))
            using (var adapter = new SqlDataAdapter(cmd))
            {
                adapter.Fill(table);
            }
            return table;
        }

        public static object Scalar(string sql)
        {
            EnsureOpen();
            using (var cmd = new SqlCommand(sql, Connection))
            {
                return cmd.ExecuteScalar();
            }
        }

        public static int Execute(string sql)
        {
            EnsureOpen();
            using (var cmd = new SqlCommand(sql, Connection))
            {
                return cmd.ExecuteNonQuery();
            }
        }

        public static void EnsureSchema(string schemaFile)
        {
            Execute(File.ReadAllText(schemaFile));
        }
    }
}
