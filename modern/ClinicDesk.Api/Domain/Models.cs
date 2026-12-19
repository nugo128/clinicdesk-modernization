namespace ClinicDesk.Api.Domain;

public sealed record Client(int Id, string FullName, string Phone, string? Email, DateOnly? DateOfBirth, DateTimeOffset CreatedAt);

/// <summary>What a caller may set on a client (create and update).</summary>
public sealed record ClientDraft(string? FullName, string? Phone, string? Email, DateOnly? DateOfBirth);

public enum AppointmentStatus { Booked, Cancelled }

public sealed record Appointment(int Id, int ClientId, string Doctor, DateTimeOffset Start, DateTimeOffset End, string Reason,
    AppointmentStatus Status, DateTimeOffset CreatedAt);

/// <summary>An appointment joined with its client's current name (what the legacy SQL JOIN returned).</summary>
public sealed record AppointmentView(Appointment Appointment, string ClientName);

/// <summary>A booking request after the API version's own parsing; Start is an instant.</summary>
public sealed record BookingRequest(int ClientId, string? Doctor, DateTimeOffset Start, int DurationMinutes, string? Reason);
