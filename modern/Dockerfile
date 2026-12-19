# syntax=docker/dockerfile:1
# ClinicDesk modern stack: Angular 22 front end + .NET 10 API in one image.
# Build from the repository root:  docker build -f modern/Dockerfile -t clinicdesk .
# Run:                             docker run -p 8080:8080 -v clinicdesk-data:/data clinicdesk

FROM node:22-bookworm-slim AS web
WORKDIR /src/web
COPY modern/clinicdesk-web/package.json modern/clinicdesk-web/package-lock.json ./
RUN npm ci
COPY modern/clinicdesk-web/ ./
RUN npm run build

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS api
WORKDIR /src
COPY modern/ClinicDesk.Api/ ClinicDesk.Api/
RUN dotnet publish ClinicDesk.Api -c Release -o /app

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=api /app ./
COPY --from=web /src/web/dist/clinicdesk-web/browser ./ui
RUN mkdir -p /data && chown "$APP_UID" /data
ENV ASPNETCORE_URLS=http://+:8080 \
    ModernUi__Path=ui \
    Storage__DataFile=/data/clinic.json
VOLUME /data
EXPOSE 8080
USER $APP_UID
ENTRYPOINT ["dotnet", "ClinicDesk.Api.dll"]
