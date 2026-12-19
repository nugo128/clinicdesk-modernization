namespace ClinicDesk.Api.Domain;

/// <summary>
/// Legacy: only what the v1 contract always required (a name). Strict: the rules for v2 callers.
/// </summary>
public enum ValidationLevel { Legacy, Strict }

public static class ClientValidation
{
    public static Dictionary<string, string[]> Validate(ClientDraft d, ValidationLevel level, DateOnly today)
    {
        var e = new Dictionary<string, string[]>();
        if (string.IsNullOrWhiteSpace(d.FullName)) e["FullName"] = ["Full name is required."];
        else if (d.FullName.Trim().Length > 120) e["FullName"] = ["Full name must be 120 characters or fewer."];
        if (level == ValidationLevel.Legacy) return e;

        var phone = d.Phone?.Trim() ?? "";
        if (phone.Length == 0) e["Phone"] = ["Phone is required."];
        else if (phone.Length > 40 || !phone.All(ch => char.IsAsciiDigit(ch) || " +-().".Contains(ch, StringComparison.Ordinal)) || phone.Count(char.IsAsciiDigit) < 6)
            e["Phone"] = ["Phone must have at least 6 digits and only digits, spaces, + - ( ) or dots."];
        if (!string.IsNullOrWhiteSpace(d.Email) && (d.Email.Length > 160 || !System.Net.Mail.MailAddress.TryCreate(d.Email.Trim(), out _)))
            e["Email"] = ["Email is not a valid address."];
        if (d.DateOfBirth is { } dob && (dob > today || dob < today.AddYears(-130)))
            e["DateOfBirth"] = ["Date of birth must be in the past 130 years."];
        return e;
    }
}

public static class BookingValidation
{
    public static Dictionary<string, string[]> Validate(BookingRequest r, ValidationLevel level)
    {
        var e = new Dictionary<string, string[]>();
        if (level == ValidationLevel.Legacy) return e;
        if (r.ClientId <= 0) e["ClientId"] = ["Choose a client."];
        if (string.IsNullOrWhiteSpace(r.Doctor)) e["Doctor"] = ["Choose a doctor."];
        if (r.DurationMinutes is < 5 or > 240) e["DurationMinutes"] = ["Duration must be between 5 and 240 minutes."];
        if ((r.Reason?.Length ?? 0) > 200) e["Reason"] = ["Reason must be 200 characters or fewer."];
        return e;
    }
}
