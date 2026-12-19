-- SAMPLE LEGACY APP built for the ClinicDesk modernisation case study. Not client code.
-- SQL Server (LocalDB). Runs on every application start; creates tables and seed rows once.
IF OBJECT_ID('dbo.Clients', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.Clients (
        Id          INT IDENTITY(1,1) PRIMARY KEY,
        FullName    NVARCHAR(120) NOT NULL CHECK (LEN(FullName) > 0),
        Phone       NVARCHAR(40)  NULL,
        Email       NVARCHAR(160) NULL,
        DateOfBirth DATE          NULL,
        CreatedAt   DATETIME      NOT NULL
    );
    CREATE TABLE dbo.Appointments (
        Id        INT IDENTITY(1,1) PRIMARY KEY,
        ClientId  INT NOT NULL REFERENCES dbo.Clients(Id),
        Doctor    NVARCHAR(80)  NOT NULL,
        Start     DATETIME      NOT NULL,
        [End]     DATETIME      NOT NULL,
        Reason    NVARCHAR(200) NULL,
        Status    NVARCHAR(20)  NOT NULL,
        CreatedAt DATETIME      NOT NULL
    );

    INSERT INTO dbo.Clients (FullName, Phone, Email, DateOfBirth, CreatedAt) VALUES
        (N'Amelia Hart',   N'555-0101', N'amelia.hart@example.com', '1986-04-12', '2024-03-01T09:00:00'),
        (N'Daniel Okoro',  N'555-0102', N'd.okoro@example.com',     '1979-11-30', '2024-03-04T10:15:00'),
        (N'Sofia Marin',   N'555-0103', NULL,                       '1992-07-08', '2024-04-17T14:20:00'),
        (N'Liam Adams',    N'555-0104', N'liam.adams@example.com',  NULL,         '2024-05-02T08:45:00'),
        (N'Grace Kim',     N'555-0105', N'grace.kim@example.com',   '2001-01-23', '2024-06-11T16:05:00'),
        (N'Mateo Silva',   N'555-0106', NULL,                       '1968-09-14', '2024-08-29T11:30:00'),
        (N'Hannah Weber',  N'555-0107', N'h.weber@example.com',     '1995-02-03', '2024-10-07T13:10:00'),
        (N'Noah Brennan',  N'555-0108', N'noah.b@example.com',      '1988-12-19', '2025-01-15T09:40:00');

    DECLARE @today DATETIME = CAST(CAST(GETDATE() AS DATE) AS DATETIME);
    INSERT INTO dbo.Appointments (ClientId, Doctor, Start, [End], Reason, Status, CreatedAt) VALUES
        (1, N'Dr. Amara Reyes',    DATEADD(minute,  540, @today), DATEADD(minute,  570, @today), N'Annual check-up',    'Booked',    GETDATE()),
        (4, N'Dr. Amara Reyes',    DATEADD(minute,  570, @today), DATEADD(minute,  600, @today), N'Follow-up',          'Booked',    GETDATE()),
        (5, N'Dr. Jonas Lindqvist',DATEADD(minute,  600, @today), DATEADD(minute,  645, @today), N'Mole check',         'Booked',    GETDATE()),
        (2, N'Dr. Mei Tanaka',     DATEADD(minute,  660, @today), DATEADD(minute,  690, @today), N'Vaccination',        'Booked',    GETDATE()),
        (3, N'Dr. Amara Reyes',    DATEADD(minute,  780, @today), DATEADD(minute,  810, @today), N'Blood test results', 'Booked',    GETDATE()),
        (6, N'Dr. Jonas Lindqvist',DATEADD(minute,  840, @today), DATEADD(minute,  870, @today), N'Back pain',          'Cancelled', GETDATE());
END
